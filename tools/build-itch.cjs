#!/usr/bin/env node
// Builds dist/BoucheDoku-Itch.zip: the static game exactly as GitHub Pages serves it, for itch.io's
// "HTML" upload (index.html at the zip root, every path relative). There is no compile step: this
// copies an allowlist of game files, checks every referenced file is present and that nothing
// secret is included, then zips. The repo and the GitHub Pages site are not changed.
// Usage (repo root): node tools/build-itch.cjs
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "dist"), STAGE = path.join(OUT, "itch");
const ZIP = path.join(OUT, "BoucheDoku-Itch.zip");
// Everything the game loads, and nothing else (no tests, tools, SQL, docs, git, node_modules).
const FILES = ["index.html", "privacy.html", "auth-callback.html", "leaderboard-config.js",
  "campaign-v1.json", "campaign-mixed-v2.json", "campaign-expansion-v1.json", "starter-faces-v1.json",
  "vendor/supabase-js-2.120.0.js"];
const DIRS = ["assets"];     // all of assets/ (scripts, styles, faces, art, scenes)
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const list = [...FILES, ...DIRS.flatMap(walk)].map(f => f.split(path.sep).join("/")).sort();

fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(STAGE, { recursive: true });
for (const f of list) { fs.mkdirSync(path.dirname(path.join(STAGE, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(STAGE, f)); }

// Every file referenced from HTML, CSS and JS must be in the package.
const text = list.filter(f => /\.(html|css|js)$/.test(f) && !f.startsWith("vendor/"));
const missing = new Set();
for (const f of text) {
  const s = fs.readFileSync(path.join(STAGE, f), "utf8"), base = path.posix.dirname(f);
  const refs = [...s.matchAll(/(?:src|href)="([^"#?]+)/g), ...s.matchAll(/url\(\s*"?([^")?#]+)/g), ...s.matchAll(/"((?:assets|vendor)\/[^"?#]+\.(?:js|css|webp|svg|png|json))/g), ...s.matchAll(/"([a-z0-9-]+\.json)"/g)].map(m => m[1]);
  for (const r of refs) {
    if (/^(https?:|data:|mailto:|#|\.\/?$)/.test(r) || r.includes("${")) continue;
    const rel = f.endsWith(".css") ? path.posix.normalize(path.posix.join(base, r)) : r.replace(/^\.\//, "");
    if (!fs.existsSync(path.join(STAGE, rel))) missing.add(f + " -> " + r);
  }
}
if (missing.size) { console.error("Missing files:\n  " + [...missing].join("\n  ")); process.exit(1); }
// No absolute paths that would break inside itch.io's iframe.
for (const f of text) { const s = fs.readFileSync(path.join(STAGE, f), "utf8"); if (/(?:src|href)="\/(?!\/)/.test(s) || /url\(\s*"?\/(?!\/)/.test(s)) { console.error("Absolute path in " + f); process.exit(1); } }
// No secrets: service-role / secret keys, private env files, keys other than the public one.
const bad = [];
for (const f of list) {
  if (/(^|\/)\.(env|git|npmrc)|\.pem$|\.key$/i.test(f)) bad.push(f);
  const s = fs.readFileSync(path.join(STAGE, f), "latin1");
  if (/sb_secret_[A-Za-z0-9_-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|SERVICE_ROLE_KEY\s*[=:]/.test(s)) bad.push(f + " (secret key)");
  // Any JWT in the files must not be a service-role (admin) key.
  for (const m of s.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{10,}/g)) {
    try { if (/service_role/.test(Buffer.from(m[1], "base64url").toString())) bad.push(f + " (service-role JWT)"); } catch {}
  }
}
if (bad.length) { console.error("Refusing to package: " + bad.join(", ")); process.exit(1); }

execFileSync("zip", ["-q", "-X", "-9", "-r", ZIP, "."], { cwd: STAGE });
const size = fs.statSync(ZIP).size;
console.log(`${list.length} files, ${(size / 1024).toFixed(0)} KB -> ${path.relative(ROOT, ZIP)}`);
