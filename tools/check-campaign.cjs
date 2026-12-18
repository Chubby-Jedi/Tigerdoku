// Checks every board in campaign-v1.json: order, shape, region IDs,
// one connected region per ID, exactly one solution, and no duplicate
// geometry; then the mixed-size order, the 101-1000 expansion (with a
// rotation/mirror/recolor duplicate check across all 1000) and the starter
// faces for Levels 1-25. (The `art` fields name board images that are no longer shipped.)
// Usage (from the repo root): node tools/check-campaign.cjs
"use strict";
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const eng = require("./engine.cjs");
const c = JSON.parse(fs.readFileSync(path.join(root, "campaign-v1.json"), "utf8"));

const errs = [], sizes = {}, seen = new Set();
if (c.version !== "bouchedoku-campaign-v1") errs.push("unexpected version " + c.version);
if (c.levels.length !== 100) errs.push("expected 100 levels, got " + c.levels.length);

c.levels.forEach((L, idx) => {
  const n = L.size, tag = "Level " + L.level;
  if (L.level !== idx + 1) errs.push(tag + ": out of order");
  if (L.regions.length !== n || L.regions.some(r => r.length !== n)) { errs.push(tag + ": not " + n + "x" + n); return; }
  const g = L.regions.flat();
  if (g.some(v => !Number.isInteger(v) || v < 0 || v >= n)) errs.push(tag + ": region ID out of range");
  for (let k = 0; k < n; k++) {
    const first = g.indexOf(k);
    if (first < 0) { errs.push(tag + ": region " + k + " missing"); continue; }
    const reach = new Set([first]);
    for (const x of reach) for (const j of eng.neighbors(x, n)) if (g[j] === k) reach.add(j);
    if (reach.size !== g.filter(v => v === k).length) errs.push(tag + ": region " + k + " is not connected");
  }
  if (!Array.isArray(L.colors) || L.colors.length < n) errs.push(tag + ": not enough colors");
  const sols = eng.solve(g, n, 2);
  if (sols.length !== 1) errs.push(tag + ": " + sols.length + " solutions (need exactly 1)");
  else if (eng.clashes(g, n, sols[0]).size) errs.push(tag + ": solver answer breaks a rule");
  const key = n + ":" + g.join(",");
  if (seen.has(key)) errs.push(tag + ": duplicate geometry");
  seen.add(key);
  sizes[n] = (sizes[n] || 0) + 1;
});

// Mixed-size order (campaign-mixed-v2.json) and its copy in the SQL migration.
const m = JSON.parse(fs.readFileSync(path.join(root, "campaign-mixed-v2.json"), "utf8"));
if (m.version !== "bouchedoku-campaign-mixed-v2" || m.sourceVersion !== c.version) errs.push("mixed: bad version");
const used = new Set();
m.levels.forEach((e, i) => {
  const src = c.levels[e.sourceLevel - 1];
  if (e.level !== i + 1) errs.push("mixed " + (i + 1) + ": out of order");
  if (!src || src.size !== e.size) errs.push("mixed " + e.level + ": size doesn't match board " + e.sourceLevel);
  if (used.has(e.sourceLevel)) errs.push("mixed " + e.level + ": board " + e.sourceLevel + " repeated");
  used.add(e.sourceLevel);
  if (i && m.levels[i - 1].size === e.size) errs.push("mixed " + e.level + ": same size as the level before");
});
if (m.levels.length !== c.levels.length || used.size !== c.levels.length) errs.push("mixed: must use every board once");
if (m.levels.slice(0, 8).map(e => e.size).join() !== "5,12,7,10,12,8,11,7") errs.push("mixed: first eight sizes changed");
const sqlRows = [...fs.readFileSync(path.join(root, "supabase/mixed-campaign.sql"), "utf8")
  .matchAll(/\('mixed-v2', (\d+), (\d+), (\d+)\)/g)].map(r => r.slice(1).join(","));
if (sqlRows.join(";") !== m.levels.map(e => [e.level, e.sourceLevel, e.size].join(",")).join(";"))
  errs.push("mixed: supabase/mixed-campaign.sql order differs from campaign-mixed-v2.json");

// ---------- Expansion: levels 101-1000 (campaign-expansion-v1.json)
const x = JSON.parse(fs.readFileSync(path.join(root, "campaign-expansion-v1.json"), "utf8"));
const xs = {};
if (x.campaign !== m.version || x.start !== 101 || x.end !== 1000 || x.levels.length !== 900) errs.push("expansion: bad header");
const ids = new Set(c.levels.map(L => "board-" + String(L.level).padStart(3, "0")));
x.levels.forEach((L, idx) => {
  const n = L.size, tag = "Expansion " + L.level;
  if (L.level !== 101 + idx) errs.push(tag + ": out of order");
  if (L.boardId !== "expansion-" + L.level || ids.has(L.boardId)) errs.push(tag + ": bad or repeated boardId " + L.boardId);
  ids.add(L.boardId);
  if (!(n >= 5 && n <= 12) || L.regions.length !== n || L.regions.some(r => r.length !== n)) { errs.push(tag + ": not " + n + "x" + n); return; }
  const g = L.regions.flat();
  if (g.some(v => !Number.isInteger(v) || v < 0 || v >= n)) errs.push(tag + ": region ID out of range");
  for (let k = 0; k < n; k++) if (!connected(g, k, n)) errs.push(tag + ": region " + k + " missing or split");
  if (!Array.isArray(L.colors) || L.colors.length < n) errs.push(tag + ": not enough colors");
  const sols = eng.solve(g, n, 2);
  if (sols.length !== 1) errs.push(tag + ": " + sols.length + " solutions (need exactly 1)");
  const prev = idx ? x.levels[idx - 1].size : m.levels[m.levels.length - 1].size;
  if (prev === n) errs.push(tag + ": same size as the level before");
  xs[n] = (xs[n] || 0) + 1;
});

