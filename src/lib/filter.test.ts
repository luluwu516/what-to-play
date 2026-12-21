import { describe, it, expect } from "vitest";
import { fitsPlayers, fitsTime } from "./filter";

describe("fitsPlayers", () => {
  const g = { min_players: 3, max_players: 4 };

  it("includes both ends of the range", () => {
    expect(fitsPlayers(g, 3)).toBe(true);
    expect(fitsPlayers(g, 4)).toBe(true);
  });

  it("excludes counts just outside the range", () => {
    expect(fitsPlayers(g, 2)).toBe(false);
    expect(fitsPlayers(g, 5)).toBe(false);
  });

  it("treats missing bounds as open", () => {
    expect(fitsPlayers({ min_players: null, max_players: null }, 99)).toBe(true);
    expect(fitsPlayers({ min_players: 2, max_players: null }, 1)).toBe(false);
  });
});

describe("fitsTime", () => {
  it("includes a game that takes exactly the time available", () => {
    expect(fitsTime({ playing_time: 60 }, 60)).toBe(true);
    expect(fitsTime({ playing_time: 61 }, 60)).toBe(false);
  });

  it("includes games with unknown length", () => {
    expect(fitsTime({ playing_time: null }, 5)).toBe(true);
  });
});
