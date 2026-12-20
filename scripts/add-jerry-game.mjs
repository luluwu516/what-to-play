// Add games to Jerry's Collection (src/data/jerryCollection.ts) from BGG.
//
//   npm run add-jerry -- <BGG URL or id> [more…] [--dry-run]
//
// Fetches each game through the same bgg-core logic the app uses, then inserts
// it into the GAMES array in BGG-id order. Games already on the shelf, bad
// inputs and BGG failures are skipped and reported; the rest are still added.
// Only edits the file: review the diff and commit yourself.
//
// Needs Node ≥ 22.18 (imports bgg-core.ts directly) and BGG_API_TOKEN in the
// environment or in .env.local.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { fetchGameDetail } from "../src/lib/bgg-core.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "src/data/jerryCollection.ts");
const ENTRY_RE = /^ {2}\{ id: (-?\d+),/gm;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const inputs = args.filter((a) => a !== "--dry-run");

if (inputs.length === 0) {
  console.error("Usage: npm run add-jerry -- <BGG URL or id> [more…] [--dry-run]");
  process.exit(1);
}

const envFile = path.join(ROOT, ".env.local");
if (!process.env.BGG_API_TOKEN && existsSync(envFile)) process.loadEnvFile(envFile);
const token = process.env.BGG_API_TOKEN;
if (!token) {
  console.error("BGG_API_TOKEN is not set (add it to .env.local).");
  process.exit(1);
}

// "https://boardgamegeek.com/boardgame/240980/blood-on-the-clocktower" or "240980"
function parseId(input) {
  const m = input.match(/^\d+$/) ? [null, input] : input.match(/boardgame\w*\/(\d+)/);
  const id = m ? Number(m[1]) : NaN;
  return Number.isInteger(id) && id > 0 ? id : null;
}

function formatEntry(g) {
  const weight = g.weight == null ? null : Number(g.weight.toFixed(4));
  const image = g.image_url == null ? "null" : JSON.stringify(g.image_url);
  return (
    `  { id: ${g.id}, title: ${JSON.stringify(g.title)}, ` +
    `min_players: ${g.min_players}, max_players: ${g.max_players}, ` +
    `playing_time: ${g.playing_time}, weight: ${weight}, ` +
    `status: "normal", new_dismissed: 1, created_at: "${new Date().toISOString()}",\n` +
    `    image_url: ${image} },\n`
  );
}

// Insert before the first entry with a larger id, or at the end of GAMES.
function insert(source, id, entry) {
  for (const m of source.matchAll(ENTRY_RE)) {
    if (Number(m[1]) > id) return source.slice(0, m.index) + entry + source.slice(m.index);
  }
  const end = source.indexOf("\n];", source.indexOf("const GAMES"));
  if (end < 0) throw new Error("Could not find the end of the GAMES array.");
  return source.slice(0, end + 1) + entry + source.slice(end + 1);
}

let source = readFileSync(FILE, "utf8");
const existing = new Set([...source.matchAll(ENTRY_RE)].map((m) => Number(m[1])));
const added = [];
const skipped = [];

for (const input of inputs) {
  const id = parseId(input);
  if (id == null) {
    skipped.push(`${input} — not a BGG URL or id`);
    continue;
  }
  if (existing.has(id)) {
    skipped.push(`${id} — already in Jerry's Collection`);
    continue;
  }
  try {
    const game = await fetchGameDetail(id, token);
    source = insert(source, id, formatEntry(game));
    existing.add(id);
    added.push(game);
  } catch (e) {
    skipped.push(`${id} — ${e.message}`);
  }
}

for (const g of added) {
  const w = g.weight == null ? "?" : g.weight.toFixed(2);
  console.log(
    `✔ ${g.title} (${g.id}) — ${g.min_players}–${g.max_players} players, ` +
      `${g.playing_time} min, weight ${w}${g.image_url ? "" : ", NO IMAGE"}`,
  );
}
for (const s of skipped) console.log(`✖ ${s}`);

if (added.length && !dryRun) {
  writeFileSync(FILE, source);
  console.log(`\nAdded ${added.length} game(s) to src/data/jerryCollection.ts. Review the diff, then commit.`);
} else if (added.length) {
  console.log("\n--dry-run: file not changed.");
} else {
  console.log("\nNothing added.");
}
if (skipped.length) process.exitCode = 1;
