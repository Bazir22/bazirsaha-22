alter table public.matches add column manual_roster boolean not null default false;

create or replace function public._rebalance(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_per int; v_f text[]; v_team text; v_row signups%rowtype; v_slot int; i int; v_id uuid;
begin
  if exists (select 1 from matches where id = p_match_id and manual_roster) then return; end if;
  select capacity / 2 into v_per from matches where id = p_match_id;
  if v_per is null then return; end if;
  v_f := formation(v_per);
  update signups set slot = null where match_id = p_match_id and not is_substitute and (slot is null or slot < 0 or slot >= v_per);
  foreach v_team in array array['blue','red'] loop
    for v_row in select * from signups where match_id = p_match_id and not is_substitute and team = v_team and slot is null order by created_at loop
      v_slot := coalesce(_free_slot(p_match_id, v_team, v_row.position), _free_slot(p_match_id, v_team, null));
      if v_slot is null then update signups set is_substitute = true where id = v_row.id;
      else update signups set slot = v_slot where id = v_row.id; end if;
    end loop;
  end loop;
  foreach v_team in array array['blue','red'] loop
    for i in 1..coalesce(array_length(v_f, 1), 0) loop
      continue when exists (select 1 from signups where match_id = p_match_id and team = v_team and not is_substitute and slot = i - 1);
      v_id := null;
      select id into v_id from signups where match_id = p_match_id and is_substitute and position = v_f[i] order by created_at limit 1;
      if v_id is null then select id into v_id from signups where match_id = p_match_id and is_substitute order by created_at limit 1; end if;
      exit when v_id is null;
      update signups set is_substitute = false, team = v_team, slot = i - 1 where id = v_id;
    end loop;
  end loop;
  update signups set slot = null where match_id = p_match_id and is_substitute and slot is not null;
end $$;

create or replace function public.admin_place_signup(p_match_id uuid, p_signup_id uuid, p_target text, p_slot int, p_expected jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_per int; v_source signups%rowtype; v_other signups%rowtype; v_f text[];
begin
  select capacity / 2 into v_per from matches where id = p_match_id for update;
  if not found then raise exception 'Maç bulunamadı'; end if;
  select * into v_source from signups where id = p_signup_id and match_id = p_match_id for update;
  if not found then raise exception 'Oyuncu bulunamadı'; end if;
  if p_target is null or p_target not in ('blue','red','bench') then raise exception 'Geçersiz hedef'; end if;
  if p_target <> 'bench' and (p_slot is null or p_slot < 0 or p_slot >= v_per) then raise exception 'Geçersiz slot'; end if;
  if p_expected is null or not (p_expected ? 'team' and p_expected ? 'slot' and p_expected ? 'bench' and p_expected ? 'occupant') then raise exception 'Kadro bilgisi eksik'; end if;
  if v_source.team is distinct from (p_expected->>'team') or v_source.slot is distinct from (p_expected->>'slot')::int or v_source.is_substitute is distinct from (p_expected->>'bench')::boolean then raise exception 'Kadro değişti, tekrar dene'; end if;
  if p_target <> 'bench' then
    select * into v_other from signups where match_id = p_match_id and team = p_target and slot = p_slot and not is_substitute for update;
    if v_other.id is distinct from (p_expected->>'occupant')::uuid then raise exception 'Hedef değişti, tekrar dene'; end if;
    if v_other.id = v_source.id then return; end if;
  end if;
  update matches set manual_roster = true where id = p_match_id;
  if p_target = 'bench' then
    update signups set is_substitute = true, slot = null where id = v_source.id;
    return;
  end if;
  v_f := formation(v_per);
  -- Release only the involved slots before swapping; the unique slot index stays enforced.
  update signups set slot = null where id in (v_source.id, v_other.id);
  if v_other.id is not null then
    if v_source.is_substitute then
      update signups set is_substitute = true, slot = null where id = v_other.id;
    else
      update signups set team = v_source.team, slot = v_source.slot, is_substitute = false, position = v_f[v_source.slot + 1] where id = v_other.id;
    end if;
  end if;
  update signups set team = p_target, slot = p_slot, is_substitute = false, position = v_f[p_slot + 1] where id = v_source.id;
end $$;

create or replace function public.admin_bench_all(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform 1 from matches where id = p_match_id for update;
  if not found then raise exception 'Maç bulunamadı'; end if;
  update matches set manual_roster = true where id = p_match_id;
  update signups set is_substitute = true, slot = null where match_id = p_match_id and (not is_substitute or slot is not null);
end $$;
revoke all on function public.admin_place_signup(uuid,uuid,text,int,jsonb) from public, anon, authenticated;
revoke all on function public.admin_bench_all(uuid) from public, anon, authenticated;
grant execute on function public.admin_place_signup(uuid,uuid,text,int,jsonb) to service_role;
grant execute on function public.admin_bench_all(uuid) to service_role;