# BoucheDoku 600 → 1,000 levels

Status: on the development branch for review. **Not deployed, and no production SQL has been run.** The live site (`main`) and the live database are unchanged until approved.

**Checkpoint:** commit `e306f32`, the live `main` before this change, tagged `pre-1000-expansion` locally.

**Source:** `BoucheDoku-1000.zip` ("Beyond 600"). It was built on `7536f29`, one commit before the "no region outlines" fix. I merged it change by change on top of the current code; no file was copied over wholesale except the puzzle data and two tools, after verifying them.

## What changed

### Puzzles (Levels 601–1000)
- `campaign-expansion-v1.json` now holds Levels 101–1000.
- **Levels 101–600 are unchanged:** all 500 match the 600-level release field for field, which the tests check.
- **The new levels** get IDs `expansion-601` … `expansion-1000` and append to the same Mixed order.
- **Unchanged:** the save key (`bouchedoku-campaign-mixed-v2`), the campaign ID (`mixed-v2`), Levels 1–100 and the starter faces.

### Validation
| Check | Result |
|---|---|
| `tools/check-campaign.cjs` | All 1,000 layouts distinct, counting rotations, mirrors and recolors. Each has one connected area per region, exactly one solution, no back-to-back sizes, and SQL that matches the JSON. |
| `tools/audit-boards.cjs` | All 1,000 boards have exactly one solution. No identical maps, and no rotated or mirrored copies. |
| The game's own loader checks | Pass; the game refuses to load data that doesn't line up. |

### Saves (unchanged format, no migration)
- The game already reads the level count from the puzzle data, so nothing about saves needed to change.
  - A **202/600** save becomes **202/1000**, and **599/600** becomes **599/1000**.
  - A **600/600** save becomes **600/1000** with **Level 601 open immediately**. No replay of 600 is needed.
- Unfinished boards, proofs, hints, nicknames and settings keep their keys and contents.
- Cosmetic unlocks are computed from `last` every time, so everything already earned stays earned.
- Progress can't drop: the loader only clamps at the top (now 1000), and the server never lowers a recorded level.

### Level 600 stays a milestone
- **First clear of 600:** opens the **Champion finale**. It has the same messages as before plus a **Continue to Level 601** button.
- **Players already at 600:**
  - They keep Ultimate Champion Bouche, the 👑 badge and the crown.
  - **Watch the Level 600 finale** replays the original celebration at any time.
  - They see a one-time **"THE ADVENTURE CONTINUES!"** announcement (400 new puzzles, the new rewards beyond 600 (16 since the every-25 pack), "Can you reach Level 1,000?") with **Continue to Level 601**.
  - That announcement only reads progress and stores a "shown" flag in the cosmetics key.
- **Replaying 600 later:** an ordinary popup with Next level, so no second finale.

### Level 1,000 finale (Supernova Sovereign)
- **Look:** a cosmic gold trophy, the Supernova Sovereign face with its crown, fireworks, stars and confetti (more and longer than at 600), and a distinctive new sound.
- **Text:** "1,000 LEVELS CONQUERED!", "YOU ARE THE SUPERNOVA SOVEREIGN!", "THE ULTIMATE BOUCHEDOKU LEGEND."
- **Badge:** a permanent ✦ Sovereign badge, alongside the Champion one.
- **Buttons:**
  - View completed board.
  - Browse levels.
  - Equip Supernova Sovereign (tap again to unequip).
  - View cosmetics.
- **Skippable and replayable:** Skip animation is always there, and **Watch the Level 1,000 finale** replays it. The Level 600 finale stays replayable too.
- It never restarts or resets anything. Level 1001 can't be opened (tested).

### Eight new rewards (the ZIP's original artwork)
| Level | Reward |
|---|---|
| 650 | Turbo Racer |
| 700 | Reef Diver |
| 750 | Ember Fox |
| 800 | Moon Keeper |
| 850 | Lotus Sage |
| 900 | Storm Lord |
| 950 | Solar Phoenix |
| 1000 | Supernova Sovereign |

- **Collection:** 23 faces at the time (41 since the every-25 pack, see `docs/every-25-faces.md`). Each new face has a locked silhouette and a "Clear Level N to unlock" line.
- **Unlocking (650–950):** it happens at that tier's milestone celebration, which uses the ZIP's tier colors and lines. The unlock gets a **legendary reveal**: a spinning gradient frame, a burst-in face and a star burst, plus Wear it.
- **Wearing:** every face can be equipped or unequipped, and all are in the random unlocked-face pool.
- **Fit:** all 23 faces stay inside their own square on 5×5 and 12×12 boards (tested). The accessories have their own dark outlines; those belong to the art, not to the board.
- **Unchanged:** every original reward and its unlock level.

