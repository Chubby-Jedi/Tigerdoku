// Leaderboard live refresh: when it asks the server for standings, and when it doesn't.
// Stubbed sign-in and RPCs (nothing reaches a real leaderboard), fake page clock.
// Usage (repo root): node tests/leaderboard-refresh.test.cjs
"use strict";
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
const serve = () => new Promise(r => { const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); }); srv.listen(0, "127.0.0.1", () => r(srv)); });
const API = "http://127.0.0.1:9";
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const UID = "00000000-0000-4000-8000-0000000ccccc";
const session = JSON.stringify({ access_token: b64({ alg: "HS256" }) + "." + b64({ sub: UID, role: "authenticated", exp: 4102444800 }) + ".sig", token_type: "bearer",
  expires_in: 86400, expires_at: 4102444800, refresh_token: "r", user: { id: UID, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } });

(async () => {
  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  let boards = 0, name = "Refresher";
  let rows = [{ rank: 1, name: "Somebody", level: 40, me: false }];
  await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: `window.BOUCHEDOKU_CONFIG={supabaseUrl:"${API}",supabaseAnonKey:"k"};` }));
  await ctx.route(API + "/**", async r => {
    const u = r.request().url();
    if (/bd_leaderboard_run/.test(u)) { boards++; return r.fulfill({ contentType: "application/json", body: JSON.stringify(rows) }); }
    if (/bd_me_run/.test(u)) return r.fulfill({ contentType: "application/json", body: JSON.stringify({ campaign: "mixed-v2", name, level: 3, rank: 2, hints: [] }) });
    if (/bd_set_name/.test(u)) { name = JSON.parse(r.request().postData()).p_name; return r.fulfill({ contentType: "application/json", body: JSON.stringify({ name, level: 0 }) }); }
    return r.fulfill({ status: 404, body: "{}" });
  });
  await ctx.addInitScript(s => { if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", 1);
    localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: 3, level: 4, attempts: {}, proofs: {} }));
    localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify({ greeted: true, announced1000: true, viewed: [], seen: ["sunset"] }));
    localStorage.setItem("sb-127-auth-token", s); }, session);
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", e => errs.push(e.message));
  await p.clock.install({ time: new Date("2026-08-01T12:00:00Z") });
  await p.goto(BASE + "/index.html"); await p.waitForSelector(".cell", { state: "attached" }); await p.waitForTimeout(1500);
  const n0 = boards;
  ok("page load fetches the standings", n0 >= 1, n0);
  const hide = h => p.evaluate(h => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => h ? "hidden" : "visible" }); document.dispatchEvent(new Event("visibilitychange")); }, h);
  // visible, idle: about one request a minute
  let b = boards; await p.clock.runFor(5 * 60000); await p.waitForTimeout(300);
  ok("visible for 5 minutes: 5 refreshes (one a minute), no more", boards - b === 5, boards - b);
  // hidden: no polling at all
  await hide(true); b = boards; await p.clock.runFor(10 * 60000); await p.waitForTimeout(300);
  ok("hidden tab for 10 minutes: no requests", boards === b, boards - b);
  rows = [{ rank: 1, name: "Somebody", level: 40, me: false }, { rank: 2, name: "Refresher", level: 3, me: true }];
  await hide(false); await p.waitForTimeout(400);
  ok("coming back to the tab: one refresh, new standings shown", boards === b + 1 && /Refresher/.test(await p.textContent("#wlbody")), boards - b);
  b = boards; await hide(true); await hide(false); await p.waitForTimeout(300);
  ok("flipping tabs again within 20 s: no extra request", boards === b, boards - b);
  // returning to the welcome screen refreshes
  await p.evaluate(() => document.getElementById("cta").click()); await p.waitForTimeout(300);
  b = boards; await p.click("#tolobby"); await p.waitForTimeout(400);
  ok("back to the welcome screen: refresh", boards >= b + 1, boards - b);
  // nickname change refreshes
  await p.evaluate(() => document.getElementById("cta").click()); await p.waitForTimeout(300);
  b = boards; await p.fill("#name", "Renamed Tester"); await p.evaluate(() => { const f = document.getElementById("nameform"); f.requestSubmit ? f.requestSubmit() : f.submit(); }); await p.waitForTimeout(600);
  ok("nickname change: refresh", boards >= b + 1 && name === "Renamed Tester", boards - b + " " + name);
  // many refresh requests at once collapse into at most two
  b = boards; await p.evaluate(() => { for (let k = 0; k < 10; k++) refreshBoard(); }); await p.waitForTimeout(500);
  ok("10 refreshes asked at once: at most 2 requests (one running + one follow-up)", boards - b <= 2 && boards - b >= 1, boards - b);
  ok("no page errors", errs.length === 0, errs.join(" | "));
  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
