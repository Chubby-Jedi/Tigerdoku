# Gameplay QA review (December 2026)

Scope: gameplay only. Leaderboard and sync behavior were left alone. Saves, level IDs, unlocks and every board are unchanged.

The QA report's own list of board pairs and triples was not available for this review, so the board audit compares all 600 boards with each other instead. Run `node tools/audit-boards.cjs 12,40 7,9,11` to check any specific groups.

## How it was tested

- `tests/gameplay.test.cjs` (new) serves the repo locally and stubs the leaderboard to "not connected", so there are no accounts and no network. Each case seeds a fresh browser context with a throwaway save.
  - Run it with `node tests/gameplay.test.cjs`.
  - Add `FULL=1` to also play Levels 1–600 in order.
- Browser: Chromium (Playwright). Phone cases use iPhone 13 emulation (390×844, touch).
- Results:
  - **With this change:** 104 of 104 pass, including the full play-through.
  - **Against the code live on `main` before the fix:** 6 fail (listed below).
  - All earlier suites still pass.

## Confirmed defects (reproduced, then fixed)

The QA report confirmed no gameplay defect, and none of the reported symptoms reproduced. Testing turned up one new class of defect: **input from one action carried across a popup opening or closing**. There are three ways it happens.

### D1. A double-click on "Next level" or "Retry level" also clicks the new board

- **Failing tests (old code):**
  - `dblclick: new board untouched`: Level 6 opened with an X on square 46.
  - `Retry double-clicked: fresh board, 3 lives, nothing marked`: an X on square 19.
- **Manual reproduction:**
  1. Jump to any level you can finish, for example Level 5, and place every face.
  2. When "Level complete!" appears, double-click **Next level**.
  3. You get Level 6, but with an X on the square under the mouse pointer.
  4. Same with **Retry level** on the out-of-lives popup: the fresh board has an X under the pointer.

### D2. Pressing Enter twice on "Next level" marks the new board

- **Failing test (old code):** `enter-twice: new board untouched`: an X on Row 1, column 1 of Level 6.
- **Manual reproduction:**
  1. Finish any level. The popup opens with **Next level** focused.
  2. Press Enter twice quickly.
  3. Level 6 opens with an X on its first square, because focus moved there after the first Enter.

### D3. Phone: the tap that finishes a board also presses a popup button

After a tap, the browser sends a "click" at the same spot. When that tap opens a popup, the click lands on whatever popup button is now under the finger.

- **Failing tests (old code):**
  - `phone ghost click ... trophy popup stays open`: the popup closed by itself, because "Stay here" was pressed.
  - `phone ghost click ... out-of-lives popup stays open, board not reset`: **"Retry level" was pressed by itself**. The board went back to three lives and the record of wrong guesses was wiped without the player choosing that.
- **Manual reproduction:** on a 390×844 phone screen. Other screen sizes move the buttons, but the same thing happens wherever the last tap falls on a popup button.
  - **Out of lives:**
    1. Open Level 2 (12×12).
    2. Double-tap two wrong squares anywhere.
    3. Double-tap a wrong square in row 9, columns 2–6 (under where **Retry level** appears).
    4. The popup flashes or never shows, and the board resets to three hearts.
  - **Level complete:**
    1. On Level 2, place every face except row 12, column 2.
    2. Double-tap row 12, column 2 (under where **Stay here** appears).
    3. The trophy popup closes immediately.
  - This may also explain the earlier report of the popup "not showing on the phone". That one went away after a reload, which also fits caching, so it can't be pinned on either cause from here.

### Fix (`index.html`, minimal)

- **Phone:** after a touch on the board, the next click within 0.8 s at the same spot (±12 px) is ignored if it lands outside the board. Any new touch cancels this, so real taps on popup buttons work.
- **Desktop:** for 0.5 s after **Next level** or **Retry level** in a popup, board clicks that continue the old gesture are ignored. That means a double-click's second click (detail ≥ 2) or a keyboard-activated click (Enter). A fresh single click on the new board ends the quiet period and counts normally.
- **Passing tests:** all six above, plus the following, which prove the guard doesn't eat real input:
  - `a fresh click on the new board right after Next still marks`
  - the 599→600 case, which double-clicks a face immediately after Next

## Checked and not a defect

