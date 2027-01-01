# Doodle Bluffparty

A mobile-first party drawing game for five players on five phones. Everyone is given the same secret word to draw, except one player, the liar, who only sees that they are the liar and has to bluff.

**Play it:** https://doodlebluffparty.lovable.app

## How a round works

1. One player creates a room and shares the four-letter code.
2. Four friends join from their phones with the code. No sign-up; players get random animal names.
3. The secret word goes to everyone but the liar.
4. Players take turns adding one stroke each to the shared canvas, going round twice.
5. Everyone votes on who the liar is.
6. Liar caught means the players win. If the liar survives, the liar wins, and the liar can steal the win outright by guessing the word.

Canvas, strokes, turns, votes and scores sync live across all five phones.

## Stack

- React and TanStack Start (TypeScript, Vite)
- Supabase for Postgres, realtime channels and server functions
- Tailwind CSS with Radix UI primitives
- Vitest for tests

Room state lives as a single JSON document per room, written only through server functions with an optimistic version lock. Secret word lists stay in server-side logic modules and are never sent to the client.

## Run it locally

You need Node.js and npm.

```sh
npm install
npm run dev
```

The dev server reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from `.env`. Those are the publishable Supabase values, protected by row level security; never put a service role key in a client build.

Other scripts: `npm run build`, `npm run test`, `npm run lint`.

## Licence

No licence file yet.
