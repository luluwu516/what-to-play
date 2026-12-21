// BGG XML API2 client. Pure functions — no env access.
// Used by both the Netlify function (prod) and the Vite dev middleware (dev).

import { XMLParser } from "fast-xml-parser";

const BGG = "https://boardgamegeek.com/xmlapi2";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  isArray: (name) => ["item", "name", "link"].includes(name),
});

async function fetchXml(
  url: string,
  token: string,
  retries = 3,
): Promise<string> {
  for (let i = 0; i < retries; i++) {
    const res = await fetch(url, {
      headers: { Accept: "application/xml", Authorization: `Bearer ${token}` },
    });
    if (res.status === 202) {
      // BGG's thing endpoint queues sometimes; back off and retry.
      await new Promise((r) => setTimeout(r, 1000));
      continue;
    }
    if (!res.ok) throw new Error(`BGG ${res.status}: ${url}`);
    return res.text();
  }
  throw new Error("BGG took too long to respond");
}

export type BggSearchHit = { id: number; title: string; year: number | null };

export async function searchGames(
  query: string,
  token: string,
): Promise<BggSearchHit[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `${BGG}/search?query=${encodeURIComponent(q)}&type=boardgame`;
  const xml = await fetchXml(url, token);
  const json = parser.parse(xml);
  const items = json?.items?.item ?? [];
  const hits: BggSearchHit[] = items.map((it: BggItem) => ({
    id: Number(it["@_id"]),
    title: pickPrimaryName(it.name) ?? "(unknown)",
    year: it.yearpublished?.["@_value"]
      ? Number(it.yearpublished["@_value"])
      : null,
  }));
  // BGG sorts by internal popularity; re-rank so prefix and word-prefix
  // matches float to the top.
  return hits.sort((a, b) => relevance(b.title, q) - relevance(a.title, q)).slice(0, 20);
}

export type BggGameDetail = {
  id: number;
  title: string;
  image_url: string | null;
  min_players: number | null;
  max_players: number | null;
  playing_time: number | null;
  weight: number | null;
};

export async function fetchGameDetail(
  id: number,
  token: string,
): Promise<BggGameDetail> {
  const xml = await fetchXml(`${BGG}/thing?id=${id}&stats=1`, token);
  return parseThing(xml, id);
}

export function parseThing(xml: string, id: number): BggGameDetail {
  const it: BggItem | undefined = parser.parse(xml)?.items?.item?.[0];
  if (!it) throw new Error(`BGG returned no item for id=${id}`);
  return {
    id,
    title: pickPrimaryName(it.name) ?? "(unknown)",
    image_url: typeof it.image === "string" ? it.image : null,
    min_players: positive(it.minplayers),
    max_players: positive(it.maxplayers),
    playing_time: positive(it.playingtime),
    weight: positive(it.statistics?.ratings?.averageweight),
  };
}

// ---- shared request handling (Netlify functions + Vite dev middleware) ----

// BGG search terms are short; anything longer is almost certainly abuse/noise.
export const MAX_QUERY_LEN = 100;

// BGG thing ids are positive integers well under this ceiling; bound them so a
// malformed/huge id never gets forwarded upstream.
export function isValidBggId(id: number): boolean {
  return Number.isInteger(id) && id > 0 && id <= 10_000_000;
}

// One place that validates input, calls BGG and shapes the JSON reply, so the
// deployed functions and the local dev server can't drift apart.
export async function handleBgg(
  kind: "search" | "thing",
  params: URLSearchParams,
  token: string | undefined,
): Promise<{ status: number; body: unknown }> {
  if (!token) {
    return { status: 500, body: { error: "BGG_API_TOKEN is not configured on the server" } };
  }
  try {
    if (kind === "search") {
      const q = params.get("q") ?? "";
      if (q.length > MAX_QUERY_LEN) return { status: 400, body: { error: "query too long" } };
      return { status: 200, body: { hits: await searchGames(q, token) } };
    }
    const id = Number(params.get("id"));
    if (!isValidBggId(id)) {
      return { status: 400, body: { error: "valid id query param required" } };
    }
    return { status: 200, body: { detail: await fetchGameDetail(id, token) } };
  } catch (e) {
    return { status: 500, body: { error: (e as Error).message } };
  }
}

// ---- helpers / minimal types ----

type BggNameEntry = { "@_type"?: string; "@_value"?: string };
type BggValue = { "@_value"?: string };
type BggItem = {
  "@_id": string;
  name?: BggNameEntry[];
  yearpublished?: BggValue;
  image?: string;
  minplayers?: BggValue;
  maxplayers?: BggValue;
  playingtime?: BggValue;
  statistics?: { ratings?: { averageweight?: BggValue } };
};

// BGG writes "0" for unknown players, time and weight (e.g. a game nobody has
// rated yet), so anything not above zero means "no data".
function positive(v: BggValue | undefined): number | null {
  const n = Number(v?.["@_value"]);
  return n > 0 ? n : null;
}

function pickPrimaryName(names: BggNameEntry[] | undefined): string | null {
  if (!names || names.length === 0) return null;
  const primary = names.find((n) => n["@_type"] === "primary");
  return (primary ?? names[0])["@_value"] ?? null;
}

export function relevance(title: string, query: string): number {
  const t = title.toLowerCase();
  const q = query.toLowerCase();
  if (t === q) return 10000;
  if (t.startsWith(q)) return 5000 - t.length;
  const tokens = q.split(/\s+/).filter(Boolean);
  const words = t.split(/[\s:,\-–—]+/).filter(Boolean);
  let wordPrefixHits = 0;
  let containsHits = 0;
  let positionPenalty = 0;
  for (const tk of tokens) {
    const wi = words.findIndex((w) => w.startsWith(tk));
    if (wi >= 0) {
      wordPrefixHits++;
      positionPenalty += wi;
      continue;
    }
    const si = t.indexOf(tk);
    if (si >= 0) {
      containsHits++;
      positionPenalty += 20 + si;
    } else {
      return -1000;
    }
  }
  return 2000 + wordPrefixHits * 300 + containsHits * 50 - positionPenalty * 8 - t.length;
}
