CREATE TABLE public.announcements (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL CHECK (length(title) BETWEEN 1 AND 80), body text NOT NULL CHECK (length(body) BETWEEN 1 AND 1000), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.announcements TO anon, authenticated;
GRANT ALL ON public.announcements TO service_role;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published announcements are readable" ON public.announcements FOR SELECT TO anon, authenticated USING (length(title) > 0);
CREATE INDEX announcements_created_at_idx ON public.announcements(created_at DESC);
CREATE TABLE public.push_devices (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_hash text NOT NULL UNIQUE, token text NOT NULL UNIQUE CHECK (length(token) BETWEEN 20 AND 4096), platform text NOT NULL CHECK (platform IN ('web','android')), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.push_devices TO service_role;
ALTER TABLE public.push_devices ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.register_push_device(p_device text, p_token text, p_platform text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE h text;
BEGIN
IF p_device IS NULL OR p_device !~ '^[0-9a-f]{48}$' OR p_token IS NULL OR length(p_token) NOT BETWEEN 20 AND 4096 OR p_platform NOT IN ('web','android') OR p_platform IS NULL THEN RAISE EXCEPTION 'Geçersiz bildirim kaydı'; END IF;
h := encode(extensions.digest(p_device,'sha256'),'hex');
IF EXISTS (SELECT 1 FROM public.push_devices WHERE token=p_token AND owner_hash<>h) THEN RAISE EXCEPTION 'Bildirim kaydı başka bir cihaza ait'; END IF;
INSERT INTO public.push_devices(owner_hash,token,platform) VALUES(h,p_token,p_platform) ON CONFLICT(owner_hash) DO UPDATE SET token=excluded.token,platform=excluded.platform,updated_at=now();
END $$;
CREATE FUNCTION public.remove_push_device(p_device text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
IF p_device IS NULL OR p_device !~ '^[0-9a-f]{48}$' THEN RAISE EXCEPTION 'Geçersiz cihaz'; END IF;
DELETE FROM public.push_devices WHERE owner_hash=encode(extensions.digest(p_device,'sha256'),'hex');
END $$;
REVOKE EXECUTE ON FUNCTION public.register_push_device(text,text,text), public.remove_push_device(text) FROM public;
GRANT EXECUTE ON FUNCTION public.register_push_device(text,text,text), public.remove_push_device(text) TO anon, authenticated, service_role;
COMMENT ON TABLE public.push_devices IS 'Private FCM device tokens. Device proof is hashed; no public read or direct write.';