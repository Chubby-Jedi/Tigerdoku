# Art redesign (Canva + photo cutout)

Status: direction approved from previews on 2026-12-30. On by default on the dev branch. **Not yet on `main`.**

**Switch:** `?redesign=0` turns it off in that browser for comparison; `?redesign=1` turns it back on.

## What's new

| Area | Change | Made with |
|---|---|---|
| Bouche heads | New cutout from the original photo: background removed, a light contrast and skin-tone adjustment, gentle sharpening. It sits in the same 320-unit frame as the old head, aligned by the eyes, so all 41 accessories still fit. 512 px WebP, 26 KB. | Open-source cutout model (BiRefNet portrait) run locally. Canva's background remover needs a paid plan |
| Logo mark | Four glossy tiles; the sparkle is CSS | Canva generate-image, background cut out locally |
| Campaign art | Glossy tilted puzzle board with golden light | Canva generate-image |
| Victory trophy | Polished gold trophy | Canva generate-image, background cut out locally |
| Theme | Deep charcoal and midnight blue panels, gold and teal accents, bigger gold buttons | CSS (`assets/bd-redesign.css`) |
| Leaderboard top three | Round metal medals with ribbon tabs; tinted podium tiles and table rows | CSS |
| Hearts | Smooth glossy heart, plus a dark spent heart | Hand-built SVG (`assets/art/heart*.svg`) |
| Wrong guess | Glossy red disc with a white ×, the same family as the hearts and clearly different from the plum X you place | Inline SVG |
| X marker | Same deep plum, slightly finer stroke | CSS |
| Milestones | A code-drawn gold laurel wreath behind the tier trophy (every 50) and behind the newly unlocked face (every 25). Every-25 wins also get a gold star shower and, in Full effects, two fireworks | `bd-fx.js` (laurelSVG) and CSS |
| Region colors | Same 12 swatches, now assigned so touching regions also stay apart for red-green colour blindness | `assets/region-palette.js` |

## Palette numbers

Across all 1,000 boards (14,012 pairs of touching regions):

| Measure | Before | After |
|---|---|---|
| Closest pair, normal vision (OKLab) | 0.119 | 0.119 |
| Closest pair, red-green colour blindness (deuteranopia) | 0.034 (451 pairs under 0.06) | 0.064 (none under 0.06) |

Region IDs, solutions and saves are unchanged. Only which swatch a region gets on screen changed.

## Canva limits on the current (free) plan

- **Background removal** needs Canva Pro, so the face and art cutouts were done locally.
- **AI credits ran out** after five generated images. The medal and wreath images couldn't be finished, so medals and wreaths are code-drawn.
- **Uploads:** your two photos are in your Canva uploads. Delete them there if you like. The repo holds only the finished cutout, never the photos.

## Unchanged

Puzzle solutions, campaign order, progress, Google sign-in, Supabase, leaderboard records, lives, hints, controls, locked faces and save data. The board keeps its thin white grid lines and no region outlines.

## Tests (all with the redesign on)

- `tests/redesign.test.cjs` (23 checks):
  - on by default, plus the off and on switches;
  - the new face on every tile, and every asset loads;
  - the wrong-guess badge and spent heart;
  - wreaths at Level 25 and Level 50;
  - file-size budget, and no source photos in the repo;
  - no sideways scroll and header tools on screen on iPhone SE, Pixel 7, 360 px, iPad, a laptop and a desktop.
- `tests/palette.test.cjs` (5 checks): the numbers above, as hard limits.
- Existing suites: board-style (faces fit on every board size, no dark lines), cosmetics, variety, sound-settings, backdrops, leaderboard-refresh, polish, and gameplay with `FULL=1`.

## Rollback

Remove the `bd-redesign.css` link and the `bd-redesign` class script from `index.html`, and revert `region-palette.js`. The old face file is still in place.
