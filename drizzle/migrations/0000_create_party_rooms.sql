CREATE TABLE public.rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  game text NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  state jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX rooms_created_at_idx ON public.rooms (created_at);
GRANT ALL ON public.rooms TO service_role;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.room_pings (
  room_id uuid PRIMARY KEY REFERENCES public.rooms(id) ON DELETE CASCADE,
  version bigint NOT NULL DEFAULT 0
);
GRANT SELECT ON public.room_pings TO anon, authenticated;
GRANT ALL ON public.room_pings TO service_role;
ALTER TABLE public.room_pings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read room pings" ON public.room_pings
  FOR SELECT TO anon, authenticated USING (true);

CREATE FUNCTION public.sync_room_ping() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.room_pings (room_id, version) VALUES (NEW.id, NEW.version)
  ON CONFLICT (room_id) DO UPDATE SET version = EXCLUDED.version;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.sync_room_ping() FROM public, anon, authenticated;

CREATE TRIGGER rooms_sync_ping AFTER INSERT OR UPDATE OF version ON public.rooms
  FOR EACH ROW EXECUTE FUNCTION public.sync_room_ping();

ALTER PUBLICATION supabase_realtime ADD TABLE public.room_pings;