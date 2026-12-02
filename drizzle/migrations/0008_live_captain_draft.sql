alter table public.matches add column formation_slots text[];

create table public.match_drafts (
  match_id uuid primary key references public.matches(id) on delete cascade,
  state jsonb not null
);
grant select on public.match_drafts to anon, authenticated;
grant all on public.match_drafts to service_role;
alter table public.match_drafts enable row level security;
create policy "Public draft viewing" on public.match_drafts for select to anon, authenticated using (true);

create table public.draft_keys (
  match_id uuid primary key references public.match_drafts(match_id) on delete cascade,
  blue_hash text not null,
  red_hash text not null,
  preference_keys jsonb not null default '{}'::jsonb
);
grant all on public.draft_keys to service_role;
alter table public.draft_keys enable row level security;

create or replace function public._draft_hash(p_token text) returns text language sql immutable set search_path = '' as $$ select encode(sha256(convert_to(p_token, 'UTF8')), 'hex') $$;
revoke all on function public._draft_hash(text) from public, anon, authenticated;
grant execute on function public._draft_hash(text) to service_role;

create or replace function public.draft_identity(p_match_id uuid, p_token text) returns text language sql stable security definer set search_path = public as $$
  select case when blue_hash = _draft_hash(p_token) then 'blue' when red_hash = _draft_hash(p_token) then 'red' end from draft_keys where match_id = p_match_id
$$;
revoke all on function public.draft_identity(uuid,text) from public;
grant execute on function public.draft_identity(uuid,text) to anon, authenticated, service_role;

create or replace function public._draft_next(p_state jsonb, p_last text) returns jsonb language plpgsql set search_path = public as $$
declare v_idx int := (p_state->>'position_index')::int; v_pos text; v_team text; v_first text; v_slots int; v_filled int; v_other text; i int;
begin
  while v_idx < 4 loop
    v_pos := (array['GK','DEF','MID','FWD'])[v_idx + 1];
    select count(*) into v_slots from jsonb_array_elements_text(p_state->'slots') x where x = v_pos;
    v_first := p_state->>'first_team';
    if v_idx % 2 = 1 then v_first := case when v_first = 'blue' then 'red' else 'blue' end; end if;
    v_team := case when p_last is null then v_first when p_last = 'blue' then 'red' else 'blue' end;
    for i in 1..2 loop
      select count(*) into v_filled from jsonb_array_elements(p_state->'players') p
        where p->>'team' = v_team and p_state->'slots'->>((p->>'slot')::int) = v_pos;
      if v_filled < v_slots then
        return p_state || jsonb_build_object('position_index', v_idx, 'turn_team', v_team, 'status', 'drafting');
      end if;
      v_team := case when v_team = 'blue' then 'red' else 'blue' end;
    end loop;
    v_idx := v_idx + 1; p_last := null;
  end loop;
  return p_state || jsonb_build_object('status','completed','turn_team',null,'deadline',null);
end $$;
revoke all on function public._draft_next(jsonb,text) from public, anon, authenticated;
grant execute on function public._draft_next(jsonb,text) to service_role;

create or replace function public._draft_assign(p_state jsonb, p_player uuid) returns jsonb language plpgsql set search_path = public as $$
declare v_team text := p_state->>'turn_team'; v_pos text := (array['GK','DEF','MID','FWD'])[(p_state->>'position_index')::int+1]; v_slot int; v_players jsonb;
begin
  if not exists (select 1 from jsonb_array_elements(p_state->'players') p where p->>'id' = p_player::text and p->>'team' is null) then raise exception 'Oyuncu daha önce seçildi veya havuzda değil'; end if;
  select ord::int-1 into v_slot from jsonb_array_elements_text(p_state->'slots') with ordinality as f(pos,ord)
    where pos = v_pos and not exists (select 1 from jsonb_array_elements(p_state->'players') p where p->>'team'=v_team and (p->>'slot')::int=ord-1) order by ord limit 1;
  if v_slot is null then raise exception 'Bu mevki dolu'; end if;
  select jsonb_agg(case when p->>'id'=p_player::text then p || jsonb_build_object('team',v_team,'slot',v_slot) else p end order by ord)
    into v_players from jsonb_array_elements(p_state->'players') with ordinality as x(p,ord);
  p_state := p_state || jsonb_build_object('players',v_players);
  return _draft_next(p_state,v_team);
