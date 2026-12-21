import { describe, it, expect } from "vitest";
import { parseGameFields, type GameFieldsInput } from "./game-fields";

const blank: GameFieldsInput = { minPlayers: "", maxPlayers: "", playingTime: "", weight: "" };
const parse = (over: Partial<GameFieldsInput>) => parseGameFields({ ...blank, ...over });

describe("parseGameFields", () => {
  it("stores blank fields as null (unknown)", () => {
    expect(parse({})).toEqual({
      values: { min_players: null, max_players: null, playing_time: null, weight: null },
    });
  });

  it("accepts typical values, including min = max and weight 1 and 5", () => {
    expect(parse({ minPlayers: "2", maxPlayers: "2", playingTime: "45", weight: "1" })).toEqual({
      values: { min_players: 2, max_players: 2, playing_time: 45, weight: 1 },
    });
    expect(parse({ weight: "5" })).toHaveProperty("values.weight", 5);
    expect(parse({ weight: "2.3456" })).toHaveProperty("values.weight", 2.3456);
  });

  it("refuses 0, negative and fractional players", () => {
    for (const v of ["0", "-3", "1.5"]) {
      expect(parse({ minPlayers: v })).toHaveProperty("error");
      expect(parse({ maxPlayers: v })).toHaveProperty("error");
    }
  });

  it("refuses min players above max players", () => {
    expect(parse({ minPlayers: "5", maxPlayers: "2" })).toHaveProperty("error");
    expect(parse({ minPlayers: "3", maxPlayers: "4" })).toHaveProperty("values");
  });

  it("refuses 0 or fractional minutes", () => {
    expect(parse({ playingTime: "0" })).toHaveProperty("error");
    expect(parse({ playingTime: "12.5" })).toHaveProperty("error");
  });

  it("refuses weight just outside 1–5", () => {
    expect(parse({ weight: "0.9" })).toHaveProperty("error");
    expect(parse({ weight: "5.1" })).toHaveProperty("error");
  });
});
