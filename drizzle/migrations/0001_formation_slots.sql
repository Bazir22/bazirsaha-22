alter table public.signups add column slot int;
create unique index signups_slot_uniq on public.signups (match_id, team, slot) where not is_substitute and slot is not null;

-- Positions per slot for a team of p_per players (index 1 = slot 0 = goalkeeper)
create or replace function public.formation(p_per int)
returns text[] language sql immutable set search_path = public as $$
  select case
    when p_per <= 0 then array[]::text[]
    when p_per = 1 then array['GK']
    when p_per = 2 then array['GK','FWD']
    when p_per = 3 then array['GK','DEF','FWD']
    when p_per = 4 then array['GK','DEF','MID','FWD']
    when p_per = 5 then array['GK','DEF','DEF','MID','FWD']
    when p_per = 6 then array['GK','DEF','DEF','MID','MID','FWD']
    when p_per = 7 then array['GK','DEF','DEF','MID','MID','MID','FWD']
    when p_per = 8 then array['GK','DEF','DEF','DEF','MID','MID','MID','FWD']
    when p_per = 9 then array['GK','DEF','DEF','DEF','MID','MID','MID','FWD','FWD']
    when p_per = 10 then array['GK','DEF','DEF','DEF','MID','MID','MID','MID','FWD','FWD']
    else array['GK','DEF','DEF','DEF','DEF','MID','MID','MID','MID','FWD','FWD'] || array_fill('MID'::text, array[p_per - 11])
  end
$$;

create or replace function public._free_slot(p_match_id uuid, p_team text, p_position text)
returns int language plpgsql stable security definer set search_path = public as $$
declare v_f text[]; i int;
begin
  select formation(capacity / 2) into v_f from matches where id = p_match_id;
  if v_f is null then return null; end if;
  for i in 1..coalesce(array_length(v_f, 1), 0) loop
    if (p_position is null or v_f[i] = p_position)
       and not exists (select 1 from signups where match_id = p_match_id and team = p_team and not is_substitute and slot = i - 1) then
      return i - 1;
    end if;
  end loop;
  return null;
end $$;

