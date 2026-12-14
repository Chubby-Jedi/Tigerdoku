# BoucheDoku

A color-region logic puzzle (this repo used to host TigerDoku, the daily 6×6 Sudoku; that version is in the git history).

Place exactly one face in every row, every column and every color region. Faces can't touch, not even at a corner.

- **100 fixed levels**, 5×5 up to 12×12, played in order. Solving a level unlocks the next one. No daily reset.
- **Place / Mark / Undo / Hint / Clear** on touch or keyboard. Hints outline one tile; they never fill the board.
- **Zoom in** on big boards to pan around on a phone.
- Progress and the in-progress board are saved in your browser.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The game. |
| `campaign-v1.json` | The 100 boards (`bouchedoku-campaign-v1`). Region IDs drive the rules; colors are presentation. Don't regenerate. |
| `boards/level-NNN.svg` | Level art and thumbnails, one per board. |
| `gallery.html` | All 100 layouts on one page. |
| `assets/bouche-face.webp` | The face token. |
| `tools/engine.cjs` | Reference solver and conflict checker. |
| `tools/check-campaign.cjs` | Checks all boards: one connected region per ID, exactly one solution, art present, no duplicates. |

Run the board check with:

```bash
node tools/check-campaign.cjs
```

The page loads `campaign-v1.json` with `fetch`, so open it from a web server (GitHub Pages, or `python3 -m http.server`), not as a local file.

## Leaderboard

Not connected. The side panel is a **local preview** showing only this browser's progress. A shared leaderboard needs player accounts and a server that re-checks each solve; see `SECURITY.md`.
