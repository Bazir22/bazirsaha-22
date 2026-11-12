-- Signups are no longer readable directly; the app reads one match's roster at a time.
DROP POLICY IF EXISTS "Signups are public" ON public.signups;
REVOKE SELECT ON public.signups FROM anon, authenticated;

-- Roster of a single match (no tokens, no payments).
CREATE OR REPLACE FUNCTION public.match_signups(p_match_id uuid)
RETURNS TABLE(id uuid, match_id uuid, player_name text, team text, "position" text, slot integer, is_substitute boolean, created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.id, s.match_id, s.player_name, s.team, s.position, s.slot, s.is_substitute, s.created_at
  FROM public.signups s
  WHERE s.match_id = p_match_id
  ORDER BY s.created_at
$$;

-- Only head counts for the match list.
CREATE OR REPLACE FUNCTION public.match_signup_counts()
RETURNS TABLE(match_id uuid, main_count integer, bench_count integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.match_id,
         count(*) FILTER (WHERE NOT s.is_substitute)::int,
         count(*) FILTER (WHERE s.is_substitute)::int
  FROM public.signups s
  GROUP BY s.match_id
$$;

REVOKE ALL ON FUNCTION public.match_signups(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.match_signup_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.match_signups(uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_signup_counts() TO anon, authenticated, service_role;

-- Live updates: roster changes bump the (public, realtime) match row.
ALTER TABLE public.matches ADD COLUMN IF NOT EXISTS roster_updated_at timestamptz;

CREATE OR REPLACE FUNCTION public._touch_match_roster()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE public.matches SET roster_updated_at = now() WHERE id = OLD.match_id;
  END IF;
  IF TG_OP <> 'DELETE' AND (TG_OP = 'INSERT' OR NEW.match_id IS DISTINCT FROM OLD.match_id) THEN
    UPDATE public.matches SET roster_updated_at = now() WHERE id = NEW.match_id;
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public._touch_match_roster() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS signups_touch_match ON public.signups;
CREATE TRIGGER signups_touch_match
AFTER INSERT OR UPDATE OR DELETE ON public.signups
FOR EACH ROW EXECUTE FUNCTION public._touch_match_roster();