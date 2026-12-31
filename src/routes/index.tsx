import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BigButton } from "@/components/BigButton";
import { CATALOG } from "@/games/catalog";
import { createRoom, joinRoom } from "@/lib/rooms.functions";
import { loadCreds, saveCreds } from "@/lib/session";

const DESCRIPTION =
  "A party drawing game for 5 phones. Everyone draws the same secret word, one stroke at a time — except the liar, who has to bluff.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Doodle Liar — the party drawing game with a liar" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Doodle Liar — the party drawing game with a liar" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  ["✏️", "Everyone gets the same secret word. The liar gets nothing."],
  ["🌀", "Take turns adding one stroke each to a shared drawing, twice round."],
  ["🕵️", "Vote for the liar. If caught, the liar can still steal the win by guessing the word."],
] as const;

function Index() {
  const navigate = useNavigate();
  const create = useServerFn(createRoom);
  const join = useServerFn(joinRoom);
  const [code, setCode] = useState("");

  const hostMutation = useMutation({
    mutationFn: (gameId: string) => create({ data: { gameId } }),
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      saveCreds(result.code, { playerId: result.playerId, token: result.token });
      void navigate({ to: "/room/$code", params: { code: result.code } });
    },
    onError: () => toast.error("Couldn't create a room. Try again."),
  });

  const joinMutation = useMutation({
    mutationFn: async (roomCode: string) => {
      // Already in this room on this phone? Just go back in.
      if (loadCreds(roomCode)) return { ok: true as const, roomCode, creds: null };
      const result = await join({ data: { code: roomCode } });
      if (!result.ok) return result;
      return { ok: true as const, roomCode, creds: result };
    },
    onSuccess: (result) => {
      if (!result.ok) return void toast.error(result.error);
      if (result.creds) {
        saveCreds(result.roomCode, { playerId: result.creds.playerId, token: result.creds.token });
      }
      void navigate({ to: "/room/$code", params: { code: result.roomCode } });
    },
    onError: () => toast.error("Couldn't join. Try again."),
  });

  const submitJoin = (e: FormEvent) => {
    e.preventDefault();
    if (code.length === 4) joinMutation.mutate(code);
  };

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-5 py-8">
      <header className="text-center">
        <p className="text-6xl" aria-hidden>
          🖍️
        </p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight">
          Doodle <span className="text-primary">Liar</span>
        </h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Five phones. One drawing. One of you is faking it.
        </p>
      </header>

      <form
        onSubmit={submitJoin}
        className="pop flex flex-col gap-3 rounded-3xl border-3 border-foreground bg-card p-4"
      >
        <label htmlFor="code" className="text-center text-xl font-bold">
          Got a room code?
        </label>
        <input
          id="code"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 4))}
          inputMode="text"
          autoComplete="off"
          autoCapitalize="characters"
          placeholder="ABCD"
          className="min-h-16 rounded-2xl border-3 border-foreground bg-background text-center text-4xl font-bold tracking-[0.4em] uppercase outline-hidden placeholder:text-muted-foreground/40 focus-visible:ring-4 focus-visible:ring-ring"
        />
        <BigButton type="submit" variant="secondary" disabled={code.length !== 4 || joinMutation.isPending}>
          {joinMutation.isPending ? "Joining…" : "Join room"}
        </BigButton>
      </form>

      <section className="flex flex-col gap-3">
        <h2 className="text-center text-xl font-bold">Or host a game</h2>
        {CATALOG.map((game) => (
          <div key={game.id} className="rounded-3xl border-3 border-foreground bg-card p-4">
            <p className="text-2xl font-bold">
              {game.emoji} {game.name}
            </p>
            <p className="mt-1 text-muted-foreground">
              {game.tagline} · {game.players}
            </p>
            <BigButton
              className="mt-3"
              disabled={hostMutation.isPending}
              onClick={() => hostMutation.mutate(game.id)}
            >
              {hostMutation.isPending ? "Creating…" : `Host ${game.name}`}
            </BigButton>
          </div>
        ))}
      </section>

      <section>
        <h2 className="text-center text-xl font-bold">How to play</h2>
        <ol className="mt-3 flex flex-col gap-2">
          {STEPS.map(([emoji, text]) => (
            <li
              key={text}
              className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-3 border-foreground bg-card px-4 py-3 text-lg"
            >
              <span className="text-2xl" aria-hidden>
                {emoji}
              </span>
              <span>{text}</span>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
