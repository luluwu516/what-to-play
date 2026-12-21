# CLAUDE.md

What To Play? is a local-first PWA for picking a board game with a weighted wheel. It has no accounts and no server database. Each visitor's collection lives in their own browser's IndexedDB. The only server code is a small Netlify proxy for the BoardGameGeek (BGG) XML API.

## Commands

```bash
npm run dev       # Vite dev server on http://localhost:5173 (BGG proxy runs as dev middleware)
npm test          # Vitest unit tests
npm run lint      # ESLint (flat config)
npm run build     # tsc -b (strict) + vite build
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs lint, test and build on pushes and PRs to `main`. Run all three before committing.

## Architecture

- **Data access goes through [src/lib/repo.ts](src/lib/repo.ts).** Components never import Dexie or `db` directly. Views stay reactive through `useLiveQuery`.
- **The record shape lives in [src/lib/types.ts](src/lib/types.ts).** `GameRecord` is what IndexedDB stores. `Game` adds `is_new`, which is computed on read and never stored.
  - `id` > 0 is a BGG id. `id` < 0 is a manual entry, minted as the next negative number.
  - `new_dismissed` is `0 | 1`, not a boolean, to stay compatible with v1 exports.
- **BGG logic is written once.** [src/lib/bgg-core.ts](src/lib/bgg-core.ts) holds fetch, XML parsing, 202-retry, ranking and request handling (`handleBgg`: input bounds and JSON replies). It must not read `process.env`: the token is passed in. Two thin adapters call `handleBgg`:
  - prod: [netlify/functions/](netlify/functions/), which first apply the same-origin check in [netlify/shared/guard.ts](netlify/shared/guard.ts)
  - dev: the `bgg-dev-proxy` middleware in [vite.config.ts](vite.config.ts)

  The browser only calls `/api/bgg/*` through [src/lib/bgg-client.ts](src/lib/bgg-client.ts).
- BGG writes `0` for unknown players, time or weight. The parser turns those into `null`, never `0`.
- **Wheel:** [src/lib/wheel.ts](src/lib/wheel.ts) expands weights into slices as a pure function. The winner is drawn first, and the spin is then computed to land on it. Never derive the winner from the final rotation.
- **Shared modules: reuse them, don't re-implement.**
  - Dialogs use [src/components/Modal.tsx](src/components/Modal.tsx) (native `<dialog>`).
  - Add and edit forms validate through [src/lib/game-fields.ts](src/lib/game-fields.ts). Imported files are cleaned in `parseImport` in [src/lib/repo.ts](src/lib/repo.ts).
  - Player and time filters live in [src/lib/filter.ts](src/lib/filter.ts), shared by the wheel and the collection pages.
- **Routes** are in [src/App.tsx](src/App.tsx). `/play` is lazy-loaded so that framer-motion stays out of the other pages' bundles.
- Imports can use the `@/` alias for `src/`.

## Jerry's Collection

[src/data/jerryCollection.ts](src/data/jerryCollection.ts) is a hardcoded, read-only showcase of the family's shelf. It is separate from the visitor's own IndexedDB collection.

To add games, use the script (the `add-jerry-game` skill wraps it):

```bash
npm run add-jerry -- <BGG URL or id> [more…] [--dry-run]
```

- It reads `BGG_API_TOKEN` from `.env.local` and fetches through `bgg-core.ts`.
- It inserts entries in BGG-id order, with `status: "normal"`, `new_dismissed: 1` and `created_at` set to now.
- It skips duplicates, bad inputs and BGG failures, and still adds the rest.
- `npm run add-jerry -- --check-images` finds covers that no longer load and swaps in BGG's current URL.
- It only edits the file. It never commits.
- It edits the file as text: keep one game per `  { id: …` line. If the layout changes, it stops instead of guessing.
- It needs Node ≥ 22.18, because it imports `.ts` directly.

## Gotchas

- **CI must use `npm install`, not `npm ci`.** The lock file is generated on macOS and is missing Linux-only optional peers of `@tailwindcss/oxide`, so `npm ci` fails on the runner.
- **`BGG_API_TOKEN`** goes in `.env.local` (gitignored) and in Netlify's environment variables. Never expose it to client code: no `VITE_` prefix, no imports from `src/` components.
- The service worker precaches the app shell and caches the Google Fonts it loads. `/api/*` is neither precached nor served `index.html` offline, so BGG calls always hit the network. Offline behaviour matters when changing assets or routes.
- A lazy chunk from an old deploy fails to load after a new one ships; `main.tsx` reloads once on `vite:preloadError`.
- The Dexie database is named `wellwheel` (the v1 name). Renaming it would orphan every user's existing data. Schema changes need a new `this.version(n)` in [src/lib/db.ts](src/lib/db.ts).
- Accessibility is a project requirement: keyboard-operable controls, `aria-live` for the wheel result and semantic dialog roles. Keep them when changing UI.
