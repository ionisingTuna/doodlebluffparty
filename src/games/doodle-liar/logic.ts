// Doodle Liar rules. Pure functions only: no I/O, randomness comes in through `rng`.
import { z } from "zod";
import { GameError, type GameLogic, type Rng } from "../types";
import { WORDS } from "./words";

export const PLAYER_COUNT = 5;
export const ROUNDS_OF_DRAWING = 2;
/** Points: non-liars each get `caught` when the liar is caught and guesses wrong. */
export const SCORE = { caught: 2, survive: 3, steal: 2 };

export interface Stroke {
  playerId: string;
  /** Flat x,y pairs on a 1000x1000 canvas. */
  points: number[];
}

export interface DoodleState {
  round: number;
  phase: "drawing" | "voting" | "guess" | "result";
  word: string;
  liarId: string;
  order: string[];
  strokes: Stroke[];
  votes: Record<string, string>;
  accusedId: string | null;
  guess: string | null;
  winner: "players" | "liar" | null;
  stolen: boolean;
}

export interface DoodleView {
  game: "doodle-liar";
  round: number;
  phase: DoodleState["phase"];
  order: string[];
  strokes: Stroke[];
  totalStrokes: number;
  currentDrawerId: string | null;
  isLiar: boolean;
  /** Hidden from the liar until the result. */
  word: string | null;
  /** Hidden until the vote is counted. */
  liarId: string | null;
  votedIds: string[];
  myVote: string | null;
  votes: Record<string, string> | null;
  accusedId: string | null;
  guess: string | null;
  winner: "players" | "liar" | null;
  stolen: boolean;
}

const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("stroke"),
    points: z
      .array(z.number().int().min(0).max(1000))
      .min(4)
      .max(2000)
      .refine((p) => p.length % 2 === 0),
  }),
  z.object({ type: z.literal("vote"), targetId: z.string() }),
  z.object({ type: z.literal("guess"), guess: z.string().trim().min(1).max(40) }),
  z.object({ type: z.literal("next") }),
]);
export type DoodleAction = z.infer<typeof actionSchema>;

function pick<T>(items: T[], rng: Rng): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error("empty list");
  return item;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = out[i] as T;
    out[i] = out[j] as T;
    out[j] = a;
  }
  return out;
}

export function newRound(playerIds: string[], rng: Rng, round = 1, avoidWord?: string): DoodleState {
  const liarId = pick(playerIds, rng);
  const order = shuffle(playerIds, rng);
  // The liar never draws first, so they always have something to copy.
  if (order[0] === liarId) {
    const swap = 1 + Math.floor(rng() * (order.length - 1));
    order[0] = order[swap] as string;
    order[swap] = liarId;
  }
  return {
    round,
    phase: "drawing",
    word: pick(WORDS.filter((w) => w !== avoidWord), rng),
    liarId,
    order,
    strokes: [],
    votes: {},
    accusedId: null,
    guess: null,
    winner: null,
    stolen: false,
  };
}

export function currentDrawer(state: DoodleState): string | null {
  if (state.phase !== "drawing") return null;
  return state.order[state.strokes.length % state.order.length] ?? null;
}

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function act(
  prev: DoodleState,
  ctx: { playerId: string; isHost: boolean },
  rawAction: unknown,
  rng: Rng,
): { state: DoodleState; scores?: Record<string, number> } {
  const parsed = actionSchema.safeParse(rawAction);
  if (!parsed.success) throw new GameError("That move isn't allowed.");
  const action = parsed.data;
  const state: DoodleState = { ...prev, strokes: [...prev.strokes], votes: { ...prev.votes } };
  const others = state.order.filter((id) => id !== state.liarId);

  switch (action.type) {
    case "stroke": {
      if (state.phase !== "drawing") throw new GameError("Drawing is over.");
      if (currentDrawer(state) !== ctx.playerId) throw new GameError("It's not your turn.");
      state.strokes.push({ playerId: ctx.playerId, points: action.points });
      if (state.strokes.length >= state.order.length * ROUNDS_OF_DRAWING) state.phase = "voting";
      return { state };
    }
    case "vote": {
      if (state.phase !== "voting") throw new GameError("Voting isn't open.");
      if (action.targetId === ctx.playerId) throw new GameError("You can't vote for yourself.");
      if (!state.order.includes(action.targetId)) throw new GameError("Unknown player.");
      state.votes[ctx.playerId] = action.targetId;
      if (Object.keys(state.votes).length < state.order.length) return { state };

      const counts = new Map<string, number>();
      for (const target of Object.values(state.votes)) {
        counts.set(target, (counts.get(target) ?? 0) + 1);
      }
      const top = Math.max(...counts.values());
      const leaders = [...counts].filter(([, n]) => n === top).map(([id]) => id);
      // A tie means nobody is accused, so the liar gets away.
      state.accusedId = leaders.length === 1 ? (leaders[0] ?? null) : null;
      if (state.accusedId === state.liarId) {
        state.phase = "guess";
        return { state };
      }
      state.phase = "result";
      state.winner = "liar";
      return { state, scores: { [state.liarId]: SCORE.survive } };
    }
    case "guess": {
      if (state.phase !== "guess") throw new GameError("No guess needed right now.");
      if (ctx.playerId !== state.liarId) throw new GameError("Only the liar can guess.");
      state.guess = action.guess;
      state.phase = "result";
      if (normalize(action.guess) === normalize(state.word)) {
        state.winner = "liar";
        state.stolen = true;
        return { state, scores: { [state.liarId]: SCORE.steal } };
      }
      state.winner = "players";
      return { state, scores: Object.fromEntries(others.map((id) => [id, SCORE.caught])) };
    }
    case "next": {
      if (state.phase !== "result") throw new GameError("The round isn't over yet.");
      if (!ctx.isHost) throw new GameError("Only the host can start the next round.");
      return { state: newRound(state.order, rng, state.round + 1, state.word) };
    }
  }
}

function view(state: DoodleState, playerId: string): DoodleView {
  const revealed = state.phase === "guess" || state.phase === "result";
  const isLiar = playerId === state.liarId;
  return {
    game: "doodle-liar",
    round: state.round,
    phase: state.phase,
    order: state.order,
    strokes: state.strokes,
    totalStrokes: state.order.length * ROUNDS_OF_DRAWING,
    currentDrawerId: currentDrawer(state),
    isLiar,
    word: !isLiar || state.phase === "result" ? state.word : null,
    liarId: revealed ? state.liarId : null,
    votedIds: Object.keys(state.votes),
    myVote: state.votes[playerId] ?? null,
    votes: revealed ? state.votes : null,
    accusedId: revealed ? state.accusedId : null,
    guess: state.phase === "result" ? state.guess : null,
    winner: state.winner,
    stolen: state.stolen,
  };
}

export const doodleLiar: GameLogic = {
  id: "doodle-liar",
  minPlayers: PLAYER_COUNT,
  maxPlayers: PLAYER_COUNT,
  start: (playerIds, rng) => newRound(playerIds, rng),
  act: (state, ctx, action, rng) => act(state as DoodleState, ctx, action, rng),
  view: (state, playerId) => view(state as DoodleState, playerId),
};
