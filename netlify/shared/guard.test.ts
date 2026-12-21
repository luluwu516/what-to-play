import { describe, it, expect } from "vitest";
import { isSameOrigin } from "./guard";

const req = (headers: Record<string, string>) =>
  new Request("https://what-to-play.example/api/bgg/search?q=x", { headers });

describe("isSameOrigin", () => {
  it("rejects requests the browser marks as cross-site", () => {
    expect(isSameOrigin(req({ "sec-fetch-site": "cross-site", origin: "https://what-to-play.example" }))).toBe(false);
  });

  it("accepts requests the browser marks as same-origin", () => {
    expect(isSameOrigin(req({ "sec-fetch-site": "same-origin" }))).toBe(true);
  });

  it("rejects a bare request with no origin signals (e.g. curl)", () => {
    expect(isSameOrigin(req({}))).toBe(false);
  });

  it("falls back to Origin/Referer host when Fetch Metadata is missing", () => {
    expect(isSameOrigin(req({ referer: "https://what-to-play.example/collection/add" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "https://evil.example" }))).toBe(false);
    expect(isSameOrigin(req({ referer: "not a url" }))).toBe(false);
  });
});
