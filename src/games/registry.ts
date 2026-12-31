// Server-side registry of game logic. Add a new game here, in catalog.ts and in ui.tsx.
// Client code must only import types from this file (logic modules hold the secret word lists).
import { doodleLiar, type DoodleView } from "./doodle-liar/logic";
import type { GameLogic } from "./types";

/** Union of every game's player view; each has a literal `game` field. */
export type GameView = DoodleView;

export const GAMES: Record<string, GameLogic> = {
  [doodleLiar.id]: doodleLiar,
};
