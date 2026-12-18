-- Prove player ownership with the device token created during match signup.
CREATE OR REPLACE FUNCTION public.submit_ratings(p_match_id uuid, p_rater text, p_scores jsonb, p_token text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare
  v_match matches%rowtype; v_rater text; v_rater_id uuid; v_key text; v_val text; v_ratee text; v_score int; v_n int := 0;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 128 then
    raise exception 'Geçersiz cihaz';
  end if;
  select * into v_match from matches where id = p_match_id;
  if not found then raise exception 'Maç bulunamadı'; end if;
  if ((v_match.match_date + v_match.match_time) at time zone 'Europe/Istanbul') > now() then
    raise exception 'Puanlama maç başladıktan sonra açılır';
  end if;
  select id, player_name into v_rater_id, v_rater from signups
    where match_id = p_match_id and not is_substitute and lower(player_name) = lower(btrim(coalesce(p_rater, '')));
  if v_rater is null then raise exception 'Sadece maçta oynayanlar puan verebilir'; end if;
  if not exists (select 1 from signup_tokens where signup_id = v_rater_id and token = p_token)
     and not exists (select 1 from ratings where match_id = p_match_id and lower(rater_name) = lower(v_rater) and rater_token = p_token) then
    raise exception 'Puan vermek için bu maç kaydını oluşturduğun cihazı kullanmalısın';
  end if;
  if jsonb_typeof(p_scores) <> 'object' then raise exception 'Geçersiz puanlar'; end if;
  if exists (select 1 from ratings where match_id = p_match_id and lower(rater_name) = lower(v_rater) and rater_token <> p_token) then
    raise exception 'Bu isimle başka bir cihazdan zaten puan verilmiş';
  end if;
  delete from ratings where match_id = p_match_id and lower(rater_name) = lower(v_rater);
  for v_key, v_val in select key, value from jsonb_each_text(p_scores) loop
    select player_name into v_ratee from signups
      where match_id = p_match_id and not is_substitute and lower(player_name) = lower(v_key);
    if v_ratee is null then raise exception 'Kadroda olmayan oyuncu: %', v_key; end if;
    if lower(v_ratee) = lower(v_rater) then raise exception 'Kendine puan veremezsin'; end if;
    begin
      v_score := v_val::int;
    exception when others then
      raise exception 'Puan 1 ile 10 arasında olmalı';
    end;
    if v_score < 1 or v_score > 10 then raise exception 'Puan 1 ile 10 arasında olmalı'; end if;
    insert into ratings (match_id, rater_name, ratee_name, score, rater_token)
      values (p_match_id, v_rater, v_ratee, v_score, p_token);
    v_n := v_n + 1;
  end loop;
  if v_n = 0 then raise exception 'En az bir oyuncuya puan ver'; end if;
  return v_n;
end $$;

-- Only a captain may wake the public draft timer. Admin uses a separate PIN-checked server path.
CREATE OR REPLACE FUNCTION public.draft_advance(p_match_id uuid, p_token text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  if draft_identity(p_match_id, p_token) is null then raise exception 'Draftı ilerletmek için kaptan bağlantısı gerekli'; end if;
  perform 1 from matches where id=p_match_id for update;
  perform _draft_step(p_match_id);
end $$;
REVOKE ALL ON FUNCTION public.draft_advance(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.draft_advance(uuid) TO service_role;
REVOKE ALL ON FUNCTION public.draft_advance(uuid,text) FROM public;
GRANT EXECUTE ON FUNCTION public.draft_advance(uuid,text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_draft_advance(p_match_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
begin
  perform 1 from matches where id=p_match_id for update;
  perform _draft_step(p_match_id);
end $$;
REVOKE ALL ON FUNCTION public.admin_draft_advance(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_draft_advance(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.draft_prefer(p_match_id uuid, p_player uuid, p_preference text, p_token text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
    if not exists (select 1 from signup_tokens where signup_id=p_player and token=p_token) then
      raise exception 'Tercih için bu maç kaydını oluşturduğun cihazı kullanmalısın';
    end if;
    select preference_keys into v_keys from draft_keys where match_id=p_match_id;
    if v_keys ? p_player::text and v_keys->>p_player::text<>v_hash then raise exception 'Bu isim başka cihazdan tercih yaptı'; end if;
    update draft_keys set preference_keys=jsonb_set(preference_keys,array[p_player::text],to_jsonb(v_hash)) where match_id=p_match_id;
  end if;
  if p_preference<>'ANY' and not (v_state->'slots' ? p_preference) then raise exception 'Bu dizilişte seçilen mevki yok'; end if;
  select jsonb_agg(case when p->>'id'=p_player::text then p || jsonb_build_object('preference',p_preference) else p end order by ord)
    into v_players from jsonb_array_elements(v_state->'players') with ordinality as x(p,ord);
  update match_drafts set state=v_state || jsonb_build_object('players',v_players,'revision',(v_state->>'revision')::int+1) where match_id=p_match_id;
end $$;

-- Private ownership records for signed, single-use media uploads.
CREATE TABLE public.media_uploads (
  storage_path text PRIMARY KEY,
  owner_hash text NOT NULL,
  kind text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  consumed_at timestamptz
);
GRANT ALL ON public.media_uploads TO service_role;
ALTER TABLE public.media_uploads ENABLE ROW LEVEL SECURITY;
CREATE INDEX media_uploads_owner_created_idx ON public.media_uploads(owner_hash, created_at DESC);

CREATE OR REPLACE FUNCTION public.add_media(p_title text, p_url text, p_storage_path text, p_kind text, p_added_by text, p_match_id uuid, p_token text)
RETURNS public.media LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare v_row media%rowtype; v_title text; v_by text; v_upload media_uploads%rowtype;
begin
  v_title := btrim(coalesce(p_title, ''));
  if char_length(v_title) < 1 or char_length(v_title) > 80 then raise exception 'Başlık 1-80 karakter olmalı'; end if;
  v_by := nullif(btrim(coalesce(p_added_by, '')), '');
  if v_by is not null and char_length(v_by) > 40 then raise exception 'İsim en fazla 40 karakter'; end if;
  if p_kind not in ('youtube','instagram','video','link','photo') then raise exception 'Geçersiz tür'; end if;
  if p_token is null or length(p_token)<16 or length(p_token)>128 then raise exception 'Geçersiz cihaz'; end if;
  if p_storage_path is not null then
    if p_kind not in ('video','photo') or p_storage_path !~ '^[0-9a-f-]{36}\.[a-z0-9]{2,5}$' then raise exception 'Geçersiz dosya'; end if;
    select * into v_upload from media_uploads where storage_path=p_storage_path for update;
    if not found or v_upload.consumed_at is not null or v_upload.created_at < now()-interval '2 hours'
       or v_upload.kind<>p_kind or v_upload.owner_hash<>encode(sha256(convert_to(p_token,'UTF8')),'hex') then
      raise exception 'Bu dosyayı yalnızca yüklemeyi başlatan cihaz paylaşabilir';
    end if;
  else
    if p_url is null or p_url !~ '^https://' or char_length(p_url) > 500 then raise exception 'Geçerli bir https linki gir'; end if;
  end if;
  if p_match_id is not null and not exists (select 1 from matches where id = p_match_id) then
    raise exception 'Maç bulunamadı';
  end if;
  insert into media (match_id, title, url, storage_path, kind, added_by)
    values (p_match_id, v_title, case when p_storage_path is null then p_url end, p_storage_path, p_kind, v_by)
    returning * into v_row;
  if p_storage_path is not null then update media_uploads set consumed_at=now() where storage_path=p_storage_path; end if;
  return v_row;
end $$;
REVOKE ALL ON FUNCTION public.add_media(text,text,text,text,text,uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_media(text,text,text,text,text,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.add_media(text,text,text,text,text,uuid,text) FROM public;
GRANT EXECUTE ON FUNCTION public.add_media(text,text,text,text,text,uuid,text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Anyone can upload match clips" ON storage.objects;