-- Give every main player a valid slot (preferred position first), demote overflow, fill free slots from bench.
create or replace function public._rebalance(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_per int; v_f text[]; v_team text; v_row signups%rowtype; v_slot int; i int; v_id uuid;
begin
  select capacity / 2 into v_per from matches where id = p_match_id;
  if v_per is null then return; end if;
  v_f := formation(v_per);
  update signups set slot = null
    where match_id = p_match_id and not is_substitute and (slot is null or slot < 0 or slot >= v_per);
  foreach v_team in array array['blue','red'] loop
    for v_row in select * from signups where match_id = p_match_id and not is_substitute and team = v_team and slot is null order by created_at loop
      v_slot := coalesce(_free_slot(p_match_id, v_team, v_row.position), _free_slot(p_match_id, v_team, null));
      if v_slot is null then
        update signups set is_substitute = true where id = v_row.id;
      else
        update signups set slot = v_slot where id = v_row.id;
      end if;
    end loop;
  end loop;
  foreach v_team in array array['blue','red'] loop
    for i in 1..coalesce(array_length(v_f, 1), 0) loop
      continue when exists (select 1 from signups where match_id = p_match_id and team = v_team and not is_substitute and slot = i - 1);
      v_id := null;
      select id into v_id from signups where match_id = p_match_id and is_substitute and position = v_f[i] order by created_at limit 1;
      if v_id is null then
        select id into v_id from signups where match_id = p_match_id and is_substitute order by created_at limit 1;
      end if;
      exit when v_id is null;
      update signups set is_substitute = false, team = v_team, slot = i - 1 where id = v_id;
    end loop;
  end loop;
  update signups set slot = null where match_id = p_match_id and is_substitute and slot is not null;
end $$;

drop function if exists public.join_match(uuid, text, text, text, text);
drop function if exists public.admin_add_player(uuid, text, text, text);
drop function if exists public._join(uuid, text, text, text, boolean);

-- p_strict: public joins must name a position (or a slot) and land exactly there.
create or replace function public._join(p_match_id uuid, p_name text, p_team text, p_position text, p_slot int, p_strict boolean)
returns public.signups language plpgsql security definer set search_path = public as $$
declare
  v_match matches%rowtype; v_name text; v_per int; v_f text[]; v_slot int; v_pos text; v_main int; v_other text; v_row signups%rowtype;
  v_label text;
begin
  v_name := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  if char_length(v_name) < 2 or char_length(v_name) > 40 then raise exception 'İsim 2-40 karakter olmalı'; end if;
  if p_team is null or p_team not in ('blue','red') then raise exception 'Geçersiz takım'; end if;
  if p_position is not null and p_position not in ('GK','DEF','MID','FWD') then raise exception 'Geçersiz mevki'; end if;
  select * into v_match from matches where id = p_match_id for update;
  if not found then raise exception 'Maç bulunamadı'; end if;
  if p_strict and not v_match.is_open then raise exception 'Bu maç kayıtlara kapalı'; end if;
  if exists (select 1 from signups where match_id = p_match_id and lower(player_name) = lower(v_name)) then
    raise exception 'Bu isim zaten listede';
  end if;
  v_per := v_match.capacity / 2;
  v_f := formation(v_per);
  v_other := case when p_team = 'blue' then 'red' else 'blue' end;
  v_pos := p_position;

  if p_slot is not null then
    if p_slot < 0 or p_slot >= v_per then raise exception 'Geçersiz pozisyon'; end if;
    if exists (select 1 from signups where match_id = p_match_id and team = p_team and not is_substitute and slot = p_slot) then
      raise exception 'Bu pozisyon az önce doldu, başka bir boş yer seç';
    end if;
    v_slot := p_slot;
    v_pos := v_f[p_slot + 1];
  else
    if p_strict and v_pos is null then raise exception 'Mevki seçimi zorunlu'; end if;
    v_slot := _free_slot(p_match_id, p_team, v_pos);
    if v_slot is null then
      select count(*) into v_main from signups where match_id = p_match_id and not is_substitute;
      if v_main < v_per * 2 then
        if not p_strict and _free_slot(p_match_id, p_team, null) is not null then
          v_slot := _free_slot(p_match_id, p_team, null);
        elsif _free_slot(p_match_id, v_other, v_pos) is not null then
          raise exception 'Bu takımda bu mevki dolu, diğer takımda yer var';
        elsif p_strict then
          v_label := case v_pos when 'GK' then 'Kaleci' when 'DEF' then 'Defans' when 'MID' then 'Orta Saha' else 'Forvet' end;
          raise exception '% yerleri dolu, başka bir mevki seç', v_label;
        else
          raise exception 'Bu takım dolu, diğer takımda yer var';
        end if;
      end if;
    end if;
  end if;

  if v_slot is not null then
    insert into signups (match_id, player_name, team, position, slot, is_substitute)
      values (p_match_id, v_name, p_team, v_pos, v_slot, false) returning * into v_row;
  else
    insert into signups (match_id, player_name, team, position, slot, is_substitute)
      values (p_match_id, v_name, p_team, v_pos, null, true) returning * into v_row;
  end if;
  insert into players (name, position) values (v_name, v_pos)
    on conflict (lower(name)) do update set position = coalesce(excluded.position, players.position);
  return v_row;
end $$;

create or replace function public.join_match(p_match_id uuid, p_name text, p_team text, p_position text, p_slot int, p_token text)
returns public.signups language plpgsql security definer set search_path = public as $$
declare v_row signups%rowtype;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 128 then raise exception 'Geçersiz cihaz'; end if;
  v_row := _join(p_match_id, p_name, p_team, p_position, p_slot, true);
  insert into signup_tokens (signup_id, token) values (v_row.id, p_token);
  return v_row;
end $$;

create or replace function public.admin_add_player(p_match_id uuid, p_name text, p_team text, p_position text)
returns public.signups language plpgsql security definer set search_path = public as $$
begin
  return _join(p_match_id, p_name, p_team, p_position, null, false);
end $$;

create or replace function public.admin_move_signup(p_signup_id uuid, p_target text)
returns void language plpgsql security definer set search_path = public as $$
declare v_s signups%rowtype; v_slot int;
begin
  select * into v_s from signups where id = p_signup_id;
  if not found then raise exception 'Oyuncu bulunamadı'; end if;
  perform 1 from matches where id = v_s.match_id for update;
  if p_target = 'bench' then
    update signups set is_substitute = true, slot = null, created_at = now() where id = p_signup_id;
  elsif p_target in ('blue','red') then
    update signups set slot = null where id = p_signup_id;
    v_slot := coalesce(_free_slot(v_s.match_id, p_target, v_s.position), _free_slot(v_s.match_id, p_target, null));
    if v_slot is null then raise exception 'Bu takım dolu'; end if;
    update signups set is_substitute = false, team = p_target, slot = v_slot where id = p_signup_id;
  else
    raise exception 'Geçersiz hedef';
  end if;
  perform _rebalance(v_s.match_id);
end $$;

create or replace function public.admin_set_teams(p_match_id uuid, p_assignments jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_per int; v_item jsonb; v_blue int; v_red int; v_row signups%rowtype; v_slot int; v_pass int;
begin
  select capacity / 2 into v_per from matches where id = p_match_id for update;
  if v_per is null then raise exception 'Maç bulunamadı'; end if;
  update signups set slot = null where match_id = p_match_id and not is_substitute;
  for v_item in select * from jsonb_array_elements(p_assignments) loop
    if (v_item->>'team') not in ('blue','red') then raise exception 'Geçersiz takım'; end if;
    update signups set team = v_item->>'team'
      where id = (v_item->>'id')::uuid and match_id = p_match_id and not is_substitute;
  end loop;
  select count(*) filter (where team = 'blue'), count(*) filter (where team = 'red')
    into v_blue, v_red from signups where match_id = p_match_id and not is_substitute;
  if v_blue > v_per or v_red > v_per then raise exception 'Takım kapasitesi aşıldı'; end if;
  for v_pass in 1..2 loop
    for v_row in select * from signups where match_id = p_match_id and not is_substitute and slot is null order by created_at loop
      v_slot := _free_slot(p_match_id, v_row.team, case when v_pass = 1 then v_row.position end);
      if v_slot is not null then update signups set slot = v_slot where id = v_row.id; end if;
    end loop;
  end loop;
end $$;

revoke all on function public.formation(int) from public, anon, authenticated;
revoke all on function public._free_slot(uuid, text, text) from public, anon, authenticated;
revoke all on function public._join(uuid, text, text, text, int, boolean) from public, anon, authenticated;
revoke all on function public.admin_add_player(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.formation(int) to service_role;
grant execute on function public._free_slot(uuid, text, text) to service_role;
grant execute on function public._join(uuid, text, text, text, int, boolean) to service_role;
grant execute on function public.admin_add_player(uuid, text, text, text) to service_role;
revoke all on function public.join_match(uuid, text, text, text, int, text) from public;
grant execute on function public.join_match(uuid, text, text, text, int, text) to anon, authenticated, service_role;

-- Backfill: place existing main players into formation slots
select public._rebalance(id) from public.matches;