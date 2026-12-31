# BoucheDoku

A color-region logic puzzle (this repo used to host TigerDoku, the daily 6×6 Sudoku; that version is in the git history).

Place exactly one face in every row, every column and every color region. Faces can't touch, not even at a corner.

- **1,000 fixed levels**, 5×5 up to 12×12. Solving a level unlocks the next one. No daily reset. Level 600 is the Champion milestone (its own finale, then on to 601); finishing Level 1,000 completes the campaign. It never wraps or resets. Details of the 600 → 1,000 expansion: [`docs/expansion-1000.md`](docs/expansion-1000.md).
- **Starter faces on Levels 1–25.** New attempts on those levels begin with a few correct, locked faces (marked with a faint ring) so each one can be finished without guessing. They count toward the board, and Clear board, Undo, Restart and Hint leave them alone. Attempts started before they existed keep exactly what they had. Level 26 on is unassisted.
- **One campaign, mixed sizes.** Sizes jump around instead of climbing: 5, 12, 7, 10, 12, 8, 11, 7, … The same fixed order for everyone.
- **The original small-to-big order is retired.** Its saves (browser key `bouchedoku-campaign-v1`) and server scores are archived untouched, but never loaded, shown or counted as mixed clears. Returning players start the mixed campaign at Level 1 unless they've already played it.
- **Tap once for an X, twice for a Bouche**, tap a marked tile to clear it. Undo, Hint and Clear board work on touch or keyboard.
- **Correct Bouches lock in.** A placed face (always a correct one, since wrong ones are rejected) can't be tapped away, cleared with Backspace or Clear board, or undone. Undo and Clear board work on Xs only. Restart level and Replay board still start a fresh attempt.
- **Drag to mark:** hold the mouse button or swipe one finger across the board to put an X on every empty square you pass. Faces and existing Xs are skipped, and one drag is one Undo.
- **Win popup:** solving a level shows a trophy card with **Next level** and **Stay here** (Escape also closes it). It appears only on a fresh solve, never when a solved board loads, and the in-page Next level button stays. The last level says "Campaign complete!" with no Next level.
- **Three lives per attempt**, shown as pixel hearts. A Bouche on a square outside the board's one solution is rejected and costs a life; X, clear, Undo and Hint are free. At zero the board locks until **Restart level** (same puzzle, empty grid, three lives; hints stay spent, progress unchanged). Lives are saved with the board, so reloading or Clear board doesn't refill them.
- **Wrong guesses are remembered:** a rejected Bouche leaves a small red circle-with-slash in that square's top-right corner. It survives Undo, Clear board, reload and level switching, and trying the same square again costs no life. Restart level or Replay board starts fresh without them.
- **Region colors** are picked at display time by `assets/region-palette.js`: twelve distinct swatches, with the most different ones given to regions that touch. The same layout always gets the same colors. The board files keep their original colors, which are used only if the helper fails to load.
- **One hint per board.** It outlines one correct tile. Undo, Clear board, reload or replay don't give it back, and a hint recorded on a board earlier still counts; signed in, the account remembers it across devices.
- **Game Table layout:** charcoal page, board fit to the screen (no in-game zoom; browser pinch zoom still works), Undo / Hint / Clear board under the board, and campaign progress, the leaderboard and a folded How to play (below the leaderboard) in one sidebar, in that order on phones too.
- **Welcome screen:** the site opens on "Welcome to BoucheDoku" with the full leaderboard (real top three highlighted, then the full list) and a campaign card. Anyone can read the standings; playing needs Google sign-in ("Sign in to play", then "Start campaign" or "Continue campaign"). Signed-in players must pick a nickname before their first board. The game lives at `#play`, and "← Welcome" in the header pauses the timer and returns to the lobby without losing marks.
- **Look, sound and rewards:** animated faces, themed backgrounds, combos, milestone celebrations every 50 levels, a Champion finale at Level 600 and a Supernova finale at Level 1,000, a new face every 25 levels (41 in all, art fitted to the photo, `assets/bd-portrait.js`) 16 illustrated and themed backdrops by Level 98 plus an exclusive Aurora Borealis for signing in 3 days in a row (all earned from progress you already have; details in [`docs/backdrops.md`](docs/backdrops.md)), synthesized sounds, and Full/Reduced/Off effects with a colorblind pattern option. All of it is a separate, optional layer (`assets/bd-*.js`, `assets/bd-fx.css`) that never writes the campaign save. Details, tests and rollback: [`docs/visual-upgrade.md`](docs/visual-upgrade.md).
- **itch.io package:** `node tools/build-itch.cjs` builds `dist/BoucheDoku-Itch.zip` for an HTML5 upload; sign-in uses a popup when framed. Details and the one Supabase setting it needs: [`docs/itch.md`](docs/itch.md).
- **Art redesign:** midnight theme, a new face cutout from the original photo, Canva-made logo, campaign art and trophy, glossy hearts, milestone wreaths, and a colour-blind-safe region palette. Details: [`docs/redesign.md`](docs/redesign.md).
- **Visual polish:** a pure-CSS lighting and material layer (grain, bevels, metal medals, glowing hearts, victory light rays) in `assets/bd-polish.css`. It never changes puzzle colors or the board. Details: [`docs/visual-polish.md`](docs/visual-polish.md).
- **Design rule: no region outlines.** The board never has black or dark lines between regions. The only lines are thin, uniform white grid lines between squares, and colors alone define regions. `tests/board-style.test.cjs` checks the real pixels on every board size.
- Progress and the in-progress board are saved in your browser.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The game. |
| `campaign-v1.json` | The 100 boards (`bouchedoku-campaign-v1`). Region IDs drive the rules; colors are presentation. Don't regenerate. A board's stable ID is its number here (`board-095` = the 95th). |
| `campaign-expansion-v1.json` | Levels 101–1000, appended to the mixed order in this fixed order. Board IDs `expansion-101` … `expansion-1000`; on the server the board number is the level. Levels 101–600 are unchanged from the 600-level release. |
| `starter-faces-v1.json` | Starter faces for Levels 1–25, matched by board ID. Cell indexes are zero-based, row-major. |
| `campaign-mixed-v2.json` | The fixed mixed-size order (`bouchedoku-campaign-mixed-v2`): `level` is the mixed position, `sourceLevel` the board number above. The page stops if it doesn't use every board exactly once with matching sizes. |
| `assets/bouche-face.webp` | The face token. |
| `tools/engine.cjs` | Reference solver and conflict checker. |
| `tools/check-campaign.cjs` | Checks all 1,000 boards (one connected region per ID, exactly one solution, no duplicate layouts even rotated, mirrored or recolored, no back-to-back sizes), the mixed order, the starter faces (all correct, and the rest solvable by "only one square left" steps), and that the SQL files match the JSON. |
| `tools/build-expansion-sql.cjs` | Generates `supabase/expansion-1000.sql` from the expansion JSON. |

