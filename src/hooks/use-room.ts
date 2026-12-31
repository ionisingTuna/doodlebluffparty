import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getRoom, roomAction } from "@/lib/rooms.functions";
import type { Creds } from "@/lib/session";

/** Live room state for one player, plus `act` to send a move. */
export function useRoom(code: string, creds: Creds | null) {
  const queryClient = useQueryClient();
  const fetchRoom = useServerFn(getRoom);
  const sendAction = useServerFn(roomAction);

  const query = useQuery({
    queryKey: ["room", code, creds?.playerId ?? null],
    enabled: creds !== null,
    // Safety net in case a live update is missed on a flaky connection.
    refetchInterval: 15000,
    queryFn: async () => {
      if (!creds) throw new Error("Not joined");
      return fetchRoom({ data: { code, ...creds } });
    },
  });

  const roomId = query.data?.ok ? query.data.room.id : null;

  useEffect(() => {
    if (!roomId) return;
    let subscribedBefore = false;
    const refresh = () => void queryClient.invalidateQueries({ queryKey: ["room", code] });
    const channel = supabase
      .channel(`room-ping-${roomId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "room_pings", filter: `room_id=eq.${roomId}` },
        refresh,
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        if (subscribedBefore) refresh();
        subscribedBefore = true;
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, code, roomId]);

  const mutation = useMutation({
    mutationFn: async (action: object) => {
      if (!creds) throw new Error("Not joined");
      return sendAction({ data: { code, ...creds, action: JSON.stringify(action) } });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["room", code] }),
  });
  const { mutateAsync } = mutation;

  const act = useCallback(
    async (action: object): Promise<boolean> => {
      try {
        const result = await mutateAsync(action);
        if (!result.ok) toast.error(result.error);
        return result.ok;
      } catch {
        toast.error("Couldn't reach the game. Check your connection and try again.");
        return false;
      }
    },
    [mutateAsync],
  );

  return { query, act, busy: mutation.isPending };
}
