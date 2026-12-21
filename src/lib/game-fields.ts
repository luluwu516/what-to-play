import type { GameRecord } from "./types";

// Text from the game form's number inputs. A blank field means "unknown".
export type GameFieldsInput = {
  minPlayers: string;
  maxPlayers: string;
  playingTime: string;
  weight: string;
};

type GameFields = Pick<
  GameRecord,
  "min_players" | "max_players" | "playing_time" | "weight"
>;

// Turn the form's text into stored numbers, or explain what's wrong. A value
// the rest of the app can't use (0 players, min > max, weight 7) would quietly
// hide the game from the wheel and filters, so it's refused here instead.
export function parseGameFields(
  input: GameFieldsInput,
): { values: GameFields } | { error: string } {
  const num = (s: string) => (s.trim() === "" ? null : Number(s));
  const min_players = num(input.minPlayers);
  const max_players = num(input.maxPlayers);
  const playing_time = num(input.playingTime);
  const weight = num(input.weight);

  const wholePositive = (n: number | null) =>
    n == null || (Number.isInteger(n) && n > 0);

  if (!wholePositive(min_players) || !wholePositive(max_players)) {
    return { error: "Players must be whole numbers of 1 or more." };
  }
  if (min_players != null && max_players != null && min_players > max_players) {
    return { error: "Min players can't be more than max players." };
  }
  if (!wholePositive(playing_time)) {
    return { error: "Time must be a whole number of minutes, 1 or more." };
  }
  if (weight != null && !(weight >= 1 && weight <= 5)) {
    return { error: "BGG weight must be between 1 and 5." };
  }
  return { values: { min_players, max_players, playing_time, weight } };
}
