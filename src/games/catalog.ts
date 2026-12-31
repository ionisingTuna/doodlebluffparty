// Client-safe list of games shown on the home screen.
export interface GameMeta {
  id: string;
  name: string;
  emoji: string;
  tagline: string;
  players: string;
}

export const CATALOG: GameMeta[] = [
  {
    id: "doodle-liar",
    name: "Doodle Liar",
    emoji: "🖍️",
    tagline: "Everyone draws the secret word. One of you is faking it.",
    players: "5 players",
  },
];
