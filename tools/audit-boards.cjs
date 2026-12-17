// Read-only audit of all 600 campaign boards. Changes nothing.
// Reports, separately:
//   1. puzzle uniqueness: boards without exactly one solution (with and without starter faces)
//   2. identical maps: same size and same regions after normalizing region labels
//   3. symmetric variants: same map after a rotation or mirror (and relabeling), not identical
//   4. repeated placements: boards whose solutions put faces on exactly the same squares
//   5. repeated placements under symmetry (rotation/mirror of another board's solution)
// Usage (repo root):
//   node tools/audit-boards.cjs                 full report
//   node tools/audit-boards.cjs 241,250 1,2,3   also compare these level groups (pairs, triples...)
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const eng = require("./engine.cjs");
const read = f => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const cat = read("campaign-v1.json"), order = read("campaign-mixed-v2.json"), exp = read("campaign-expansion-v1.json"), st = read("starter-faces-v1.json");

// Level -> board, exactly as the game builds it.
const boards = [];
order.levels.forEach(e => { const L = cat.levels[e.sourceLevel - 1]; boards.push({ level: e.level, id: "board-" + String(e.sourceLevel).padStart(3, "0"), n: L.size, g: L.regions.flat() }); });
exp.levels.forEach(L => boards.push({ level: L.level, id: L.boardId, n: L.size, g: L.regions.flat() }));
const givens = new Map(st.levels.map(S => [S.level, S.givens]));

// Region labels renumbered by first appearance, row by row.
const normalize = g => { const map = new Map(); return g.map(v => { if (!map.has(v)) map.set(v, map.size); return map.get(v); }); };
// The 8 rotations/mirrors of an n x n grid, as index maps: out[i] = in[T(i)].
const transforms = n => {
  const T = [], at = (r, c) => r * n + c;
  const fns = [(r, c) => [r, c], (r, c) => [c, n - 1 - r], (r, c) => [n - 1 - r, n - 1 - c], (r, c) => [n - 1 - c, r],
               (r, c) => [r, n - 1 - c], (r, c) => [n - 1 - r, c], (r, c) => [c, r], (r, c) => [n - 1 - c, n - 1 - r]];
  const names = ["identity", "rotate 90", "rotate 180", "rotate 270", "mirror left-right", "mirror top-bottom", "mirror diagonal", "mirror anti-diagonal"];
  fns.forEach((f, k) => { const idx = []; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const [rr, cc] = f(r, c); idx.push(at(rr, cc)); } T.push({ name: names[k], idx }); });
  return T;
};
const TF = {};
const tf = n => TF[n] || (TF[n] = transforms(n));
const apply = (g, idx) => idx.map(j => g[j]);

for (const B of boards) {
  B.norm = normalize(B.g).join(",");
  B.sols = eng.solve(B.g, B.n, 2);
  B.sol = B.sols[0] ? B.sols[0].slice().sort((a, b) => a - b) : [];
  B.place = B.sol.join(",");
  const variants = tf(B.n).map(t => ({ name: t.name, key: normalize(apply(B.g, t.idx)).join(",") }));
  B.canon = variants.map(v => v.key).sort()[0];
  const mask = Array(B.n * B.n).fill(0); B.sol.forEach(i => (mask[i] = 1));
  B.placeCanon = tf(B.n).map(t => apply(mask, t.idx).join("")).sort()[0];
}

const lines = [], say = t => lines.push(t);
const lv = B => "Level " + B.level + " (" + B.id + ", " + B.n + "x" + B.n + ")";
const groupBy = (key, filter = () => true) => { const m = new Map(); for (const B of boards) if (filter(B)) { const k = B.n + "|" + key(B); if (!m.has(k)) m.set(k, []); m.get(k).push(B); } return [...m.values()].filter(a => a.length > 1); };

