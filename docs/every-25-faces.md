# A new face every 25 levels (Every25 pack)

Status: on the development branch for review. **Not deployed.**

**Checkpoint:** commit `a727622`, tagged `pre-every25` locally.

## What changed
- **`assets/bd-portrait.js` (new, from the pack):**
  - Fitted artwork for the 22 existing rewards, drawn on the original photo's features: eye angle, nose bridge, temples, hairline and crown of the head.
  - 18 new faces, so there's one every 25 levels: 41 in all, including the original.
  - It loads once, right after `bd-cosmetics.js` and before `bd-fx.js` and `bd-ui.js`.
  - It adds a face only if its level is within the campaign's top reward level, so it works with the 600-level campaign and with the 1,000-level expansion. Each face is added once, matched by ID and by level.
- **Unchanged:** every existing reward ID, name and unlock level. The face photo is unchanged.
- **Color treatments:**
  - Golden, Neon, Robot, Diamond, Legendary and Ultimate Champion no longer tint the face photo.
  - Their gold, neon or diamond look comes from the fitted accessories instead.
  - That matches the pack's own preview art, which was the stated source of truth.
- **Cache:** asset versions are bumped (`?v=3`, portrait `?v=25`), so browsers fetch the new art.

## Saves
- No migration and no database change.
- Faces are unlocked by the last completed level, computed every time.
- **Face counts:** 0 → 1, 25 → 2, 100 → 5, 200 → 9, 400 → 17, 600 → 25, 800 → 33, 1000 → 41.
- The equipped face, random mode, backdrop, effects and sound settings are kept.
- **Unlock notice:** faces earned by levels already cleared appear in one combined notice ("N new faces unlocked from levels you've already cleared!"), not one popup each.

## Collection
- **Summary:** "N of 41 faces unlocked", a meter, and the next reward with the number of levels still to go.
- **Preview:** a large preview of the face you tap, with its name, its joke and an **Equip** button.
- **Cards:**
  - An "Equipped" ribbon on the current face.
  - A **NEW** badge on faces earned but not yet viewed. Faces owned before this pack count as already viewed.
  - Locked silhouettes showing their level.
- Random unlocked face each level is still there.

## Unlock celebration
- On the first clear of a reward level, the win popup shows **NEW FACE UNLOCKED!** with:
  - a large preview of the face, its name and its joke
  - sparkles and the unlock sound
  - **Equip now**
- **Next level** stays focused, so it's skippable in one press.
- **Every 50 levels:** the milestone celebration is unchanged.
- **Levels 600 and 1000:** their finales are unchanged.
- **Duplicates:** prevented by the existing "seen" list.

## Sound settings fix
- `bd-cosmetics.js` `set()` used to replace the whole `sound` object with the patch before merging. Saving one switch dropped the others: master, volume, game sounds and celebration sounds.
- **Fixed** with the supplied patch.
- `tests/sound-settings.test.cjs` checks each switch independently across:
  - closing and reopening Settings
  - a page refresh
  - a browser restart (a new browser context loaded with the saved storage)
- It fails on the old code and passes now.

## Not changed
Puzzles, rules, lives, hints, undo, controls, progression, themes, the leaderboard, sign-in, sync, the database, and board rendering. There are still no region outlines.
