import type { Player } from "@/games/types";
import { cn } from "@/lib/utils";

export const playerColor = (player: Player | undefined) =>
  player ? `var(--player-${player.color})` : "var(--muted-foreground)";

export function PlayerChip({
  player,
  isMe,
  active,
  showScore,
  note,
}: {
  player: Player;
  isMe?: boolean;
  active?: boolean;
  showScore?: boolean;
  note?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border-3 border-foreground bg-card px-3 py-2",
        active && "pop bg-secondary",
      )}
    >
      <span
        className="flex size-10 shrink-0 items-center justify-center rounded-full border-3 border-foreground text-xl"
        style={{ backgroundColor: playerColor(player) }}
        aria-hidden
      >
        {player.emoji}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-lg font-semibold">
          {player.name}
          {isMe && <span className="text-muted-foreground"> (you)</span>}
        </span>
        {note && <span className="block truncate text-sm text-muted-foreground">{note}</span>}
      </span>
      {showScore && <span className="shrink-0 text-xl font-bold">{player.score}</span>}
    </div>
  );
}
