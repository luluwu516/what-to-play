import { describe, it, expect } from "vitest";
import { handleBgg, parseThing, relevance } from "./bgg-core";

describe("relevance", () => {
  it("scores an exact (case-insensitive) match highest", () => {
    expect(relevance("Wingspan", "wingspan")).toBe(10000);
  });

  it("ranks exact above a longer prefix match", () => {
    expect(relevance("Wingspan", "wingspan")).toBeGreaterThan(
      relevance("Wingspan Europe", "wingspan"),
    );
  });

  it("ranks a word-prefix match above a mid-word substring match", () => {
    // "cat" begins a word in the first title, but is buried inside the second.
    expect(relevance("Cat in the Box", "cat")).toBeGreaterThan(
      relevance("Scattergories", "cat"),
    );
  });

  it("returns a strong negative when a token is absent entirely", () => {
    expect(relevance("Chess", "wingspan")).toBeLessThan(0);
  });
});

const thingXml = (fields: string) => `<?xml version="1.0" encoding="utf-8"?>
<items><item type="boardgame" id="7">
  <image>https://example.com/cover.jpg</image>
  <name type="alternate" sortindex="1" value="Alt Name" />
  <name type="primary" sortindex="1" value="Primary Name" />
  ${fields}
</item></items>`;

describe("parseThing", () => {
  it("reads the primary name, cover and numbers", () => {
    const d = parseThing(
      thingXml(`<minplayers value="2" /><maxplayers value="5" /><playingtime value="45" />
        <statistics><ratings><averageweight value="2.3456" /></ratings></statistics>`),
      7,
    );
    expect(d).toEqual({
      id: 7,
      title: "Primary Name",
      image_url: "https://example.com/cover.jpg",
      min_players: 2,
      max_players: 5,
      playing_time: 45,
      weight: 2.3456,
    });
  });

  it("treats BGG's 0 (unknown) as null, never as a real 0", () => {
    const d = parseThing(
      thingXml(`<minplayers value="0" /><maxplayers value="0" /><playingtime value="0" />
        <statistics><ratings><averageweight value="0" /></ratings></statistics>`),
      7,
    );
    expect(d).toMatchObject({ min_players: null, max_players: null, playing_time: null, weight: null });
  });

  it("throws when BGG returns no item", () => {
    expect(() => parseThing("<items></items>", 7)).toThrow(/no item/);
  });
});

describe("handleBgg input checks (before any BGG call)", () => {
  const params = (q: string) => new URLSearchParams(q);

  it("refuses without a token", async () => {
    expect((await handleBgg("search", params("q=catan"), undefined)).status).toBe(500);
  });

  it("refuses a search query over 100 characters", async () => {
    const res = await handleBgg("search", params(`q=${"a".repeat(101)}`), "t");
    expect(res.status).toBe(400);
  });

  it("refuses ids that are missing, zero, negative, fractional or huge", async () => {
    for (const id of ["", "0", "-5", "1.5", "10000001", "abc"]) {
      expect((await handleBgg("thing", params(`id=${id}`), "t")).status).toBe(400);
    }
  });
});