say("# BoucheDoku board audit");
say("");
say("Read-only. " + boards.length + " boards (Levels 1-" + boards.length + "). Region labels are renumbered by first appearance before any comparison.");
say("");
// 1. uniqueness
const notUnique = boards.filter(B => B.sols.length !== 1);
const withGivens = boards.filter(B => givens.has(B.level)).filter(B => { const gv = givens.get(B.level); return eng.solve(B.g, B.n, 2).filter(s => gv.every(i => s.includes(i))).length !== 1; });
say("## 1. Puzzle uniqueness");
say("");
say(notUnique.length ? notUnique.map(B => "- " + lv(B) + ": " + B.sols.length + " solutions found (stopped at 2)").join("\n") : "- All " + boards.length + " boards have exactly one solution.");
say(withGivens.length ? withGivens.map(B => "- " + lv(B) + ": not unique with its starter faces").join("\n") : "- Levels 1-25 with their starter faces: still exactly one solution each.");
const badRules = boards.filter(B => B.sols.length && eng.clashes(B.g, B.n, B.sol).size);
say("- Solver answers that break a rule: " + (badRules.length ? badRules.map(lv).join(", ") : "none") + ".");
say("");
// 2. identical maps
const ident = groupBy(B => B.norm);
say("## 2. Identical maps (same regions after relabeling)");
say("");
say(ident.length ? ident.map(a => "- " + a.map(lv).join(" = ")).join("\n") : "- None.");
say("");
// 3. symmetric variants
const sym = groupBy(B => B.canon).map(a => a.filter((B, i) => !a.slice(0, i).some(C => C.norm === B.norm))).filter(a => a.length > 1);
say("## 3. Symmetric variants (same map after rotating or mirroring, not identical)");
say("");
if (!sym.length) say("- None.");
for (const a of sym) {
  const base = a[0];
  const how = a.slice(1).map(B => { const t = tf(B.n).find(t => normalize(apply(B.g, t.idx)).join(",") === base.norm); return lv(B) + " is " + lv(base) + " after " + (t ? t.name : "?"); });
  say("- " + how.join("; "));
}
say("");
// 4. repeated placements
const rep = groupBy(B => B.place, B => B.sol.length);
say("## 4. Repeated placements (faces on exactly the same squares, different maps)");
say("");
say("Expected on small boards: the counts below show how few legal placements exist at 5x5 and 6x6, so different puzzles must share answers. A shared answer is not a repeated puzzle: the maps (sections 2-3) all differ.");
say("");
const legal = {};
for (const n of [...new Set(boards.map(B => B.n))].sort((a, b) => a - b)) {
  let count = 0; (function go(r, cols, prev) { if (r === n) { count++; return; } for (let c = 0; c < n; c++) if (!(cols & (1 << c)) && Math.abs(prev - c) > 1) go(r + 1, cols | (1 << c), c); })(0, 0, -10);
  legal[n] = count;
}
const bySize = {};
for (const a of rep) { const n = a[0].n; (bySize[n] = bySize[n] || []).push(a); }
for (const n of Object.keys(legal).map(Number)) {
  const total = boards.filter(B => B.n === n).length, groups = bySize[n] || [], shared = groups.reduce((s, a) => s + a.length, 0);
  say("- " + n + "x" + n + ": " + total + " boards, " + legal[n] + " legal placements exist; " + groups.length + " placements used by more than one board (" + shared + " boards involved).");
}
say("");
say("Groups (level numbers):");
say("");
for (const a of rep.sort((x, y) => x[0].n - y[0].n || y.length - x.length)) say("- " + a[0].n + "x" + a[0].n + ": " + a.map(B => B.level).join(", "));
say("");
// 5. placements under symmetry
const repSym = groupBy(B => B.placeCanon, B => B.sol.length).filter(a => !rep.some(r => r.length === a.length && r.every(B => a.includes(B))));
say("## 5. Placement groups that grow when rotations/mirrors count");
say("");
say("Each group lists every board whose answer matches the others after a rotation or mirror; it includes the section 4 boards it absorbs.");
say("");
say(repSym.length ? repSym.map(a => "- " + a[0].n + "x" + a[0].n + ": " + a.map(B => B.level).join(", ")).join("\n") : "- None beyond section 4.");
say("");
// Requested comparisons
const groups = process.argv.slice(2).map(a => a.split(",").map(Number)).filter(a => a.length > 1 && a.every(x => x >= 1 && x <= boards.length));
if (groups.length) {
  say("## Requested comparisons");
  say("");
  for (const grp of groups) {
    const Bs = grp.map(x => boards[x - 1]);
    say("### Levels " + grp.join(", "));
    for (let i = 0; i < Bs.length; i++) for (let j = i + 1; j < Bs.length; j++) {
      const A = Bs[i], Z = Bs[j];
      if (A.n !== Z.n) { say("- " + lv(A) + " vs " + lv(Z) + ": different sizes, not comparable."); continue; }
      const t = tf(A.n).find(t => normalize(apply(Z.g, t.idx)).join(",") === A.norm);
      let same = 0, pairs = 0;
      for (let x = 0; x < A.g.length; x++) for (let y = x + 1; y < A.g.length; y++) { pairs++; if ((A.g[x] === A.g[y]) === (Z.g[x] === Z.g[y])) same++; }
      const map = A.norm === Z.norm ? "IDENTICAL map" : t ? "symmetric variant (" + t.name + ")" : "different map";
      const placeSame = A.place === Z.place ? "same placement" : A.placeCanon === Z.placeCanon ? "same placement after rotation/mirror" : "different placement";
      say("- " + lv(A) + " vs " + lv(Z) + ": " + map + "; " + placeSame + "; region agreement " + (100 * same / pairs).toFixed(1) + "% of square pairs.");
    }
    say("");
  }
}
const outFile = process.env.AUDIT_OUT;
if (outFile) fs.writeFileSync(outFile, lines.join("\n") + "\n");
console.log(lines.join("\n"));
