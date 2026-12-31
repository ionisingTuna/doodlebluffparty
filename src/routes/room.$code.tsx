import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { BigButton } from "@/components/BigButton";
import { PlayerChip } from "@/components/PlayerChip";
import { CATALOG } from "@/games/catalog";
import type { RoomView } from "@/games/types";
import { GAME_SCREENS } from "@/games/ui";
import { useRoom } from "@/hooks/use-room";
import { joinRoom } from "@/lib/rooms.functions";
import { loadCreds, saveCreds, type Creds } from "@/lib/session";

export const Route = createFileRoute("/room/$code")({
  head: ({ params }) => ({
    meta: [
      { title: `Room ${params.code.toUpperCase()} — Doodle Liar` },
      { name: "description", content: "Join this Doodle Liar room and play from your phone." },
      { property: "og:title", content: `Join room ${params.code.toUpperCase()} — Doodle Liar` },
      { property: "og:description", content: "Join this Doodle Liar room and play from your phone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RoomPage,
});

function Shell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-4 py-5">
      {children}
    </main>
  );
}

function Notice({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Shell>
      <div className="my-auto flex flex-col gap-4 text-center">
        <h1 className="text-3xl font-bold">{title}</h1>
        {children}
      </div>
    </Shell>
  );
}

const HomeLink = () => (
  <Link to="/" className="text-lg font-semibold text-primary underline underline-offset-4">
    Back to start
  </Link>
);

function RoomPage() {
  const code = Route.useParams().code.toUpperCase();
  // undefined = this phone's saved seat hasn't been read yet (it lives in browser storage).
  const [creds, setCreds] = useState<Creds | null | undefined>(undefined);
  useEffect(() => setCreds(loadCreds(code)), [code]);

  const join = useServerFn(joinRoom);
  const joinMutation = useMutation({
    mutationFn: () => join({ data: { code } }),
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      const next = { playerId: result.playerId, token: result.token };
      saveCreds(code, next);
      setCreds(next);
    },
    onError: () => toast.error("Couldn't join. Try again."),
  });

  const { query, act, busy } = useRoom(code, creds ?? null);

  const joinCard = (
    <Notice title={`Join room ${code}?`}>
      <p className="text-lg text-muted-foreground">You'll get a random animal name. No sign-up.</p>
      <BigButton disabled={joinMutation.isPending} onClick={() => joinMutation.mutate()}>
        {joinMutation.isPending ? "Joining…" : "Join room"}
      </BigButton>
      <HomeLink />
    </Notice>
  );

  if (creds === undefined) return <Notice title="Loading…" />;
  if (creds === null) return joinCard;
  if (query.isError) {
    return (
      <Notice title="Can't reach the room">
        <BigButton onClick={() => void query.refetch()}>Try again</BigButton>
        <HomeLink />
      </Notice>
    );
  }
  if (!query.data) return <Notice title="Loading…" />;
  if (!query.data.ok) {
    if (query.data.error === "not_member") return joinCard;
    return (
      <Notice title="Room not found">
        <p className="text-lg text-muted-foreground">
          Check the 4-letter code. Rooms close after a day.
        </p>
        <HomeLink />
      </Notice>
    );
  }

  const room = query.data.room;
  const Screen = GAME_SCREENS[room.gameId];
  const gameName = CATALOG.find((g) => g.id === room.gameId)?.name ?? "Party game";

  return (
    <Shell>
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <Link to="/" className="truncate text-2xl font-bold">
          {gameName}
        </Link>
        <span className="rounded-full border-3 border-foreground bg-secondary px-3 py-1 font-bold tracking-widest">
          {room.code}
        </span>
      </header>
      {room.game && Screen ? (
        <Screen room={room} view={room.game} act={act} busy={busy} />
      ) : (
        <Lobby room={room} act={act} busy={busy} />
      )}
    </Shell>
  );
}

function Lobby({
  room,
  act,
  busy,
}: {
  room: RoomView;
  act: (action: object) => Promise<boolean>;
  busy: boolean;
}) {
  const isHost = room.meId === room.hostId;
  const missing = room.minPlayers - room.players.length;
  const emptySeats = Math.max(0, room.maxPlayers - room.players.length);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Link copied — send it to your friends.");
    } catch {
      toast.error("Couldn't copy. Share the code instead.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="pop rounded-3xl border-3 border-foreground bg-card p-5 text-center">
        <p className="text-lg text-muted-foreground">Room code</p>
        <p className="text-7xl font-bold tracking-[0.2em] text-primary" data-testid="room-code">
          {room.code}
        </p>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="mt-2 min-h-11 text-lg font-semibold underline underline-offset-4"
        >
          Copy invite link
        </button>
      </section>

      <h2 className="text-xl font-bold">
        Players {room.players.length}/{room.maxPlayers}
      </h2>
      <div className="flex flex-col gap-2">
        {room.players.map((p) => (
          <PlayerChip
            key={p.id}
            player={p}
            isMe={p.id === room.meId}
            {...(p.id === room.hostId ? { note: "Host" } : {})}
          />
        ))}
        {Array.from({ length: emptySeats }, (_, i) => (
          <div
            key={i}
            className="rounded-2xl border-3 border-dashed border-muted-foreground px-4 py-4 text-center text-muted-foreground"
          >
            Waiting for a friend…
          </div>
        ))}
      </div>

      {isHost ? (
        <BigButton disabled={missing > 0 || busy} onClick={() => void act({ type: "start" })}>
          {missing > 0 ? `Need ${missing} more to start` : "Start game"}
        </BigButton>
      ) : (
        <p className="text-center text-lg text-muted-foreground" role="status">
          {missing > 0 ? "Waiting for everyone to join…" : "Waiting for the host to start…"}
        </p>
      )}
    </div>
  );
}