function connected(g, k, n) {
  const first = g.indexOf(k); if (first < 0) return false;
  const seen = new Set([first]);
  for (const v of seen) for (const j of eng.neighbors(v, n)) if (g[j] === k) seen.add(j);
  return seen.size === g.filter(v => v === k).length;
}

// No duplicates among all 1000, counting rotations, mirrors and recoloring.
function canon(g, n) {
  let best = null;
  for (let t = 0; t < 8; t++) {
    const map = new Map(), out = [];
    for (let r = 0; r < n; r++) for (let q = 0; q < n; q++) {
      let a = r, b = q;
      if (t & 4) [a, b] = [b, a];
      if (t & 1) a = n - 1 - a;
      if (t & 2) b = n - 1 - b;
      const v = g[a * n + b];
      if (!map.has(v)) map.set(v, map.size);
      out.push(map.get(v));
    }
    const s = n + ":" + out.join(",");
    if (best === null || s < best) best = s;
  }
  return best;
}
const shapes = new Map();
for (const L of [...c.levels.map(L => ({ id: "board-" + L.level, L })), ...x.levels.map(L => ({ id: L.boardId, L }))]) {
  const k = canon(L.L.regions.flat(), L.L.size);
  if (shapes.has(k)) errs.push(L.id + ": same layout as " + shapes.get(k) + " (up to rotation/mirror/recolor)");
  shapes.set(k, L.id);
}

// The server copy (supabase/expansion-1000.sql) must match.
const xsql = fs.readFileSync(path.join(root, "supabase/expansion-1000.sql"), "utf8");
const boardRows = [...xsql.matchAll(/^  \((\d+), (\d+), '\{([\d,]+)\}'\)/gm)].map(r => r.slice(1).join("|"));
if (boardRows.join(";") !== x.levels.map(L => [L.level, L.size, L.regions.flat().join(",")].join("|")).join(";"))
  errs.push("expansion: supabase/expansion-1000.sql boards differ from campaign-expansion-v1.json");
const orderRows = [...xsql.matchAll(/\('mixed-v2', (\d+), (\d+), (\d+)\)/g)].map(r => r.slice(1).join(","));
if (orderRows.join(";") !== x.levels.map(L => [L.level, L.level, L.size].join(",")).join(";"))
  errs.push("expansion: supabase/expansion-1000.sql order differs");

// ---------- Starter faces for Levels 1-25 (starter-faces-v1.json)
const sf = JSON.parse(fs.readFileSync(path.join(root, "starter-faces-v1.json"), "utf8"));
if (sf.campaign !== m.version || sf.levels.length !== 25) errs.push("starters: bad header");
// Solvable from the givens by "only one square left" steps in a row, column or region.
function singles(g, n, givens) {
  const face = new Set(), open = new Set([...Array(n * n).keys()]);
  const place = i => { face.add(i); const r = i / n | 0, q = i % n;
    for (const j of [...open]) { const jr = j / n | 0, jq = j % n;
      if (jr === r || jq === q || g[j] === g[i] || (Math.abs(jr - r) <= 1 && Math.abs(jq - q) <= 1)) open.delete(j); } };
  givens.forEach(place);
  for (let moved = true; moved && face.size < n;) {
    moved = false;
    const units = [];
    for (let k = 0; k < n; k++) units.push(j => (j / n | 0) === k, j => j % n === k, j => g[j] === k);
    for (const u of units) {
      if ([...face].some(u)) continue;
      const left = [...open].filter(u);
      if (left.length === 1) { place(left[0]); moved = true; }
    }
  }
  return face;
}
sf.levels.forEach((S, idx) => {
  const tag = "Starter " + S.level, e = m.levels[idx];
  const L = e && c.levels[e.sourceLevel - 1];
  if (!L || S.level !== idx + 1 || S.boardId !== "board-" + String(e.sourceLevel).padStart(3, "0") || S.size !== L.size) { errs.push(tag + ": doesn't match Mixed level " + (idx + 1)); return; }
  const g = L.regions.flat(), sol = eng.solve(g, L.size, 1)[0];
  if (!S.givens.length || S.givens.length >= L.size || new Set(S.givens).size !== S.givens.length) errs.push(tag + ": bad number of givens");
  if (S.givens.some(i => !sol.includes(i))) errs.push(tag + ": a starter face isn't in the solution");
  const f = singles(g, L.size, S.givens);
  if (f.size !== L.size || [...f].some(i => !sol.includes(i))) errs.push(tag + ": not solvable by single-square steps (" + f.size + "/" + L.size + ")");
});
if (m.levels[0].size !== 5 || m.levels[1].size !== 12) errs.push("Level 1 must be 5x5 and Level 2 12x12");

console.log("Expansion boards per size:", xs);
console.log("Boards per size:", sizes);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("All " + c.levels.length + " boards OK. Mixed order OK (" + m.levels.length + " levels, SQL matches).");
console.log("Expansion OK: " + x.levels.length + " boards (levels 101-1000), all " + shapes.size + " layouts distinct, SQL matches. Starter faces OK for " + sf.levels.length + " levels.");
