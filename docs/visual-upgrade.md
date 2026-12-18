# BoucheDoku visual and entertainment upgrade

> Update: the campaign is now 1,000 levels. Level 600 keeps its Champion finale (now with Continue to 601), 8 new rewards were added (23 faces in all) and Level 1,000 has its own Supernova finale. See [`docs/expansion-1000.md`](expansion-1000.md).

Status: on the development branch for review. **Not deployed.** The live site (`main`) is unchanged until approved.

Checkpoint before any change: commit `48e83f6` (the live `main` at the time; tagged `pre-visual-upgrade` locally).

## How progress is stored (inspected before editing)

| Key (browser localStorage) | Holds | Touched by this upgrade? |
|---|---|---|
| `bouchedoku-campaign-mixed-v2` | `version`, `last` (last completed level), `level` (current), `attempts` per board ID (tiles, timer, lives, starter faces, ruled-out squares), `proofs` (verified placements for sync) | **Read only** (`last` and `level`, through game events). Never written by the new code. |
| `bouchedoku-meta-v2` | nickname, timer setting, hints used | No |
| `bouchedoku-campaign-v1` | archived original-order save | No |
| `bouchedoku-cosmetics-v1` (**new**) | chosen face, random-face switch, backdrop, effects level, region patterns, sound settings, which unlocks have been shown | The only key the new code writes |

- **Signed-in players:** the server keeps the verified level, and the sign-in, leaderboard and sync code is unchanged.
- **Unlock rules:** a cosmetic is unlocked when the last completed level is at least its unlock level. That is computed from `last` every time and is never stored, so it can't drift from progress.
- **Existing players:** they get everything they've already earned as soon as the page loads. A Level 600 player has everything.

## What changed

### 1. Animated Bouche faces
- **Correct placement:** a pop and bounce, with a gold pulse over that region and a particle burst.
- **Mistake:** every face on the board flinches, a startled Bouche pops up over the rejected square with "?!", "Nope" or "Oof", and the lost heart breaks.
- **Win:** the board's faces cheer in a diagonal wave, and three to five faces dance in the popup.
- **Out of lives:** faces droop.
- **Idle:** every few seconds a random face tilts, bobs or peeks, and sometimes shows a reaction bubble (👀 😎 🤔 ✨ 💪). This only happens in Full effects, and never while a popup is open.
- The face photo is never distorted: only whole-image scale and rotation. There's no fake eye blink, because a blink drawn over a photo looks wrong.

### 2. Themed backgrounds
- Every one of the game's ten themes has its own subtle background layer:

| Theme | Background |
|---|---|
| Peach Pop | Floating bokeh |
| Pool Party | Rising bubbles and light streaks |
| Grape Soda | Fizz |
| Lemon Bar | Sugar sparkles |
| Mint Chip | Mint and chocolate flecks |
| Cherry Ice | Ice flurries |
| Retro Arcade | Neon perspective grid and pixel stars |
| Campfire | Embers and flicker |
| Electric Daydream | Sparks and a violet grid |
| Finale | Gold glitter and a spotlight |

- New unlockable **backdrops**: Sunset (Level 50), Ocean (150), Candy (250), Winter (350), Volcano (450), Deep Space (550).
- The background crossfades when the theme changes and pauses while a popup is open.

### 3. Board effects
- **No region outlines.** An early version drew dark outlines between regions. They were removed on 2026-12-18; see the design rule below.
- **Feedback:**
  - Hover brightening.
  - Deeper board shadow.
  - A ripple where you press.
  - Hand-drawn X marks.
  - A gold pulse over a region when it gets its face.
  - A light sweep when a new level loads.
- **Never in the way:** all overlays ignore the pointer, sit inside the board, and never reveal anything the rules don't already tell you.

