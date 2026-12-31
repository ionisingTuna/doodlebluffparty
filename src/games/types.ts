// Shared contracts for every party game. A game = pure logic (server) + a UI component (client).
import type { GameView } from "./registry";

export interface Player {
  id: string;
  name: string;
  emoji: string;
  /** 1-based index into the --player-N color tokens. */
  color: number;
  score: number;
}

export interface StoredPlayer extends Player {
  token: string;
}

/** Stored in rooms.state. `game` is null while the room is in the lobby. */
export interface RoomState {
  hostId: string;
  players: StoredPlayer[];
  game: unknown;
}

/** What one player is allowed to see. Never contains tokens or other players' secrets. */
export interface RoomView {
  id: string;
  code: string;
  gameId: string;
  hostId: string;
  meId: string;
  players: Player[];
  minPlayers: number;
  maxPlayers: number;
  game: GameView | null;
}

/** Thrown by game logic for a rule violation; its message is shown to the player. */
export class GameError extends Error {}

export type Rng = () => number;

export interface GameLogic {
  id: string;
  minPlayers: number;
  maxPlayers: number;
  start(playerIds: string[], rng: Rng): unknown;
  act(
    state: unknown,
    ctx: { playerId: string; isHost: boolean },
    action: unknown,
    rng: Rng,
  ): { state: unknown; scores?: Record<string, number> };
  view(state: unknown, playerId: string): GameView;
}