### Interface
- **Counts:** 1000 LEVELS, 1000 puzzles, and "/ 1000 cleared".
- **Progress bar:** 20 markers, with a larger crowned marker at 600.
- **Level map:** 20 groups of 50.
- **Header crown:** hidden on phones 400px wide or less, so the header always fits. The badge stays in the progress panel.

### No region outlines (permanent rule, kept)
- The ZIP only hid the old outline paths with CSS. Here they don't exist at all.
- The region-completion pulse now tints the region's own squares instead of drawing an overlay. The old overlay left a one-device-pixel edge at region borders during the pulse.
- The board background is solid white, so any fractional-pixel seam between rows reads white like the grid lines instead of grey. That seam existed before this change on some phone sizes.
- `tests/board-style.test.cjs` reads the real pixels on every line on these boards:
  - Levels 1, 202, 594, 600, 601, 750, 900 and 1000.
  - The first board of every size in both ranges.
  - Desktop and phone, plus hover, placement, transition, after a win, and Reduced/Off effects.
- It passes on this code and fails on the old outline code.

### Database (prepared, not run)
| File | What it is |
|---|---|
| `supabase/expansion-1000.sql` | Generated from the JSON by `tools/build-expansion-sql.cjs`. Transactional and safe to rerun. Details below. |
| `supabase/expansion-600.sql` | Now refuses to run on a database that already has Levels 601+. |
| `supabase/rollback-expansion-1000.sql` | Guarded undo. It only works while nobody has progress or hints past 600, and otherwise refuses and changes nothing. |

What `expansion-1000.sql` does, in order:
1. Stages the new boards and stops, changing nothing, unless the server is on the 600-level campaign and its Levels 101–600 match the file exactly.
2. Widens the board, order and progress caps to 1000.
3. Inserts boards and order entries 601–1000. Existing rows up to 600 are never updated.
4. Verifies counts and order, and rolls everything back if anything is off.

It never touches players, nicknames, progress or hints.

## Production steps (only after you approve)

Run these in the Supabase SQL editor, in this order. **Database first, then the page.**

1. **Snapshot player data.** This is additive and changes nothing existing:
   ```sql
   create table bd_private.bk_players_20261218  as table bd_private.players;
   create table bd_private.bk_progress_20261218 as table bd_private.progress;
   create table bd_private.bk_hints_20261218    as table bd_private.hints;
   select (select count(*) from bd_private.bk_players_20261218) players,
          (select count(*) from bd_private.bk_progress_20261218) progress,
          (select count(*) from bd_private.bk_hints_20261218) hints;
   ```
2. **Apply:** paste all of `supabase/expansion-1000.sql` and click **Run**. It's a single statement (one `do` block), so it's all-or-nothing however the editor runs it. If it says the server's 101–600 differ or the database isn't on 600 levels, stop and send me the message. Nothing will have changed.
3. **Verify.** You should see `1000 | 1000 | 1000`, then three zeros:
   ```sql
   select (select count(*) from bd_private.campaign) boards,
          (select count(*) from bd_private.campaign_order where campaign = 'mixed-v2') order_rows,
          (select max(level) from bd_private.campaign) top;
   select count(*) from (table bd_private.bk_players_20261218  except table bd_private.players) a;
   select count(*) from (table bd_private.bk_progress_20261218 except table bd_private.progress) b;
   select count(*) from (table bd_private.bk_hints_20261218    except table bd_private.hints) c;
   ```
4. **Release the page:** push to `main` only after steps 2–3 succeed.

   If the page goes live first by mistake, nothing is lost: a Level 601+ solve stays saved in the player's browser and uploads once the server accepts it.
5. **Keep the snapshots** for a while, then drop them with `drop table bd_private.bk_players_20261218` and the same for the other two.

## Rollback

**Page only (safe at any time):**
- Revert the UI and cosmetic changes (`assets/bd-*.js`, `assets/bd-fx.css`) while **keeping `campaign-expansion-v1.json` at 1000 levels**.
- Don't put the 600-level JSON back once anyone may have passed 600. The old cap would hide their Levels 601+ on the page. The server would still hold them, but the page would clamp them.

**Database:**
- `supabase/rollback-expansion-1000.sql` works only while nobody has played past 600 and no hints exist on boards above 600. Otherwise it refuses and changes nothing.
- After that point, keep the database at 1000. **Never roll the live cap below recorded progress.**

**Player data:** the step 1 snapshot tables let you check or restore any player's row by hand. Nothing in this change writes to those tables.