### 4. Combos
- Consecutive correct placements show NICE!, ON FIRE!, UNSTOPPABLE! and BOUCHE MODE! (×6 and up), with growing particles and a rising chime. A mistake resets the combo.
- **FLAWLESS!** appears on the win popup when a board is cleared with no mistakes.
- Combos are purely visual: they don't touch scoring, lives, hints, progress or the leaderboard.

### 5. Collection: 15 faces and 7 backdrops
- **Faces:**

| Level | Face |
|---|---|
| — | Original |
| 25 | Sunglasses |
| 50 | Cowboy |
| 75 | Pirate |
| 100 | Golden |
| 150 | Astronaut |
| 200 | Viking |
| 250 | Wizard |
| 300 | Superhero |
| 350 | Neon |
| 400 | Robot |
| 450 | Royal |
| 500 | Diamond |
| 550 | Legendary |
| 600 | Ultimate Champion |

- All faces are built on the original photo, adding accessories (drawn as vector overlays) or color treatments.
- **Collection screen** (palette button in the header):
  - Preview every face and backdrop.
  - Pick a favorite, or go back to the original at any time.
  - See what's locked and the level that unlocks it.
  - Turn on a random unlocked face per level.
- **Unlock reveal:** shown in the win popup only on the first clear of the unlock level, with a "Wear it" button.
- **Returning players:** they get a one-time "Welcome back! Your N cleared levels already unlocked M cosmetics" notice.
- A later jump in progress, such as from a sync, shows a single "Unlocked: …" notice. Nothing repeats.

### 6. Milestone celebrations (every 50)
- Each milestone has its own tier, with a trophy showing the level number, spinning rays, tier confetti, a short fanfare and a funny line:

| Level | Tier |
|---|---|
| 50 | Bronze |
| 100 | Silver |
| 150 | Neon |
| 200 | Gold |
| 250 | Cosmic |
| 300 | Diamond |
| 350 | Fire |
| 400 | Royal |
| 450 | Electric |
| 500 | Legendary |
| 550 | Mythic |

- The Next level button is right there and focused, so every celebration can be skipped instantly.
- **Regular levels:** four trophy entrances, twelve rotating one-liners and four win jingles.
- **Replays:** replaying a milestone gives the ordinary popup, with no second celebration.

### 7. Level 600 finale
- **What plays:**
  - A gold trophy.
  - Fireworks and confetti.
  - The champion face cheering.
  - Animated gold "YOU DID IT!", "600 LEVELS. ONE LEGEND.", "YOU ARE THE ULTIMATE BOUCHEDOKU CHAMPION!"
  - The champion badge.
- **Buttons:** Skip animation, View completed board, Browse levels (opens the Level map) and View cosmetics.
- **When it plays:** automatically only on the first clear of Level 600. Replaying 600 later gives the normal "Campaign complete!" popup.
- **Permanent marks for champions:**
  - A crown on the logo.
  - A "👑 Champion" pill on the progress panel.
  - "Watch the finale" in the sidebar and the lobby. This replays it any time without touching progress.
- Nothing ever restarts or resets the campaign.

### 8. Interface polish
- **Progress panel:** the progress bar animates with a shimmer and has 12 milestone markers that turn gold as you pass them.
- **Level map** (new; the old dropdown is still there):
  - Grouped in 50s.
  - Shows cleared, current and next levels.
  - Locked levels are disabled.
  - ★ marks milestones and 🎁 marks unlock levels.
- **Hearts:** a heart breaks when a life is lost, the hearts refill on Retry, and the last heart beats.
- **Panels and buttons:** glass-style panels, and hover and press feedback on buttons.
- **Logo:** gently flips one tile at a time.
- **Welcome screen:** shimmering gold title, a floating board, twinkling stars, and a collection strip with a waving face.
- **Header:** three icon buttons (Collection, Settings, Sound). On phones under 360px, the logo shows without the wordmark so they fit.

