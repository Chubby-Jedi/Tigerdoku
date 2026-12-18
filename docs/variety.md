# Celebration variety (bd-variety.js)

Status: on the development branch for review. **Not deployed.**

**Checkpoint:** commit `b57e1b1`, tagged `pre-variety` locally.

## What changed
- **`assets/bd-variety.js`** (new, supplied):
  - A shuffled bag of 54 combo phrases, the four classics included, and 8 ordinary-win effect styles.
  - It never immediately repeats across cycles.
  - It loads once, before `bd-fx.js`, and lives for the whole session.
  - It reads no saves and touches no page elements.
- **Combos:**
  - The fixed lookup is replaced by `BoucheVariety.combo(k, finalPlacement)`.
  - A phrase appears at 2, 5 and 9 correct placements in a row, with ×5 or ×9 added from 5 up.
  - Nothing appears on the placement that completes a board: no banner, no burst, no chime. The victory owns that moment.
  - One banner at a time.
  - The old repeated big star burst after 4 in a row is gone. The small placement burst stays.
  - The banner sits on the board's top edge and shrinks to fit on narrow phones, so it doesn't cover the squares.
- **One celebration owner per win,** in priority order:
  1. **Finale** at Levels 600 and 1000.
  2. **Milestone** every 50: the tier trophy.
  3. **Cosmetic unlock** every 25: the new face is the focal point, with no trophy and no confetti.
  4. **Ordinary:** the trophy, plus one `BoucheVariety.win` effect centred on the visible trophy.
- **Effects and sound:** only the owner gets effects and a sound.
- **Rewards always stay in the popup.** A milestone that also unlocks a face shows a compact face card with **Equip now**.
- **Quiet wins:** Reduced and Off effects get no particles, but the trophy and Next stay as they are.
- **Caption fix:** on 650–950, the milestone line was identical to the new face's own line and appeared twice. It now appears once. FLAWLESS! can sit alongside it.
- **Cleanup:** closing the popup clears particles and cancels every pending effect timer, including the board faces' cheer bursts.

## Game file
- One extra field on an existing notification: `fx("correct", { i, final: isSolved(tiles) })`.
- It's read-only: it uses the game's own solved-check, the same one that awards the win.
- Nothing else in the game, saves, puzzles, database, leaderboard or board rendering changed. There are still no region outlines.

## Tests
`tests/variety.test.cjs` covers:
- The helper loads once, before `bd-fx.js`, and survives level changes.
- 54 eligible popups give 54 different phrases, the four classics included. Six cycles give no repeats within 8 draws.
- One session of 12 real boards: banners only at 2, 5 and 9, never on a final placement, never two at once, no repeated phrase, and never wider than the board.
- The completing placement shows no banner.
- 16 ordinary wins (Levels 126–141): each owned by "ordinary", the first 8 using each style once with exactly one confetti shower, and no back-to-back repeats.
- Owners:
  - **126:** ordinary.
  - **125:** unlock, with the face as the focal point.
  - **50 and 650:** milestone, each with a compact face card and the caption once.
  - **600 and 1000:** finale.
- A mistake resets the combo, Retry works, and a quick Next goes exactly one level forward with no particles afterwards.
- Reduced and Off effects, sound on and muted, a 320px screen, and saves untouched.
