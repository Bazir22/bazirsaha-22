ALTER TABLE public.players ADD COLUMN photo_url text;
ALTER TABLE public.signups ADD COLUMN player_id uuid REFERENCES public.players(id);
ALTER TABLE public.goals ADD COLUMN player_id uuid REFERENCES public.players(id);
ALTER TABLE public.manual_goals ADD COLUMN player_id uuid REFERENCES public.players(id);
ALTER TABLE public.ratings ADD COLUMN rater_player_id uuid REFERENCES public.players(id), ADD COLUMN ratee_player_id uuid REFERENCES public.players(id);
INSERT INTO public.players(name) SELECT DISTINCT ON(lower(name)) name FROM (SELECT player_name name FROM public.signups UNION ALL SELECT player_name FROM public.goals UNION ALL SELECT player_name FROM public.manual_goals UNION ALL SELECT rater_name FROM public.ratings UNION ALL SELECT ratee_name FROM public.ratings) x ON CONFLICT(lower(name)) DO NOTHING;
SELECT set_config('app.draft_write','on',true);
UPDATE public.signups s SET player_id=p.id FROM public.players p WHERE lower(s.player_name)=lower(p.name);
SELECT set_config('app.draft_write','off',true);
UPDATE public.goals s SET player_id=coalesce((SELECT player_id FROM public.signups WHERE match_id=s.match_id AND lower(player_name)=lower(s.player_name) LIMIT 1),p.id) FROM public.players p WHERE lower(s.player_name)=lower(p.name);
UPDATE public.manual_goals s SET player_id=p.id FROM public.players p WHERE lower(s.player_name)=lower(p.name);
UPDATE public.ratings r SET rater_player_id=(SELECT player_id FROM public.signups WHERE match_id=r.match_id AND lower(player_name)=lower(r.rater_name) LIMIT 1),ratee_player_id=(SELECT player_id FROM public.signups WHERE match_id=r.match_id AND lower(player_name)=lower(r.ratee_name) LIMIT 1);
UPDATE public.ratings r SET rater_player_id=p.id FROM public.players p WHERE r.rater_player_id IS NULL AND lower(r.rater_name)=lower(p.name);
UPDATE public.ratings r SET ratee_player_id=p.id FROM public.players p WHERE r.ratee_player_id IS NULL AND lower(r.ratee_name)=lower(p.name);
UPDATE public.players p SET photo_url=(SELECT avatar_path FROM public.signups s WHERE s.player_id=p.id AND s.avatar_path IS NOT NULL ORDER BY s.created_at DESC,s.id LIMIT 1) WHERE photo_url IS NULL;
COMMENT ON COLUMN public.signups.avatar_path IS 'DEPRECATED: replaced by players.photo_url; retained only for legacy migration history';
CREATE INDEX signups_player_id_idx ON public.signups(player_id);
CREATE INDEX goals_player_id_idx ON public.goals(player_id);
CREATE INDEX manual_goals_player_id_idx ON public.manual_goals(player_id);
CREATE OR REPLACE FUNCTION public._player_identity(p_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE v_id uuid; BEGIN INSERT INTO players(name) VALUES(p_name) ON CONFLICT(lower(name)) DO NOTHING; SELECT id INTO v_id FROM players WHERE lower(name)=lower(p_name); RETURN v_id; END $$;
REVOKE ALL ON FUNCTION public._player_identity(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._player_identity(text) TO service_role;
CREATE OR REPLACE FUNCTION public._attach_player_identity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF TG_TABLE_NAME='ratings' THEN
NEW.rater_player_id:=coalesce(NEW.rater_player_id,(SELECT player_id FROM signups WHERE match_id=NEW.match_id AND lower(player_name)=lower(NEW.rater_name) LIMIT 1),_player_identity(NEW.rater_name));
NEW.ratee_player_id:=coalesce(NEW.ratee_player_id,(SELECT player_id FROM signups WHERE match_id=NEW.match_id AND lower(player_name)=lower(NEW.ratee_name) LIMIT 1),_player_identity(NEW.ratee_name));
ELSE
IF NEW.player_id IS NULL THEN
IF TG_TABLE_NAME='goals' THEN NEW.player_id:=(SELECT player_id FROM signups WHERE match_id=NEW.match_id AND lower(player_name)=lower(NEW.player_name) LIMIT 1); END IF;
NEW.player_id:=coalesce(NEW.player_id,_player_identity(NEW.player_name));
END IF;
END IF; RETURN NEW; END $$;
CREATE TRIGGER attach_signup_player BEFORE INSERT OR UPDATE ON public.signups FOR EACH ROW EXECUTE FUNCTION public._attach_player_identity();
CREATE TRIGGER attach_goal_player BEFORE INSERT OR UPDATE ON public.goals FOR EACH ROW EXECUTE FUNCTION public._attach_player_identity();
CREATE TRIGGER attach_manual_goal_player BEFORE INSERT OR UPDATE ON public.manual_goals FOR EACH ROW EXECUTE FUNCTION public._attach_player_identity();
CREATE TRIGGER attach_rating_players BEFORE INSERT OR UPDATE ON public.ratings FOR EACH ROW EXECUTE FUNCTION public._attach_player_identity();
CREATE FUNCTION public.match_player_signups(p_match_id uuid) RETURNS TABLE(id uuid,match_id uuid,player_id uuid,player_name text,team text,"position" text,slot integer,is_substitute boolean,created_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT s.id,s.match_id,s.player_id,s.player_name,s.team,s.position,s.slot,s.is_substitute,s.created_at FROM signups s WHERE s.match_id=p_match_id ORDER BY s.created_at $$;
GRANT EXECUTE ON FUNCTION public.match_player_signups(uuid) TO anon,authenticated,service_role;
CREATE FUNCTION public.player_rating_summary(p_match_id uuid) RETURNS TABLE(player_id uuid,player_name text,avg_score numeric,votes integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT ratee_player_id,max(ratee_name),round(avg(score)::numeric,2),count(*)::int FROM ratings WHERE match_id=p_match_id GROUP BY ratee_player_id ORDER BY 3 DESC,4 DESC $$;
GRANT EXECUTE ON FUNCTION public.player_rating_summary(uuid) TO anon,authenticated,service_role;
CREATE FUNCTION public.player_rating_leaderboard() RETURNS TABLE(player_id uuid,player_name text,avg_score numeric,votes integer,matches integer,motm integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ WITH per_match AS(SELECT match_id,ratee_player_id k,max(ratee_name) name,avg(score) a,count(*) c,sum(score) s FROM ratings GROUP BY match_id,ratee_player_id),ranked AS(SELECT *,row_number() OVER(PARTITION BY match_id ORDER BY a DESC,c DESC,k) rn FROM per_match) SELECT k,max(name),round(sum(s)::numeric/sum(c),2),sum(c)::int,count(*)::int,count(*) FILTER(WHERE rn=1)::int FROM ranked GROUP BY k ORDER BY 3 DESC,4 DESC $$;
GRANT EXECUTE ON FUNCTION public.player_rating_leaderboard() TO anon,authenticated,service_role;
CREATE FUNCTION public._signal_player_photo() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.photo_url IS DISTINCT FROM OLD.photo_url THEN INSERT INTO live_refresh_signals(topic,revision) SELECT unnest(ARRAY['matches','goals','manual_goals','ratings']),gen_random_uuid() ON CONFLICT(topic) DO UPDATE SET revision=excluded.revision; END IF; RETURN NEW; END $$;
CREATE TRIGGER player_photo_refresh AFTER UPDATE OF photo_url ON public.players FOR EACH ROW EXECUTE FUNCTION public._signal_player_photo();
DROP POLICY "Anyone can upload match clips" ON storage.objects;
CREATE POLICY "Anyone can upload match clips" ON storage.objects FOR INSERT TO anon,authenticated WITH CHECK(bucket_id='media' AND name !~ '^(avatars|player-photos)/');