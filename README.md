# Realm: Daily Region Puzzle

A daily logic puzzle: place one crown in every row, column, and colored
region. No two crowns may touch, not even diagonally.

Part of the [NoodleGames](https://noodlegames.co) suite. Live at
[realm.noodlegames.co](https://realm.noodlegames.co).

## How to play

Tap a cell to cycle it `empty → ✕ → 👑 → empty`. The ✕ is a scratch mark
for your own deduction and has no effect on solving.

- Every row, column, and colored region gets exactly **one** crown.
- Two crowns can never sit diagonally next to each other.
- No submit button: the puzzle locks in the instant every rule holds.
- No fail state, no penalty for backtracking. **Reset** clears the board
  but not the clock.
- Board size follows the weekday: Mon 5x5, Tue/Wed 6x6, Thu/Fri 7x7,
  Sat 8x8, Sun 9x9.
- New puzzle at **midnight ET**.

## Scoring and sharing

Score is solve time. The timer starts on your first tap. Stats track
streak (reset to 0 after a missed day), best, average, and total time. Share text is
`Realm #N 🏰 MM:SS` (native share sheet, else clipboard). The footer's
**Share all completed** button shares every NoodleGame you finished today
in one message. A fast enough solve can claim a spot on the daily top-3
leaderboard (Supabase), and solves are saved, when signed in on the hub, to your profile history.

## Development

```sh
npm install
npm run dev        # local dev server
npm test           # Vitest: logic, hooks, App, puzzle data, style guards
npm run build      # production build to dist/
npm run deploy     # build and publish dist/ to GitHub Pages
```

Leaderboard needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in
`.env` (see `.env.example`). Without them the game runs fine and the
leaderboard stays empty.

## Puzzles

`src/data/puzzles.json` maps `YYYY-MM-DD` to `{ size, regions, solution, palette }`:
`regions` is row-major region ids, `solution[row] = col`. Dates run with
no gaps from 2026-08-21 (puzzle #1) through 2028-03-31. The client only
reads `size` and `regions`; `solution` is for QA, and `palette` is unused
(region colors come from `RealmGrid.jsx`).

```sh
npm run generate-puzzles -- --to=YYYY-MM-DD
```

The generator is seeded by date, so it is deterministic. It only appends
dates after the last existing one and never rewrites a date that may
already have been played. For each date it picks a valid crown placement,
grows regions from those cells, then repeatedly carves away any alternate
solution until a solver proves exactly one remains, and requires every
region to be one connected shape (dates before 2027-02-17 predate that
rule and some have split regions).

`tests/puzzles.test.js` checks every date with an independent solver
(unique solution matching `solution`, weekday size, no gaps, no duplicate
layouts, connected regions from 2027-02-17) and that the generator
reproduces those dates exactly (except `palette`: the generator's color
list changed after they were made, and `palette` is unused). It also fails once the last date is in
the past, as a reminder to generate more.

## Project structure

```
src/
  App.jsx               layout, header, footer, modals, win side effects
  hooks/useGameState.js today's puzzle, cells, timer, save/restore
  hooks/useStats.js     realm-stats load/save
  utils/game.js         pure game logic: dates, numbering, win check, share text
  utils/stats.js        pure stats/streak logic
  utils/shareText.js    native share / clipboard fallback
  utils/shareAll.js     cross-game "Share all" (shared copy across the suite)
  utils/leaderboard.js  leaderboard client (shared across the suite)
  lib/                  Supabase client, auth helpers, profile history
  components/           grid, modals, icons, logos
  data/puzzles.json     generated puzzles
scripts/generate-puzzles.mjs
tests/
```

localStorage keys: `realm-game-state`, `realm-stats`,
`realm-how-to-play-seen`, `realm-leaderboard-device-id`.

Stack: React 19, Vite, CSS Modules, Supabase, GitHub Pages.
