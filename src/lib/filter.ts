import type { GameRecord } from "./types";

// Shared by the wheel's candidate step and the collection filters, so a game
// that looks playable in one place is a candidate in the other. Missing data
// (null) never excludes a game.

export function fitsPlayers(
  g: Pick<GameRecord, "min_players" | "max_players">,
  players: number,
): boolean {
  return (
    (g.min_players == null || g.min_players <= players) &&
    (g.max_players == null || g.max_players >= players)
  );
}

export function fitsTime(
  g: Pick<GameRecord, "playing_time">,
  minutes: number,
): boolean {
  return g.playing_time == null || g.playing_time <= minutes;
}
