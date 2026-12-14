// Checks every board in campaign-v1.json: order, shape, region IDs,
// one connected region per ID, exactly one solution, and no duplicate
// geometry; then the mixed-size order. (The `art` fields name board images that are no longer shipped.)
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

console.log("Boards per size:", sizes);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
console.log("All " + c.levels.length + " boards OK. Mixed order OK (" + m.levels.length + " levels, SQL matches).");
