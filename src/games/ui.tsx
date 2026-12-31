// Client-side registry: which screen to show for each game.
import type { ComponentType } from "react";
import { DoodleLiar } from "./doodle-liar/DoodleLiar";
import type { GameView } from "./registry";
import type { RoomView } from "./types";

export interface GameScreenProps {
  room: RoomView;
  view: GameView;
  /** Sends a move; resolves to false (after showing the reason) when it was refused. */
  act: (action: object) => Promise<boolean>;
  busy: boolean;
}

export const GAME_SCREENS: Record<string, ComponentType<GameScreenProps>> = {
  "doodle-liar": DoodleLiar,
};
