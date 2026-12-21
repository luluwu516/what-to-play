// Maintain Jerry's Collection (src/data/jerryCollection.ts) from BGG.
//
//   npm run add-jerry -- <BGG URL or id> [more…] [--dry-run]
//   npm run add-jerry -- --check-images [--dry-run]
//
// Adding fetches each game through the same bgg-core logic the app uses and
// inserts it into the GAMES array in BGG-id order. Games already on the shelf,
// bad inputs and BGG failures are skipped and reported; the rest are added.
//
// --check-images loads every cover; for any that no longer loads (BGG swaps
// covers now and then), it asks BGG for the current one and swaps the URL in.
//
// Only edits the file: review the diff and commit yourself. Needs Node ≥ 22.18
// (imports .ts directly) and BGG_API_TOKEN in the environment or .env.local.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { fetchGameDetail } from "../src/lib/bgg-core.ts";
import { JERRY_GAMES } from "../src/data/jerryCollection.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "src/data/jerryCollection.ts");
const ENTRY_RE = /^ {2}\{ id: (-?\d+),/gm;

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const checkImages = args.includes("--check-images");
const inputs = args.filter((a) => !a.startsWith("--"));

if (inputs.length === 0 && !checkImages) {
  console.error(
    "Usage: npm run add-jerry -- <BGG URL or id> [more…] [--dry-run]\n" +
      "       npm run add-jerry -- --check-images [--dry-run]",
  );
  process.exit(1);
}

const envFile = path.join(ROOT, ".env.local");
if (!process.env.BGG_API_TOKEN && existsSync(envFile)) process.loadEnvFile(envFile);
const token = process.env.BGG_API_TOKEN;
if (!token) {
  console.error("BGG_API_TOKEN is not set (add it to .env.local).");
  process.exit(1);
}

let source = readFileSync(FILE, "utf8");

// Text edits below rely on one-entry-per-`  { id: N,` lines. If the file was
// reformatted, stop instead of re-adding games we can no longer see.
const found = [...source.matchAll(ENTRY_RE)].length;
if (found !== JERRY_GAMES.length) {
  console.error(
    `jerryCollection.ts has ${JERRY_GAMES.length} games but only ${found} lines ` +
      `start with "  { id: N,". Was the file reformatted? Restore one game per ` +
      `"  { id: …" line, then run this again.`,
  );
  process.exit(1);
}

const done = [];
const skipped = [];

if (checkImages) await refreshImages();
if (inputs.length) await addGames();

for (const d of done) console.log(`✔ ${d}`);
for (const s of skipped) console.log(`✖ ${s}`);

if (done.length && !dryRun) {
  writeFileSync(FILE, source);
  console.log(`\nUpdated src/data/jerryCollection.ts (${done.length}). Review the diff, then commit.`);
} else if (done.length) {
  console.log("\n--dry-run: file not changed.");
} else {
  console.log(checkImages && !inputs.length && !skipped.length ? "\nAll covers load." : "\nNothing changed.");
}
if (skipped.length) process.exitCode = 1;

// ---- adding ----

async function addGames() {
  const existing = new Set(JERRY_GAMES.map((g) => g.id));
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
      const g = await fetchGameDetail(id, token);
      source = insert(source, id, formatEntry(g));
      existing.add(id);
      const w = g.weight == null ? "?" : g.weight.toFixed(2);
      done.push(
        `${g.title} (${g.id}) — ${g.min_players ?? "?"}–${g.max_players ?? "?"} players, ` +
          `${g.playing_time ?? "?"} min, weight ${w}${g.image_url ? "" : ", NO IMAGE"}`,
      );
    } catch (e) {
      skipped.push(`${id} — ${e.message}`);
    }
  }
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
function insert(text, id, entry) {
  for (const m of text.matchAll(ENTRY_RE)) {
    if (Number(m[1]) > id) return text.slice(0, m.index) + entry + text.slice(m.index);
  }
  const end = text.indexOf("\n];", text.indexOf("const GAMES"));
  if (end < 0) throw new Error("Could not find the end of the GAMES array.");
  return text.slice(0, end + 1) + entry + text.slice(end + 1);
}

// ---- --check-images ----

async function loads(url) {
  try {
    return (await fetch(url)).ok;
  } catch {
    return false;
  }
}

async function refreshImages() {
  const withCover = JERRY_GAMES.filter((g) => g.image_url);
  const ok = await Promise.all(withCover.map((g) => loads(g.image_url)));
  const broken = withCover.filter((_, i) => !ok[i]);
  // One at a time: BGG rate-limits bursts of API calls.
  for (const g of broken) {
    try {
      const fresh = (await fetchGameDetail(g.id, token)).image_url;
      if (!fresh || fresh === g.image_url || !(await loads(fresh))) {
        skipped.push(`${g.title} (${g.id}) — cover is broken and BGG has no working replacement`);
        continue;
      }
      source = source.replace(JSON.stringify(g.image_url), JSON.stringify(fresh));
      done.push(`${g.title} (${g.id}) — replaced broken cover`);
    } catch (e) {
      skipped.push(`${g.title} (${g.id}) — cover is broken; BGG lookup failed: ${e.message}`);
    }
  }
}
