# Guess the Movie (Devvit Web)

Guess a movie title as letters reveal over time. Endless mode — play as many movies as you like.

## File structure

```
devvit.json                 App config: post entry, redis + reddit permissions, mod menu
package.json                Scripts: dev (playtest), deploy (upload), check:movies
vite.config.ts              Builds client -> dist/client, server -> dist/server/index.cjs
tsconfig.json, tools/       TypeScript project refs (client / server / shared)
scripts/check-movies.mjs    Validates movies.json (count, genres, clue rules, title length)
src/
  shared/api.ts             Types + scoring RULES used by both sides (no answers here)
  server/
    index.ts                Hono app: /api/* for the client, /internal/* for Reddit
    data/movies.ts          1000 movies. Server-only: never import from src/client
    data/movies.json        The movie database (title, year, genre, clue)
    core/puzzle.ts          Utilities: normalize, buildMask, letterPositions, shuffled, MOVIES
    core/game.ts            Per-player game state in Redis, reveals, scoring, share text
    core/post.ts            Creates a new post (called from mod menu)
    routes/api.ts           GET state / POST next / POST reveal / POST guess / POST share
    routes/menu.ts          Mod menu: "Create Guess the Movie post"
  client/
    index.html, main.tsx    Entry
    App.tsx                 Screen layout per status (new / playing / won / lost)
    hooks/useGame.ts        Talks to the server, runs the local clock, refetches on each reveal
    components/TitleBoard   Masked title tiles
    components/GuessBox     Input + letter/word guess, shows "Tried: A B C"
    components/ResultCard   Score card + "Next movie" + "Share score to comments"
    index.css               Mobile-first styles, no vertical scroll
```

## Flow

1. User opens the post → GET /api/state → shows stats + "Start" button
2. POST /api/next → picks an unseen random movie, starts the round
3. Letters reveal automatically every 8s or via "Reveal a letter" (costs score)
4. Single-letter guesses: hit reveals all matching positions; miss costs score
5. Full-title guess: correct → won; wrong → costs score
6. All letters revealed → lost (score 0)
7. POST /api/next again for the next movie

## Anti-cheat

- The title never leaves the server until the game is over — the browser only gets the mask.
- Reveal order, start time, guesses, and score all live in Redis.
- Letters unlock from server time (`elapsed / 8s + button presses`), so refreshing doesn't help.
- The share text is built on the server from the stored result.

## Redis keys (all JSON strings)

- `round:{userId}` — current round state (movieIndex, startedAt, order, manualReveals, wrongGuesses, lettersTried, letterHits, status, endedAt, shared, counted)
- `seen:{userId}` — array of seen movie indices; resets when all 1000 have been played
- `stats:{userId}` — `{ totalScore, played, solved }`

## Scoring (`src/shared/api.ts`)

`1000 − 2/sec − 30/letter revealed − 50/wrong guess`, floor 0. Full reveal = loss, score 0.

## Validating movies

```
npm run check:movies
```

Rules: ≥1000 entries, no duplicate titles, year 1920–2026, valid genre, clue ≤120 chars, no title word (>3 letters) in clue, title ≤30 letter characters.
