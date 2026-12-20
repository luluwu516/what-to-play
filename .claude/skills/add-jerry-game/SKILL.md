---
name: add-jerry-game
description: Add board games to Jerry's Collection (src/data/jerryCollection.ts) from BoardGameGeek. Use when the user asks to add, put or include one or more games in Jerry's Collection / jerryCollection.ts, usually giving BGG URLs, BGG ids or game names.
---

# Add games to Jerry's Collection

`scripts/add-jerry-game.mjs` fetches each game from BGG (players, time, weight, cover image) and inserts it into `src/data/jerryCollection.ts` in BGG-id order. It skips games already on the shelf, inputs it can't parse and games BGG can't return, and still adds the rest.

## Steps

1. **Get BGG ids.** URLs (`https://boardgamegeek.com/boardgame/<id>/...`) and bare ids can go straight to the script.
   - If the user gives only a name, find the id first. Ask them to confirm the match when it's ambiguous, for example several editions or years.
2. **Run it.**
   ```bash
   npm run add-jerry -- <url-or-id> [<url-or-id> ...]
   ```
   Add `--dry-run` to preview without writing.
3. **Report the result.**
   - List each `✔` game with players, time and weight.
   - List each `✖` line with its reason.
   - Point out any `NO IMAGE` warning.
   - A non-zero exit only means something was skipped; the other games were still written.
4. **Don't commit or push.** The user reviews the diff first and decides. Offer to commit.

## If it fails

- `BGG_API_TOKEN is not set`: the token belongs in `.env.local`. Never ask the user to paste it into chat.
- An import or syntax error about `.ts` means Node is older than 22.18. Tell the user to upgrade Node.
