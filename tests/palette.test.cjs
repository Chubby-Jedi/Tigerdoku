// Region palette: on all 1000 boards, every pair of touching regions stays distinguishable, for
// normal vision and for red-green colour blindness (deuteranopia, Machado 2009). Display only:
// the test reads the same assets/region-palette.js the game uses. Usage: node tests/palette.test.cjs
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const P = require(path.join(ROOT, "assets/region-palette.js"));
const v1 = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-v1.json"))), ex = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-expansion-v1.json")));
const boards = [...v1.levels, ...ex.levels];
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const lin = x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
const rgb = h => h.slice(1).match(/../g).map(x => lin(parseInt(x, 16)));
const oklab = ([r, g, b]) => { const l = Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b), m = Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b), s = Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b); return [.2104542553*l+.793617785*m-.0040720468*s, 1.9779984951*l-2.428592205*m+.4505937099*s, .0259040371*l+.7827717662*m-.808675766*s]; };
const deu = ([r, g, b]) => [.367322*r+.860646*g-.227968*b, .280085*r+.672501*g+.047413*b, -.01182*r+.04294*g+.968881*b].map(v => Math.min(1, Math.max(0, v)));
const d = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
let minN = 9, minD = 9, pairs = 0, worstN = "", worstD = "", sameColourNeighbours = 0, wrongCount = 0;
boards.forEach((B, i) => {
  const pal = P.regionPalette(B), n = B.size;
  if (!pal || pal.length !== n) wrongCount++;
  const seen = new Set();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const X = x + dx, Y = y + dy; if (X >= n || Y >= n) continue;
    const a = B.regions[y][x], b = B.regions[Y][X]; if (a === b) continue;
    const k = Math.min(a, b) + "-" + Math.max(a, b); if (seen.has(k)) continue; seen.add(k); pairs++;
    if (pal[a] === pal[b]) sameColourNeighbours++;
    const dn = d(oklab(rgb(pal[a])), oklab(rgb(pal[b]))), dd = d(oklab(deu(rgb(pal[a]))), oklab(deu(rgb(pal[b]))));
    if (dn < minN) { minN = dn; worstN = `L${i + 1} ${pal[a]}/${pal[b]}`; }
    if (dd < minD) { minD = dd; worstD = `L${i + 1} ${pal[a]}/${pal[b]}`; }
  }
});
ok("1000 boards, one colour per region", boards.length === 1000 && wrongCount === 0);
ok("no two touching regions share a colour", sameColourNeighbours === 0, sameColourNeighbours);
ok(`normal vision: every touching pair at least 0.10 apart (OKLab) over ${pairs} pairs`, minN >= 0.10, minN.toFixed(3) + " " + worstN);
ok("red-green colour blindness: every touching pair at least 0.06 apart", minD >= 0.06, minD.toFixed(3) + " " + worstD);
ok("same board always gets the same colours (stable, so saves and screenshots match)", JSON.stringify(P.regionPalette(JSON.parse(JSON.stringify(boards[41])))) === JSON.stringify(P.regionPalette(boards[41])));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
