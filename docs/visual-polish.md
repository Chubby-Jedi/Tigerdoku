# Advanced visual polish

Status: approved from before/after screenshots on 2026-12-30. On by default on the dev branch. **Not yet on `main`.**

All of it lives in one stylesheet, `assets/bd-polish.css`, scoped under `html.bd-polish`. It's pure CSS: no WebGL, no canvas, no extra downloads. The noise texture is an inline SVG.

**Switch:** `?polish=0` turns the polish off in that browser, for comparison or rollback testing. `?polish=1` turns it back on.

## The 12 techniques, and where each one is

| # | Technique | Where |
|---|---|---|
| 1 | Procedural noise | Fractal-noise grain on panels, the Collection, Settings, the level map, the popups and the podium tiles |
| 2 | Normal maps | Bevel shading on buttons, cards, level tiles and medals; a machined frame around the board |
| 3 | Roughness | Matte panels with grain and no gloss; glossy amber buttons; polished-metal medals with a bright highlight band |
| 4 | Ambient occlusion | Tight contact shading under cards, controls and dialogs; contact shadows under faces on tiles |
| 5 | Environment lighting | One warm light from the top left on every panel, a cool fill from below, and a vignette in the backdrop layer |
| 6 | Soft shadows | Wide, low shadows on panels and the board; the grid itself stays clean |
| 7 | Planar reflections | A faint reflection under the win trophy (Chrome and Safari); a glossy streak on the podium tiles |
| 8 | Subsurface scattering | A red glow bleeding out of the hearts; reward faces glow in the unlock box |
| 9 | Particle effects | Twinkling sparkles around the win trophy, on top of the existing varied celebrations (variety pass) |
| 10 | Volumetric lighting | Slowly turning light rays behind the win trophy, tinted for milestones |
| 11 | Motion blur | A blur-in on the trophy image during the win entrance only. Never on the puzzle or text |
| 12 | Color grading | One ivory, amber and champagne palette for the interface. Puzzle region colors are untouched |

**Top three on the leaderboard:**
- metal medals for 1st to 3rd;
- a crown, gold glow and slow sheen on #1;
- gold, silver and bronze accent bars on those table rows.

**Life counter:** glowing hearts in a recessed pill. Spent hearts go dull.

## What it never touches

- **The board:**
  - Region colors are exact: the test compares every tile.
  - The tile sheen is white only, so no dark line can appear between tiles. The board-style pixel test passes.
  - No filter on the grid or the tiles.
- **Text** is never blurred.
- **Game logic and data:** no puzzle rules, solutions, order, progress, lives, hints, locked faces, drag controls, accounts, leaderboard data or saves. It's styling only.
- **The finale and announcement popups** keep their own themes. The lose popup gets the matte panel without any celebration effects.

## Motion

- **Full effects:** heart glow pulse, #1 sheen, turning rays, sparkles and the trophy blur-in.
- **Reduced effects, or a device set to reduce motion:** all of those are static.
- **Off:** the rays and sparkles are hidden.

## Tests

- `tests/polish.test.cjs` (15 checks): on by default, switching off and on, exact region colors, white-only sheen, no filters or blur, rays only on the win popup, Reduced/Off modes, the lose popup, no sideways scroll at 360 px.
- The full regression suite was run with the polish on: cosmetics, variety, sound-settings, board-style, backdrops, leaderboard-refresh, and gameplay with `FULL=1`.

## Not done / limitations

- The hearts are pixel art. "Glossy" here means glow and saturation, not a drawn highlight pixel.
- The trophy reflection uses `-webkit-box-reflect`, which Firefox doesn't support. Firefox simply skips it.
- Not checked on a real phone yet.

## Rollback

Delete the two lines in `index.html` that load `bd-polish.css` and set the class, or remove `assets/bd-polish.css`. Nothing else depends on it.
