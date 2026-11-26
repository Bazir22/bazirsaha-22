CREATE TABLE public.live_refresh_signals (
  topic text PRIMARY KEY CHECK (topic IN ('matches', 'goals', 'manual_goals', 'media', 'ratings')),
  revision uuid NOT NULL DEFAULT gen_random_uuid()
);
GRANT SELECT ON public.live_refresh_signals TO anon, authenticated;
GRANT ALL ON public.live_refresh_signals TO service_role;
ALTER TABLE public.live_refresh_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read public refresh topics" ON public.live_refresh_signals FOR SELECT TO anon, authenticated USING (topic IN ('matches', 'goals', 'manual_goals', 'media', 'ratings'));
CREATE FUNCTION public._signal_public_refresh() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.live_refresh_signals(topic, revision) VALUES (TG_TABLE_NAME, gen_random_uuid())
  ON CONFLICT (topic) DO UPDATE SET revision = EXCLUDED.revision;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public._signal_public_refresh() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER matches_refresh_signal AFTER INSERT OR UPDATE OR DELETE ON public.matches FOR EACH STATEMENT EXECUTE FUNCTION public._signal_public_refresh();
CREATE TRIGGER goals_refresh_signal AFTER INSERT OR UPDATE OR DELETE ON public.goals FOR EACH STATEMENT EXECUTE FUNCTION public._signal_public_refresh();
CREATE TRIGGER manual_goals_refresh_signal AFTER INSERT OR UPDATE OR DELETE ON public.manual_goals FOR EACH STATEMENT EXECUTE FUNCTION public._signal_public_refresh();
CREATE TRIGGER media_refresh_signal AFTER INSERT OR UPDATE OR DELETE ON public.media FOR EACH STATEMENT EXECUTE FUNCTION public._signal_public_refresh();
CREATE TRIGGER ratings_refresh_signal AFTER INSERT OR UPDATE OR DELETE ON public.ratings FOR EACH STATEMENT EXECUTE FUNCTION public._signal_public_refresh();
ALTER PUBLICATION supabase_realtime ADD TABLE public.live_refresh_signals;