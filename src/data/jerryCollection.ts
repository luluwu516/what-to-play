import type { Game, GameRecord } from "@/lib/types";

// Jerry's family collection — a fixed, read-only showcase of the board games we
// actually own. Unlike "My Collection" (which lives in each visitor's own
// IndexedDB and is theirs to edit), this list is hardcoded so everyone who
// opens the app sees the same shelf.
//
// To populate: open your own collection, use "⬇ Export / Share" to download the
// JSON, and paste its `games` array over GAMES below. It's a faithful copy of
// an export, so the shapes line up exactly. `is_new` is forced off — this is a
// curated showcase, not a feed of recent additions.

const GAMES: GameRecord[] = [];

export const JERRY_GAMES: Game[] = GAMES.map((g) => ({ ...g, is_new: false }));
