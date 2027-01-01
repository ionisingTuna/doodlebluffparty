CREATE OR REPLACE FUNCTION public.sync_room_ping() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  -- Data-free doorbell on a topic only the room's players know (the room id is never listed publicly).
  PERFORM realtime.send(
    jsonb_build_object('version', NEW.version),
    'ping',
    'room:' || NEW.id::text,
    false
  );
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.sync_room_ping() FROM public, anon, authenticated;

DROP POLICY "Anyone can read room pings" ON public.room_pings;
REVOKE SELECT ON public.room_pings FROM anon, authenticated;
ALTER PUBLICATION supabase_realtime DROP TABLE public.room_pings;
COMMENT ON TABLE public.room_pings IS 'DEPRECATED: replaced by realtime broadcast on topic room:<room id>, sent by sync_room_ping()';