### 9. Sound
- **Sounds:** correct, wrong, X mark, combos, out of lives, win (four variants), unlock, milestone and finale.
- All are **original**, synthesized live in the browser, with no audio files and no licensing.
- **Controls:**
  - Master on/off (also the speaker button in the header).
  - Volume.
  - Game sounds.
  - Celebration sounds.
- Nothing plays until the player first taps or presses a key, which respects browser autoplay rules.
- The game had no audio settings before, so there was nothing to carry over.

### 10. Performance and accessibility
- **Effects setting:** Full, Reduced or Off.
  - It defaults to Reduced on devices set to reduced motion.
  - Reduced removes background motion, cuts particles to about a third and swaps shakes for soft fades.
  - Off removes all of it.
- **Colorblind option:** "Region patterns" draws one of 12 distinct patterns per region.
- **Rendering cost:**
  - Particles use a single canvas that only runs while particles exist, capped at 450.
  - Animations use transform and opacity.
  - There's no frosted-glass blur over moving backgrounds, since that re-renders every frame.
  - Transient elements remove themselves.
- **Input and screen readers:**
  - Keyboard controls and accessibility labels are unchanged.
  - The new panels are dialogs with labelled controls.
  - Locked cards are marked as disabled for screen readers.

## Design rule: no region outlines

The board has no black or dark lines between regions. That covers borders, strokes, inset shadows and pseudo-elements.

- **The only lines:** the thin, uniform white grid lines between squares, 1px each, the same everywhere.
- **Regions:** told apart by their colors alone.
- **The frame:** the rounded outer frame stays.
- **The test:** `tests/board-style.test.cjs` enforces this. It renders every board size from 5×5 to 12×12 plus Level 594, and reads the real pixels on every line between squares. It covers:
  - At rest, on hover, and during face placement and the region pulse.
  - Right after a win, and mid level-transition.
  - Effects at Full, Reduced and Off.
  - Desktop and phone.

  A line darker than the squares it separates fails.

## Files

| File | Change |
|---|---|
| `index.html` | Loads the new files and adds one-line event hooks (`fx(...)`) at the points where the game already acts. `showWin` gets the previous level so it can tell a first clear from a replay; the first clear of 600 opens the finale. `anyPopup` covers every dialog. No rule, save, sign-in, leaderboard or sync code changed. |
| `assets/bd-cosmetics.js` | New. Face and backdrop catalog, unlock rules, cosmetic preferences. |
| `assets/bd-audio.js` | New. Synthesized sounds and settings. |
| `assets/bd-fx.js` | New. Particles, faces, combos, board effects, backgrounds, hearts, win, milestones and the finale. |
| `assets/bd-ui.js` | New. Header tools, Collection, Settings, Level map, progress markers, champion badge, notices. |
| `assets/bd-fx.css` | New. All styling for the above. |
| `tests/cosmetics.test.cjs` | New regression suite (80 checks). |
| `tests/board-style.test.cjs` | Enforces the no-region-outlines rule (57 checks). |
| `tests/gameplay.test.cjs` | Final-level checks updated for the finale, plus new replay checks. |
| `docs/visual-upgrade.md`, `README.md` | This document, and a short pointer to it. |

- **Isolation:** the new layer can't break the game. Every hook is wrapped so an effects error is only logged.
- **Tested optional:** a test blocks all five new files and plays a level to completion.
- **Puzzle data unchanged:** the four puzzle JSON files are byte-identical to the checkpoint, which is checked by hash in the tests.

## Test results (all local; Chromium via Playwright; disposable saves; no real accounts)

| Suite | Result |
|---|---|
| `tests/gameplay.test.cjs` with `FULL=1` (full 1→600 play-through included) | 109 / 109 |
| `tests/cosmetics.test.cjs` | 80 / 80 |
| Earlier browser suites (welcome, game table, lock, slash, hearts, drag, controls, starters, mixed order, win popup, palette, leaderboard medals; signed-in flows against a local Supabase stand-in) | all pass (85, 120, 30, 40, 60, 39, 64, 46, 83, 48, 60, 42, 27, 8) |
| SQL tests (`supabase/tests`) | 56 / 56 and 54 / 54 |
| `tools/check-campaign.cjs` | OK |
| `tools/audit-boards.cjs` | all 600 boards still have exactly one solution |