Run the board check with:

```bash
node tools/check-campaign.cjs
```

The page loads the four JSON files with `fetch`, so open it from a web server (GitHub Pages, or `python3 -m http.server`), not as a local file.

## Leaderboard

A shared leaderboard on Supabase for the mixed campaign: Google sign-in, one row per account, ranked by last completed level (ties share a rank). The server re-checks every solve against the board that level plays and only accepts the player's next level.

It switches on when `leaderboard-config.js` has a Supabase URL and anon key. Until then the side panel is a **local preview** of this browser's progress. Setup steps: [`docs/LEADERBOARD-SETUP.md`](docs/LEADERBOARD-SETUP.md).

| Path | What it is |
| --- | --- |
| `supabase/schema.sql` | Tables and the original five functions (the retired original order, kept so its scores stay archived). |
| `supabase/mixed-campaign.sql` | Add-on: mixed order, mixed progress, hint tracking, and the four functions the page uses. Run after the seed. |
| `supabase/expansion-600.sql` | Historical add-on: Levels 101–600 and the cap raised to 600. Superseded; it refuses to run on a database that already has Levels 601+. |
| `supabase/expansion-1000.sql` | Add-on: Levels 601–1000 and every cap raised to 1000. Run after `expansion-600.sql` (and `nickname-required.sql`). Checks that the server's 101–600 match first; never touches players, progress, hints or nicknames. See `docs/expansion-1000.md`. |
| `supabase/nickname-required.sql` | Add-on: only players with a real nickname are listed ("New player" is hidden and can't be picked). Run last. Doesn't touch progress. |
| `supabase/leaderboard-inspect.sql`, `leaderboard-fix.sql`, `rollback-leaderboard-fix.sql` | Read-only check, fix and undo for leaderboard eligibility: only "New player"/blank names are hidden, never specific accounts. Backs up the live functions first. See `docs/leaderboard-fix.md`. |
| `supabase/campaign-seed.sql` | The 100 boards for the server, generated by `tools/build-campaign-seed.cjs`. Regenerate if `campaign-v1.json` ever changes. |
| `supabase/tests/` | Local-only test helpers (never run on Supabase). |
| `vendor/supabase-js-2.120.0.js` | Supabase client, vendored so the page doesn't load code from a CDN. |
