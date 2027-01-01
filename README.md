# Doodlebluffparty

@coding single-game prompt, cheapest possible build:

Build "Doodle Liar": a mobile-first party drawing game for exactly 5 players. How it works: every player gets the same secret word to draw EXCEPT one, the liar, who only sees "you are the liar" and must bluff. Players take turns adding ONE stroke each to a shared canvas, going round twice. Then everyone votes on who the liar is. Liar caught = players win, liar survives = liar wins, and the liar can steal the win by guessing the word. Use Lovable Cloud realtime: host creates a room with a 4-letter code, 4 friends join from their phones with the code, no sign-up, players get fun random animal names. Canvas, strokes, turns, votes and scores sync live across all 5 phones. Clean playful design, big buttons, bold colors. Structure the code so more party games can be added later.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://doodlebluffparty.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/23189a3f-892f-4a66-97cd-0b0b2678c2ed).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