end $$;
revoke all on function public._draft_assign(jsonb,uuid) from public, anon, authenticated;
grant execute on function public._draft_assign(jsonb,uuid) to service_role;

create or replace function public._draft_finish(p_match_id uuid, p_state jsonb) returns void language plpgsql security definer set search_path = public as $$
declare v_slots text[]; v_player jsonb;
begin
  select array_agg(pos order by ord) into v_slots from jsonb_array_elements_text(p_state->'slots') with ordinality as f(pos,ord);
  perform set_config('app.draft_write','on',true);
  update matches set manual_roster=true, formation_slots=v_slots, capacity=cardinality(v_slots)*2 where id=p_match_id;
  update signups set slot=null, is_substitute=true where match_id=p_match_id;
  for v_player in select p from jsonb_array_elements(p_state->'players') p where p->>'team' is not null loop
    update signups set team=v_player->>'team', slot=(v_player->>'slot')::int, position=v_slots[(v_player->>'slot')::int+1], is_substitute=false
      where id=(v_player->>'id')::uuid and match_id=p_match_id;
  end loop;
end $$;
revoke all on function public._draft_finish(uuid,jsonb) from public, anon, authenticated;
grant execute on function public._draft_finish(uuid,jsonb) to service_role;

create or replace function public._draft_step(p_match_id uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_state jsonb; v_old jsonb; v_players jsonb; v_player jsonb; v_slots text[]; v_slot int; v_team text; v_pref text; v_id uuid; v_deadline timestamptz; v_now timestamptz:=clock_timestamp(); v_guard int:=0;
begin
  select state into v_state from match_drafts where match_id=p_match_id for update;
  if not found then return null; end if;
  v_old:=v_state;
  while v_state->>'status' in ('preferences','coin','drafting') and (v_state->>'deadline')::timestamptz <= v_now loop
    v_guard:=v_guard+1; if v_guard>50 then raise exception 'Draft ilerletilemedi'; end if;
    v_deadline:=(v_state->>'deadline')::timestamptz;
    if v_state->>'status'='preferences' then
      select array_agg(pos order by ord) into v_slots from jsonb_array_elements_text(v_state->'slots') with ordinality as f(pos,ord);
      v_players:='[]'::jsonb;
      for v_player in select p from jsonb_array_elements(v_state->'players') p loop
        if (v_player->>'captain')::boolean then
          v_pref:=v_player->>'preference';
          select i-1 into v_slot from generate_subscripts(v_slots,1) i where v_slots[i]=v_pref order by i limit 1;
          if v_slot is null then select i-1 into v_slot from generate_subscripts(v_slots,1) i order by random() limit 1; end if;
          v_player:=v_player || jsonb_build_object('slot',v_slot);
        end if;
        v_players:=v_players || jsonb_build_array(v_player);
      end loop;
      v_state:=v_state || jsonb_build_object('players',v_players,'status','coin','first_team',case when random()<0.5 then 'blue' else 'red' end,'deadline',v_deadline+interval '4 seconds');
    elsif v_state->>'status'='coin' then
      v_state:=_draft_next(v_state,null) || jsonb_build_object('deadline',v_deadline+interval '30 seconds');
    else
      v_pref:=(array['GK','DEF','MID','FWD'])[(v_state->>'position_index')::int+1];
      select (p->>'id')::uuid into v_id from jsonb_array_elements(v_state->'players') p where p->>'team' is null
        order by case when p->>'preference' in (v_pref,'ANY') then 0 else 1 end, random() limit 1;
      if v_id is null then raise exception 'Havuzda yeterli oyuncu yok'; end if;
      v_state:=_draft_assign(v_state,v_id);
      if v_state->>'status'='drafting' then v_state:=v_state || jsonb_build_object('deadline',v_deadline+interval '30 seconds'); end if;
    end if;
  end loop;
  if v_state is distinct from v_old then
    if v_state->>'status'='completed' then perform _draft_finish(p_match_id,v_state); end if;
    v_state:=v_state || jsonb_build_object('revision',(v_state->>'revision')::int+1);
    update match_drafts set state=v_state where match_id=p_match_id;
  end if;
  return v_state;
end $$;
revoke all on function public._draft_step(uuid) from public, anon, authenticated;
grant execute on function public._draft_step(uuid) to service_role;

create or replace function public.draft_advance(p_match_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from matches where id=p_match_id for update;
  perform _draft_step(p_match_id);
end $$;
revoke all on function public.draft_advance(uuid) from public;
grant execute on function public.draft_advance(uuid) to anon, authenticated, service_role;

create or replace function public.draft_prefer(p_match_id uuid,p_player uuid,p_preference text,p_token text) returns void language plpgsql security definer set search_path = public as $$
declare v_state jsonb; v_player jsonb; v_team text; v_keys jsonb; v_hash text; v_players jsonb;
begin
  if p_preference is null or p_preference not in ('GK','DEF','MID','FWD','ANY') then raise exception 'Geçersiz mevki'; end if;
  if p_token is null or length(p_token)<16 or length(p_token)>128 then raise exception 'Geçersiz cihaz'; end if;
  perform 1 from matches where id=p_match_id for update;
  v_state:=_draft_step(p_match_id);
  if v_state is null or v_state->>'status'<>'preferences' then raise exception 'Tercih süresi sona erdi'; end if;
  select p into v_player from jsonb_array_elements(v_state->'players') p where p->>'id'=p_player::text;
  if v_player is null then raise exception 'Oyuncu bulunamadı'; end if;
  v_hash:=_draft_hash(p_token);
  if (v_player->>'captain')::boolean then
    v_team:=draft_identity(p_match_id,p_token);
    if v_team is null or v_team<>v_player->>'team' then raise exception 'Kaptan için özel link gerekli'; end if;
  else
    select preference_keys into v_keys from draft_keys where match_id=p_match_id;
    if v_keys ? p_player::text and v_keys->>p_player::text<>v_hash then raise exception 'Bu isim başka cihazdan tercih yaptı'; end if;
    update draft_keys set preference_keys=jsonb_set(preference_keys,array[p_player::text],to_jsonb(v_hash)) where match_id=p_match_id;
  end if;
  if p_preference<>'ANY' and not (v_state->'slots' ? p_preference) then raise exception 'Bu dizilişte seçilen mevki yok'; end if;
  select jsonb_agg(case when p->>'id'=p_player::text then p || jsonb_build_object('preference',p_preference) else p end order by ord)
    into v_players from jsonb_array_elements(v_state->'players') with ordinality as x(p,ord);
  update match_drafts set state=v_state || jsonb_build_object('players',v_players,'revision',(v_state->>'revision')::int+1) where match_id=p_match_id;
end $$;
revoke all on function public.draft_prefer(uuid,uuid,text,text) from public;
grant execute on function public.draft_prefer(uuid,uuid,text,text) to anon, authenticated, service_role;

create or replace function public.draft_pick(p_match_id uuid,p_player uuid,p_token text,p_revision int) returns void language plpgsql security definer set search_path = public as $$
declare v_state jsonb; v_team text;
begin
  perform 1 from matches where id=p_match_id for update;
  v_state:=_draft_step(p_match_id);
  v_team:=draft_identity(p_match_id,p_token);
  if v_state is null or v_state->>'status'<>'drafting' then raise exception 'Seçim aşaması açık değil'; end if;
  if v_team is null or v_team is distinct from v_state->>'turn_team' then raise exception 'Seçim sırası sende değil'; end if;
  if p_revision is distinct from (v_state->>'revision')::int then raise exception 'Sıra değişti, tekrar dene'; end if;
  v_state:=_draft_assign(v_state,p_player);
  if v_state->>'status'='completed' then perform _draft_finish(p_match_id,v_state);
  else v_state:=v_state || jsonb_build_object('deadline',clock_timestamp()+interval '30 seconds'); end if;
  update match_drafts set state=v_state || jsonb_build_object('revision',(v_state->>'revision')::int+1) where match_id=p_match_id;
end $$;
revoke all on function public.draft_pick(uuid,uuid,text,int) from public;
grant execute on function public.draft_pick(uuid,uuid,text,int) to anon, authenticated, service_role;

create or replace function public.admin_draft_configure(p_match_id uuid,p_blue uuid,p_red uuid,p_slots text[],p_seconds int) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_players jsonb; v_blue text:=gen_random_uuid()::text || gen_random_uuid()::text; v_red text:=gen_random_uuid()::text || gen_random_uuid()::text; v_state jsonb;
begin
  perform 1 from matches where id=p_match_id for update;
  if not found then raise exception 'Maç bulunamadı'; end if;
  if exists(select 1 from match_drafts where match_id=p_match_id and state->>'status' in ('preferences','coin','drafting')) then raise exception 'Önce aktif draftı iptal et'; end if;
  if p_blue is null or p_red is null or p_blue=p_red then raise exception 'İki farklı kaptan seç'; end if;
  if p_seconds is null or p_seconds not in (120,180) then raise exception 'Tercih süresi 2 veya 3 dakika olmalı'; end if;
  if p_slots is null or cardinality(p_slots)<2 or cardinality(p_slots)>20 or p_slots[1]<>'GK' or array_position(p_slots,null) is not null or not p_slots <@ array['GK','DEF','MID','FWD'] then raise exception 'Geçersiz diziliş'; end if;
  if (select count(*) from unnest(p_slots) x where x='GK')<>1 then raise exception 'Her takımda bir kaleci olmalı'; end if;
  if (select count(*) from signups where match_id=p_match_id and id in (p_blue,p_red))<>2 then raise exception 'Kaptanlar maç kadrosunda olmalı'; end if;
  if (select count(*) from signups where match_id=p_match_id)<cardinality(p_slots)*2 then raise exception 'Dizilişi dolduracak kadar oyuncu yok'; end if;
  select jsonb_agg(jsonb_build_object('id',id,'name',player_name,'preference','ANY','team',case when id=p_blue then 'blue' when id=p_red then 'red' else null end,'slot',null,'captain',id in (p_blue,p_red)) order by created_at,id) into v_players from signups where match_id=p_match_id;
  v_state:=jsonb_build_object('match_id',p_match_id,'status','setup','slots',to_jsonb(p_slots),'preference_seconds',p_seconds,'deadline',null,'first_team',null,'turn_team',null,'position_index',0,'revision',0,'players',v_players);
  insert into match_drafts(match_id,state) values(p_match_id,v_state) on conflict(match_id) do update set state=excluded.state;
  insert into draft_keys(match_id,blue_hash,red_hash,preference_keys) values(p_match_id,_draft_hash(v_blue),_draft_hash(v_red),'{}') on conflict(match_id) do update set blue_hash=excluded.blue_hash,red_hash=excluded.red_hash,preference_keys='{}';
  return jsonb_build_object('blue',v_blue,'red',v_red);
end $$;
revoke all on function public.admin_draft_configure(uuid,uuid,uuid,text[],int) from public, anon, authenticated;
grant execute on function public.admin_draft_configure(uuid,uuid,uuid,text[],int) to service_role;

create or replace function public.admin_draft_action(p_match_id uuid,p_action text) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_state jsonb; v_blue text; v_red text; v_players jsonb;
begin
  perform 1 from matches where id=p_match_id for update;
  select state into v_state from match_drafts where match_id=p_match_id for update;
  if not found then raise exception 'Önce draftı hazırla'; end if;
  if p_action='start' then
    if v_state->>'status'<>'setup' then raise exception 'Draft zaten başlatıldı'; end if;
    if exists(select 1 from jsonb_array_elements(v_state->'players') p where not exists(select 1 from signups where id=(p->>'id')::uuid and match_id=p_match_id)) or (select count(*) from signups where match_id=p_match_id)<>jsonb_array_length(v_state->'players') then raise exception 'Kadro değişti, draftı yeniden hazırla'; end if;
    update match_drafts set state=v_state || jsonb_build_object('status','preferences','deadline',clock_timestamp()+make_interval(secs=>(v_state->>'preference_seconds')::int),'revision',(v_state->>'revision')::int+1) where match_id=p_match_id;
  elsif p_action in ('reset','cancel') then
    select jsonb_agg(p || jsonb_build_object('preference','ANY','slot',null,'team',case when (p->>'captain')::boolean then p->>'team' else null end) order by ord) into v_players from jsonb_array_elements(v_state->'players') with ordinality as x(p,ord);
    update match_drafts set state=v_state || jsonb_build_object('status',case when p_action='reset' then 'setup' else 'cancelled' end,'players',v_players,'deadline',null,'first_team',null,'turn_team',null,'position_index',0,'revision',(v_state->>'revision')::int+1) where match_id=p_match_id;
    update draft_keys set preference_keys='{}' where match_id=p_match_id;
  elsif p_action<>'links' then raise exception 'Geçersiz işlem'; end if;
  if p_action in ('reset','cancel','links') then
    v_blue:=gen_random_uuid()::text || gen_random_uuid()::text; v_red:=gen_random_uuid()::text || gen_random_uuid()::text;
    update draft_keys set blue_hash=_draft_hash(v_blue),red_hash=_draft_hash(v_red) where match_id=p_match_id;
    return jsonb_build_object('blue',v_blue,'red',v_red);
  end if;
  return '{}'::jsonb;
end $$;
revoke all on function public.admin_draft_action(uuid,text) from public, anon, authenticated;
grant execute on function public.admin_draft_action(uuid,text) to service_role;

create or replace function public._draft_roster_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare v_match uuid;
begin
  v_match:=case when TG_OP='DELETE' then OLD.match_id else NEW.match_id end;
  perform 1 from matches where id=v_match for update;
  if current_setting('app.draft_write',true) is distinct from 'on' and exists(select 1 from match_drafts where match_id=v_match and state->>'status' in ('preferences','coin','drafting')) then raise exception 'Draft sürüyor; kadroyu düzenlemek için önce draftı iptal et'; end if;
  if TG_OP='DELETE' then return OLD; else return NEW; end if;
end $$;
revoke all on function public._draft_roster_guard() from public, anon, authenticated;
create trigger draft_roster_guard before insert or update or delete on public.signups for each row execute function public._draft_roster_guard();

create or replace function public._draft_signal() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into live_refresh_signals(topic,revision) values('draft:' || NEW.match_id::text,gen_random_uuid()) on conflict(topic) do update set revision=excluded.revision;
  return NEW;
end $$;
revoke all on function public._draft_signal() from public, anon, authenticated;
create trigger draft_refresh after insert or update on public.match_drafts for each row execute function public._draft_signal();
alter policy "Read public refresh topics" on public.live_refresh_signals to anon, authenticated using (topic = any(array['matches','goals','manual_goals','media','ratings']) or topic ~ '^draft:[0-9a-f-]{36}$');

-- Existing match-specific placement functions honor draft formations without changing non-draft matches.
do $$ declare r record; v_definition text; begin
  for r in select oid from pg_proc where pronamespace='public'::regnamespace and proname in ('_free_slot','_join','_rebalance','admin_place_signup') loop
    v_definition:=pg_get_functiondef(r.oid);
    v_definition:=replace(v_definition,'select formation(capacity / 2) into v_f','select coalesce(formation_slots, formation(capacity / 2)) into v_f');
    v_definition:=replace(v_definition,'v_f := formation(v_per);','select coalesce(formation_slots, formation(v_per)) into v_f from matches where id = p_match_id;');
    execute v_definition;
  end loop;
end $$;