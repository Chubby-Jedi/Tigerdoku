// Checks every board in campaign-v1.json: order, shape, region IDs,
// one connected region per ID, exactly one solution, art file present,
// and no duplicate geometry.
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
  const art = path.join(root, L.art);
  if (!fs.existsSync(art)) errs.push(tag + ": missing art " + L.art);
  const key = n + ":" + g.join(",");
  if (seen.has(key)) errs.push(tag + ": duplicate geometry");
  seen.add(key);
  sizes[n] = (sizes[n] || 0) + 1;
});

console.log("Boards per size:", sizes);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("All " + c.levels.length + " boards OK.");