| Check | Result |
|---|---|
| One click marks X; another click, X key or Backspace clears it | OK |
| One double-click (mouse) or double-tap (phone) places exactly one face, with no stray X | OK |
| Correct face: no life lost, locks in, isn't added to Undo | OK (by design) |
| Wrong face: exactly one life, square not filled, marked as ruled out; repeating it is free | OK |
| Third miss: 0 lives, out-of-lives popup, Retry focused, progress untouched | OK |
| Retry: same level, 3 lives, only starter faces, no X, no ruled-out squares, empty Undo, focus on the board | OK |
| A single Next (click, Space, Enter, held Enter, the under-board button) advances exactly one level | OK (double-click and double Enter fixed above) |
| Transitions 202→203, 203→204, 241→242, 249→250, 310→311, 382→383 | OK. Correct board ID and size; popup text; Next focused; keys pressed while the popup is open change nothing; one step forward; fresh board; heading, picker and focus updated; save updated; no errors |
| 599→600 and the final dialog | OK. "Campaign complete!" with the all-600 message, no Next button, Stay is the only primary and is focused, "601" appears nowhere, Enter just closes, the picker tops out at 600, and calling `nextLevel()` directly does nothing |
| Replaying an earlier level | OK. Progress never lowered; "complete again"; Replay board starts fresh |
| Saved progress across reload | OK. `last`, `level`, other boards' saved lives (keyed by board ID) and save keys all unchanged |
| Out-of-range save (9999) | Clamped to 600/600 |
| Full campaign 1→600 in order | OK. Every level's board ID and size match the data, each Next advances exactly one level, no page errors |

**Stale accessibility read:** the status text, popup text and level heading all update on every transition tested. A screen reader announcing an older message is not evidence of a game bug on its own. It was not tested with a real screen reader (see below).

**Level 203 Chrome navigation:** not reproduced. Level 203 loads, plays and advances normally, both directly and in the full play-through. The report gave no steps for the navigation itself, so nothing about it is attributed to the game.

## Board audit (summary; full output in `docs/qa/board-audit.md`)

- **Uniqueness:**
  - All 600 boards have exactly one solution.
  - Levels 1–25 are still unique with their starter faces.
  - No solver answer breaks a rule.
- **Identical maps** (after renumbering region labels): none.
- **Rotated or mirrored copies of another map:** none.
- **Repeated placements:** these are boards whose answers put faces on the same squares while their maps differ.

| Size | Boards | Placements used by more than one board | Boards involved | Legal placements possible |
|---|---|---|---|---|
| 5×5 | 28 | 10 | 26 | 14 |
| 6×6 | 67 | 18 | 39 | 90 |
| 7×7 | 80 | 3 | 6 | 646 |
| 8×8 | 96 | 1 (Levels 30 and 275) | 2 | 5,242 |
| 9×9 and up | — | 0 | 0 | — |

  At 5×5 and 6×6 there aren't enough legal placements to avoid sharing. These are different puzzles with the same answer, not repeated puzzles. Counting rotations and mirrors makes the groups larger; they're listed in the audit.

No board was changed. Any rebalancing (for example, moving shared-answer 5×5 boards further apart) is a separate decision.

## Still unverified

- Real devices: iPhone Safari/WebKit and a physical Android phone. The phone fix was tested in Chromium touch emulation only.
- A real screen reader (VoiceOver, NVDA, TalkBack).
- The QA report's specific pairs and triples, since the list wasn't provided. The tool will check them once it is.
- The Level 203 Chrome navigation itself, since no steps were given.
- Signed-in play. The leaderboard and sync were excluded on purpose; existing suites still pass.

## Proposed visual improvements (separate change, not in this one)

1. **Accessible region borders.** Draw a thicker, darker line wherever two regions meet, in addition to color. This helps color-blind players and dim screens, and doesn't change the rules or saves.
2. **Finale.** Give Level 600's "Campaign complete!" its own art or trophy variant, show the total time if available, and offer "Replay any level" (the picker) as the secondary action. There's still no Level 601.
3. Make the "Retry level" and "Not now" buttons on the out-of-lives popup taller on phones, for a more forgiving tap target.
4. Briefly highlight the new board's first square after Next, so keyboard players can see where focus landed.