**Covered by these tests:**
- **New and existing players:**
  - A brand-new player.
  - Existing Level 202, 599 and 600 players: progress, attempts, hints and settings are kept, and save keys are unchanged.
  - Retroactive unlocks (7, 14 and 15 faces).
  - The one-time notice, which doesn't repeat after a refresh.
- **Saves and progress:**
  - Every cosmetic, sound and effects change leaves the campaign save byte-for-byte identical.
  - Choices survive a refresh.
  - Replays never lower progress.
  - Retry works.
- **Rewards:**
  - Unlocks reveal once.
  - A milestone celebrates once.
  - The finale plays once, then can be replayed on demand.
- **Effects:**
  - Combos, and the combo resetting after a mistake.
  - Rapid clicks and drags while effects run.
  - Overlays never take the pointer.
  - The Full, Reduced and Off modes.
  - Patterns.
  - Sound waiting for interaction, and every sound playing without errors.
- **Layout, errors and leaks:**
  - The Level map and its locked levels.
  - Mobile layouts at 390px and 320px with no sideways scrolling.
  - No console errors or warnings.
  - Particles and transient elements clean up.
  - 40 level switches leave the page structure the same size, with heap growth under 3 MB.

**Two test-harness notes:**
- `xp.cjs` now closes its five finished pages before its phone section. With several pages animating at once, this GPU-less test browser stretched a double tap past the game's 320ms window. A single page measured about 50ms per tap with full effects and about 30ms with effects off, at 60fps.
- `win.cjs` waits for the trophy's entrance animation before measuring it.

## Remaining issues and limits

- **Not tried on real devices.** That includes iPhone Safari, Android Chrome and a low-end phone. The particle layer uses a browser feature (popover) to sit above popups; Safari before 17 lacks it, so there the confetti would appear behind the popup instead of over it.
- **Sounds have not been heard by a person.** I can't listen to them. They're verified to play without errors and are kept short and quiet, so a listen-through is worth doing. Sound is **on by default at 55%**, and the speaker button turns it off.
- **The accessories are hand-coded vector art,** not a designer's. They look clean at tile size, but a pro art pass would lift them further.
- **No eye blink.** Faces tilt, bob and react instead.
- **Signed-in play was tested only against a local Supabase stand-in,** not the real service.

## Previewing before deploying

- **Easiest:** watch the recorded preview video and the screenshots sent with this change.
- **To play it yourself on a computer:**
  1. Download the branch as a ZIP from GitHub: `claude/jolly-lovelace-f3ls0g`, then Code, then Download ZIP. Unzip it.
  2. In the unzipped folder only, replace the contents of `leaderboard-config.js` with `window.BOUCHEDOKU_CONFIG = {};`.

     Google sign-in won't accept a local address, so this runs the game in local preview mode with saves in that browser only. Don't commit that change.
  3. Start a local web server in that folder: `python -m http.server 8000`, or `npx serve` if you have Node.
  4. Open `http://localhost:8000`.
  5. To try different progress levels, use the Jump to level picker and the Level map. Clearing a level unlocks the next one.

## Rollback

- **If it's deployed and you want it gone:** revert the upgrade commit on `main` with `git revert <upgrade commit>` and push. Saves are unaffected either way, because the old game simply ignores the `bouchedoku-cosmetics-v1` key.
- **Emergency:** reset `main` to the checkpoint with `git push --force-with-lease origin 48e83f6:main`. That only rewinds code, never player data.
- **For one player:** clearing the `bouchedoku-cosmetics-v1` key resets that player's cosmetics only. Progress is in other keys.
