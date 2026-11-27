create or replace function public.add_media(p_title text, p_url text, p_storage_path text, p_kind text, p_added_by text, p_match_id uuid)
returns public.media language plpgsql security definer set search_path = public as $$
declare v_row media%rowtype; v_title text; v_by text;
begin
  v_title := btrim(coalesce(p_title, ''));
  if char_length(v_title) < 1 or char_length(v_title) > 80 then raise exception 'Başlık 1-80 karakter olmalı'; end if;
  v_by := nullif(btrim(coalesce(p_added_by, '')), '');
  if v_by is not null and char_length(v_by) > 40 then raise exception 'İsim en fazla 40 karakter'; end if;
  if p_kind not in ('youtube','instagram','video','link','photo') then raise exception 'Geçersiz tür'; end if;
  if p_storage_path is not null then
    if p_kind not in ('video','photo') or p_storage_path !~ '^[0-9a-f-]{36}\.[a-z0-9]{2,5}$' then raise exception 'Geçersiz dosya'; end if;
  else
    if p_url is null or p_url !~ '^https://' or char_length(p_url) > 500 then raise exception 'Geçerli bir https linki gir'; end if;
  end if;
  if p_match_id is not null and not exists (select 1 from matches where id = p_match_id) then
    raise exception 'Maç bulunamadı';
  end if;
  insert into media (match_id, title, url, storage_path, kind, added_by)
    values (p_match_id, v_title, case when p_storage_path is null then p_url end, p_storage_path, p_kind, v_by)
    returning * into v_row;
  return v_row;
end $$;
revoke all on function public.add_media(text, text, text, text, text, uuid) from public;
grant execute on function public.add_media(text, text, text, text, text, uuid) to anon, authenticated, service_role;