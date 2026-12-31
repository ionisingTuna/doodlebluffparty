import { useState, type FormEvent } from "react";
import { BigButton } from "@/components/BigButton";
import { PlayerChip, playerColor } from "@/components/PlayerChip";
import type { GameScreenProps } from "../ui";
import { DoodleCanvas } from "./DoodleCanvas";

export function DoodleLiar({ room, view, act, busy }: GameScreenProps) {
  const [hidden, setHidden] = useState(false);
  const [guess, setGuess] = useState("");

  const byId = (id: string | null) => room.players.find((p) => p.id === id);
  const me = byId(room.meId);
  const isHost = room.meId === room.hostId;
  const drawer = byId(view.currentDrawerId);
  const myTurn = view.phase === "drawing" && view.currentDrawerId === room.meId;
  const liar = byId(view.liarId);
  const waitingOn = room.players.length - view.votedIds.length;

  const submitGuess = (e: FormEvent) => {
    e.preventDefault();
    if (guess.trim()) void act({ type: "guess", guess });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-lg font-semibold">Round {view.round}</p>
        {view.phase === "drawing" && (
          <p className="rounded-full border-3 border-foreground bg-card px-3 py-1 font-semibold">
            Stroke {Math.min(view.strokes.length + 1, view.totalStrokes)} of {view.totalStrokes}
          </p>
        )}
      </div>

      {view.phase !== "result" && (
        <button
          type="button"
          onClick={() => setHidden((h) => !h)}
          className={`pop rounded-2xl border-3 border-foreground px-4 py-3 text-left ${
            view.isLiar ? "bg-destructive text-primary-foreground" : "bg-accent text-accent-foreground"
          }`}
        >
          <span className="block text-sm font-medium">
            {hidden ? "Tap to show your secret" : "Tap to hide from nosy neighbours"}
          </span>
          <span className="block text-2xl font-bold" data-testid="secret">
            {hidden
              ? "🙈"
              : view.isLiar
                ? "You are the liar 🤫 Bluff!"
                : `Draw: ${view.word?.toUpperCase() ?? ""}`}
          </span>
        </button>
      )}

      {view.phase === "drawing" && (
        <p
          className={`rounded-2xl border-3 border-foreground px-4 py-2 text-center text-xl font-bold ${
            myTurn ? "bg-secondary" : "bg-card"
          }`}
          role="status"
        >
          {myTurn
            ? "Your turn — draw ONE stroke!"
            : `${drawer?.emoji ?? ""} ${drawer?.name ?? "Someone"} is drawing…`}
        </p>
      )}

      <DoodleCanvas
        strokes={view.strokes}
        colorOf={(id) => playerColor(byId(id))}
        canDraw={myTurn && !busy}
        myColor={playerColor(me)}
        onStroke={(points) => act({ type: "stroke", points })}
      />

      {view.phase === "drawing" && (
        <div className="flex flex-wrap justify-center gap-2" aria-label="Drawing order">
          {view.order.map((id) => {
            const p = byId(id);
            return (
              <span
                key={id}
                title={p?.name}
                className={`flex size-11 items-center justify-center rounded-full border-3 border-foreground text-xl ${
                  id === view.currentDrawerId ? "pop scale-110" : "opacity-70"
                }`}
                style={{ backgroundColor: playerColor(p) }}
              >
                {p?.emoji}
              </span>
            );
          })}
        </div>
      )}

      {view.phase === "voting" && (
        <section className="flex flex-col gap-3">
          <h2 className="text-center text-2xl font-bold">Who is the liar?</h2>
          {room.players
            .filter((p) => p.id !== room.meId)
            .map((p) => (
              <BigButton
                key={p.id}
                variant={view.myVote === p.id ? "secondary" : "plain"}
                disabled={busy}
                aria-pressed={view.myVote === p.id}
                onClick={() => void act({ type: "vote", targetId: p.id })}
              >
                <span
                  className="flex size-9 items-center justify-center rounded-full border-3 border-foreground"
                  style={{ backgroundColor: playerColor(p) }}
                  aria-hidden
                >
                  {p.emoji}
                </span>
                {p.name}
              </BigButton>
            ))}
          <p className="text-center text-muted-foreground" role="status">
            {view.myVote
              ? `Vote locked in. Waiting for ${waitingOn} more…`
              : `${view.votedIds.length} of ${room.players.length} have voted`}
          </p>
        </section>
      )}

      {view.phase === "guess" && (
        <section className="flex flex-col gap-3 rounded-3xl border-3 border-foreground bg-card p-4">
          <h2 className="text-center text-2xl font-bold">
            {liar?.emoji} {liar?.name} was caught!
          </h2>
          {view.isLiar ? (
            <form onSubmit={submitGuess} className="flex flex-col gap-3">
              <label htmlFor="guess" className="text-center text-lg">
                Last chance: guess the word to steal the win.
              </label>
              <input
                id="guess"
                value={guess}
                onChange={(e) => setGuess(e.target.value)}
                maxLength={40}
                autoComplete="off"
                autoCapitalize="none"
                placeholder="The word was…"
                className="min-h-14 rounded-2xl border-3 border-foreground bg-background px-4 text-center text-2xl font-semibold outline-hidden focus-visible:ring-4 focus-visible:ring-ring"
              />
              <BigButton type="submit" disabled={busy || !guess.trim()}>
                Steal the win
              </BigButton>
            </form>
          ) : (
            <p className="text-center text-lg" role="status">
              They get one guess at the word to steal the win…
            </p>
          )}
        </section>
      )}

      {view.phase === "result" && (
        <section className="flex flex-col gap-4">
          <div
            className={`pop rounded-3xl border-3 border-foreground p-5 text-center ${
              view.winner === "players"
                ? "bg-accent text-accent-foreground"
                : "bg-destructive text-primary-foreground"
            }`}
          >
            <h2 className="text-3xl font-bold" data-testid="outcome">
              {view.winner === "players"
                ? "Liar caught — players win!"
                : view.stolen
                  ? "The liar steals the win!"
                  : "The liar got away!"}
            </h2>
            <p className="mt-2 text-xl">
              The word was <strong>{view.word?.toUpperCase()}</strong>
            </p>
            <p className="text-xl">
              The liar was{" "}
              <strong>
                {liar?.emoji} {liar?.name}
              </strong>
            </p>
            {view.guess !== null && <p className="mt-1">Their guess: “{view.guess}”</p>}
          </div>

          <h3 className="text-xl font-bold">Scores</h3>
          <div className="flex flex-col gap-2">
            {[...room.players]
              .sort((a, b) => b.score - a.score)
              .map((p) => {
                const votedFor = byId(view.votes?.[p.id] ?? null);
                return (
                  <PlayerChip
                    key={p.id}
                    player={p}
                    isMe={p.id === room.meId}
                    active={p.id === view.liarId}
                    showScore
                    note={
                      (p.id === view.liarId ? "The liar · " : "") +
                      (votedFor ? `voted for ${votedFor.name}` : "")
                    }
                  />
                );
              })}
          </div>

          {isHost ? (
            <BigButton disabled={busy} onClick={() => void act({ type: "next" })}>
              Next round
            </BigButton>
          ) : (
            <p className="text-center text-lg text-muted-foreground" role="status">
              Waiting for the host to start the next round…
            </p>
          )}
        </section>
      )}
    </div>
  );
}
