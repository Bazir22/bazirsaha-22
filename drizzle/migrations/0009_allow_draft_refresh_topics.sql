ALTER TABLE public.live_refresh_signals DROP CONSTRAINT live_refresh_signals_topic_check;
ALTER TABLE public.live_refresh_signals ADD CONSTRAINT live_refresh_signals_topic_check CHECK (
  topic = ANY (ARRAY['matches', 'goals', 'manual_goals', 'media', 'ratings'])
  OR topic ~ '^draft:[0-9a-f-]{36}$'
);

-- Regression checks: successful writes are rolled back without changing live data.
DO $$
DECLARE
  v_match uuid;
  v_topic text;
BEGIN
  BEGIN
    FOREACH v_topic IN ARRAY ARRAY['matches', 'goals', 'manual_goals', 'media', 'ratings', 'draft:00000000-0000-0000-0000-000000000000'] LOOP
      INSERT INTO public.live_refresh_signals(topic) VALUES (v_topic)
      ON CONFLICT (topic) DO UPDATE SET revision = gen_random_uuid();
    END LOOP;
    RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'rollback successful topic checks';
  EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
  END;

  BEGIN
    INSERT INTO public.live_refresh_signals(topic) VALUES ('draft:not-a-match-id');
    RAISE EXCEPTION 'Malformed draft topic was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;

  SELECT id INTO v_match FROM public.matches LIMIT 1;
  IF v_match IS NOT NULL THEN
    BEGIN
      INSERT INTO public.match_drafts(match_id, state) VALUES (v_match, '{}'::jsonb)
      ON CONFLICT (match_id) DO UPDATE SET state = public.match_drafts.state;
      IF NOT EXISTS (SELECT 1 FROM public.live_refresh_signals WHERE topic = 'draft:' || v_match::text) THEN
        RAISE EXCEPTION 'Draft trigger did not create a refresh signal';
      END IF;
      RAISE EXCEPTION USING ERRCODE = 'ZX001', MESSAGE = 'rollback successful draft trigger check';
    EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
    END;
  END IF;
END $$;