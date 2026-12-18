CREATE TABLE public.player_devices (
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, token_hash)
);
GRANT ALL ON public.player_devices TO service_role;
ALTER TABLE public.player_devices ENABLE ROW LEVEL SECURITY;
CREATE INDEX player_devices_token_idx ON public.player_devices(token_hash, player_id);

-- Existing signup tokens are the current verified devices; preserve their access.
INSERT INTO public.player_devices(player_id, token_hash)
SELECT DISTINCT s.player_id, encode(sha256(convert_to(t.token,'UTF8')),'hex')
FROM public.signup_tokens t
JOIN public.signups s ON s.id=t.signup_id
WHERE s.player_id IS NOT NULL
ON CONFLICT DO NOTHING;

-- Only a genuinely new player gets a new ownership record during public join.
CREATE OR REPLACE FUNCTION public.join_match(p_match_id uuid, p_name text, p_team text, p_position text, p_slot integer, p_token text)
RETURNS signups LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
declare v_row signups%rowtype; v_known_player uuid; v_normalized text;
begin
  if p_token is null or char_length(p_token) < 16 or char_length(p_token) > 128 then raise exception 'Geçersiz cihaz'; end if;
  v_normalized := regexp_replace(btrim(coalesce(p_name,'')), '\s+', ' ', 'g');
  select id into v_known_player from players where lower(name)=lower(v_normalized);
  v_row := _join(p_match_id, p_name, p_team, p_position, p_slot, true);
  insert into signup_tokens (signup_id, token) values (v_row.id, p_token);
  if v_known_player is null and v_row.player_id is not null then
    insert into player_devices(player_id,token_hash) values(v_row.player_id,encode(sha256(convert_to(p_token,'UTF8')),'hex')) on conflict do nothing;
  end if;
  return v_row;
end $$;
