# Leaderboard fix: hide only "New player" and blank names

Status: **applied to the live database on 2026-12-18** (run by Mike in the SQL editor). Live board afterwards: ChubbyJedi 1000, sandbug 25, Tester 11, Bigbootyjudy 4, ranked 1–4, with no placeholder or blank names. Rollback still available (below).

## Diagnosis

- **What's wrong:** the live `public.bd_leaderboard_run(text, integer)` has an extra filter between `/*bd_hide_dec18*/` and `/*bd_end_hide*/` that drops 6 specific accounts by their IDs. Real players such as Tester are among them.
- **Where it came from:** it is **not in this repository**. No SQL file or code here contains `bd_hide`, so it was added straight to the live database. The repo's SQL never had it.
- **What the rule should be** (it is already the repo's `nickname-required.sql` rule): leave off the board only accounts still called "New player" (any capitalisation or spacing) or with a blank name.
- **Something I found while testing:** the current placeholder check misses two cases.
  - A "New player" typed with a non-breaking space between the words.
  - A name made only of an invisible zero-width character.
  - Both would show on the board as "New player" or as an empty row. The fix closes both gaps.
- **What I could not check:** I can't reach the live database from here, so I haven't seen the live function text myself. That's why there's a read-only step first, and why the migration saves whatever is live before replacing it.

## Live inspection (2026-12-18, query 1)

| Function | Hide marker | Quoted ID |
|---|---|---|
| `bd_leaderboard_run(text,integer)` | **true** | false |
| `bd_leaderboard(integer)` | false | false |
| `bd_me_run(text)` | false | false |
| `bd_set_name(text)` | false | false |
| `bd_private.clean_name(text)` | false | false |
| `bd_private.is_placeholder_name(text)` | **does not exist** | |

What this means:

- **The filter is only in `bd_leaderboard_run`.** It doesn't write the player IDs as quoted text, so it identifies them some other way. That doesn't matter, because the fix replaces the whole function.
- **`nickname-required.sql` was never fully applied on live.** The live board must be catching "New player" some other way.
- **The server doesn't refuse "New player" as a nickname.** Live `bd_set_name` can't be using the rule, because the function doesn't exist. The page does refuse it. The fix leaves `bd_set_name` alone, and the board hides those names either way.
- **The fingerprints don't match any repo version.** Not even `clean_name` matches, and its text is identical in every repo file. So they can't tell us which version is live; the backup step makes that unnecessary.
- **The fix now has two local test setups:**
  - `SHAPE=live`: no `is_placeholder_name`, and a hide filter that doesn't use quoted IDs. 43/43.
  - the repo's own chain. 44/44.
- **In the live setup, the current function leaks some names.** Before the fix, the board shows a "New player" typed with a non-breaking space, a blank name, and an invisible-only name. After the fix, none of them show.

## Files

| File | What it is |
|---|---|
| `supabase/leaderboard-inspect.sql` | **Read-only.** Lists the leaderboard functions and whether any still has a hide block or a hard-coded ID. Shows the live function text, everyone with progress by name only (with a placeholder flag), and what the public board returns now. |
| `supabase/leaderboard-fix.sql` | The migration. One `DO` statement: it all applies or nothing does. |
| `supabase/rollback-leaderboard-fix.sql` | Restores the exact function text saved by the fix. |
| `supabase/tests/leaderboard-fix-test.cjs` | Local test on a disposable database with the hide filter reproduced: `SHAPE=live` (as inspected, 43 checks) and the repo chain (44 checks). |

## What the migration does

1. **Checks** that the expected functions exist, and records the board count and a fingerprint of `bd_submit_run`.
2. **Backs up** the current live text of `bd_leaderboard`, `bd_leaderboard_run`, `bd_me_run` (and `bd_private.is_placeholder_name` if it exists; on live it doesn't, so the fix creates it).
   - The backup goes into `bd_private.function_backups` under the label `leaderboard-fix-v1`.
   - The table is private, has RLS on, and nobody but you can read it.
   - A re-run never overwrites the first backup.
3. **Re-creates** those four functions with the nickname rule only:
   - No per-account filter.
   - Ranks counted among eligible players.
   - Ties as before: two players on one level share a rank and the next rank skips (1, 1, 3).
   - `bd_me_run` uses the same rule, so your personal rank matches the board.
   - `bd_set_name` is not modified. It already calls `is_placeholder_name`, so it now also refuses the odd-space versions of "New player".
4. **Re-applies the same permissions** the functions have today:
   - Anyone can read the board.
   - Only signed-in players can call `bd_me_run`.
5. **Verifies before committing.** Any failure undoes everything:
   - No hide marker or hard-coded ID remains.
   - The placeholder rule gives the right answer on 9 sample names.
   - The board shows exactly the eligible players.
   - Every rank equals 1 + the number of eligible players above.
   - No placeholder name appears.
   - Permissions are right.
   - The board count and `bd_submit_run` are unchanged.

**Not touched:** tables, rows, levels, progress, hints, names, the 1000-level campaign, proof checking (`bd_submit_run`), `bd_use_hint`, `bd_set_name`, `bd_delete_me`, and RLS. None of these functions has a level cap, so 1000-level support isn't involved.

## How to run it (after approval)

1. **Supabase SQL editor:** paste `supabase/leaderboard-inspect.sql` and run it. It is read-only.
   - Send me query 1's results (function names and true/false flags; no IDs).
   - Optionally send query 3 (names and levels).
2. Paste the whole of `supabase/leaderboard-fix.sql` and click **Run** once.
   - Expect "Success".
   - If the editor shows notices, look for: `leaderboard-fix: OK. N eligible players on mixed-v2, N shown, 1000 boards untouched.`
3. Run `leaderboard-inspect.sql` again.
   - Query 1 should show `false` for both flags on every function.
   - Query 4 should list everyone in query 3 whose `placeholder` is false.

**Rollback:** paste `supabase/rollback-leaderboard-fix.sql` and run it. It restores the saved text exactly, including the old hide block, and changes no data. The `is_placeholder_name` function the fix created stays in place: nothing restored uses it, and only the database owner can call it.

## Front end: lighter, livelier standings

`index.html` now refreshes the board:

- when you come back to the tab, if the standings are more than 20 s old;
- once a minute while the page is visible;
- as before: after a level syncs, after a nickname change, on returning to the welcome screen, and on sign-in or sign-out.

Rules that keep this light:

- A hidden tab never polls.
- Only one request runs at a time. Ten refresh requests at once become one request plus one follow-up.

Tested in `tests/leaderboard-refresh.test.cjs` (9 checks, stubbed server, fake clock).
