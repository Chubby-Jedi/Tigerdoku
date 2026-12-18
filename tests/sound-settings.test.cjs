// Sound settings persistence: Master, Volume, Game sounds and Celebration sounds are saved
// independently and survive closing/reopening Settings, refresh and a browser restart.
// Self-contained (local server, leaderboard stubbed, throwaway saves). Usage: node tests/sound-settings.test.cjs
"use strict";
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MIXED = "bouchedoku-campaign-mixed-v2", META = "bouchedoku-meta-v2", COS = "bouchedoku-cosmetics-v1";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
const serve = () => new Promise(r => { const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); }); srv.listen(0, "127.0.0.1", () => r(srv)); });

(async () => {
  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  const seed = { [MIXED]: JSON.stringify({ version: MIXED, last: 30, level: 31, attempts: {}, proofs: {} }), [META]: JSON.stringify({ name: "T", showTime: true, hints: {} }),
                 [COS]: JSON.stringify({ greeted: true, skin: "shades", random: false, backdrop: "auto", fx: "reduced", patterns: true }) };
  const mkctx = async storage => {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1200, height: 900 } }, storage ? { storageState: storage } : {}));
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    if (!storage) await ctx.addInitScript(s => { if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", "1"); for (const k in s) localStorage.setItem(k, s[k]); }, seed);
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(BASE + "/index.html#play"); await p.waitForSelector(".cell"); await p.waitForTimeout(300);
    return p;
  };
  const box = (p, label) => p.locator("#bd-sett .bd-check", { hasText: label }).locator("input");
  const ui = async p => ({ master: await box(p, "Sound on").isChecked(), game: await box(p, "Game sounds").isChecked(), celeb: await box(p, "Celebration sounds").isChecked(), vol: +(await p.inputValue("#bd-sett input[type=range]")) });
  const stored = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)).sound, COS);
  const openS = async p => { await p.click("#bd-tsett"); await p.waitForTimeout(150); };
  const closeS = async p => { await p.keyboard.press("Escape"); await p.waitForTimeout(100); };

  let p = await mkctx();
  const prog0 = await p.evaluate(k => localStorage.getItem(k), MIXED), meta0 = await p.evaluate(k => localStorage.getItem(k), META);
  await openS(p);
  ok("defaults: master on, both sound boxes checked", JSON.stringify(await ui(p)) === JSON.stringify({ master: true, game: true, celeb: true, vol: 55 }), JSON.stringify(await ui(p)));
  // Change each setting on its own, closing and reopening Settings in between.
  await box(p, "Game sounds").uncheck(); await closeS(p); await openS(p);
  ok("game sounds off alone: celebration still on, master on, volume kept", JSON.stringify(await ui(p)) === JSON.stringify({ master: true, game: false, celeb: true, vol: 55 }), JSON.stringify(await ui(p)));
  await box(p, "Game sounds").check(); await closeS(p); await openS(p);
  ok("both sound boxes checked together after re-enabling", (await ui(p)).game && (await ui(p)).celeb, JSON.stringify(await ui(p)));
  await box(p, "Celebration sounds").uncheck(); await closeS(p); await openS(p);
  ok("celebration off alone: game sounds still on", JSON.stringify(await ui(p)) === JSON.stringify({ master: true, game: true, celeb: false, vol: 55 }), JSON.stringify(await ui(p)));
  await p.fill("#bd-sett input[type=range]", "30"); await p.dispatchEvent("#bd-sett input[type=range]", "change"); await closeS(p); await openS(p);
  ok("volume 30 saved; the checkboxes untouched", JSON.stringify(await ui(p)) === JSON.stringify({ master: true, game: true, celeb: false, vol: 30 }), JSON.stringify(await ui(p)));
  await box(p, "Sound on").uncheck(); await closeS(p); await openS(p);
  ok("master off: volume and both boxes keep their own values", JSON.stringify(await ui(p)) === JSON.stringify({ master: false, game: true, celeb: false, vol: 30 }), JSON.stringify(await ui(p)));
  await box(p, "Celebration sounds").check(); await box(p, "Sound on").check(); await closeS(p); await p.click("#bd-tsound"); await p.click("#bd-tsound"); await openS(p);
  const want = { master: true, game: true, celeb: true, vol: 30 };
  ok("all on again (and the header mute toggled twice): both boxes checked, volume 30", JSON.stringify(await ui(p)) === JSON.stringify(want), JSON.stringify(await ui(p)));
  ok("stored sound object has all four keys", JSON.stringify(await stored(p)) === JSON.stringify({ muted: false, volume: 0.3, sfx: true, music: true }), JSON.stringify(await stored(p)));
  await closeS(p);
  // Refresh.
  await p.reload(); await p.waitForSelector(".cell"); await p.waitForTimeout(300); await openS(p);
  ok("after refresh: same four values", JSON.stringify(await ui(p)) === JSON.stringify(want), JSON.stringify(await ui(p)));
  await box(p, "Game sounds").uncheck(); await closeS(p);
  // Browser restart: a brand-new browser context loaded with this one's saved storage.
  const storage = await p.context().storageState();
  const others = await p.evaluate(k => { const c = JSON.parse(localStorage.getItem(k)); return [c.skin, c.random, c.backdrop, c.fx, c.patterns].join(); }, COS);
  await p.context().close();
  p = await mkctx(storage); await openS(p);
  ok("after a browser restart: master on, game off, celebration on, volume 30", JSON.stringify(await ui(p)) === JSON.stringify({ master: true, game: false, celeb: true, vol: 30 }), JSON.stringify(await ui(p)));
  ok("other cosmetic preferences untouched (face, random, backdrop, effects, patterns)", (await p.evaluate(k => { const c = JSON.parse(localStorage.getItem(k)); return [c.skin, c.random, c.backdrop, c.fx, c.patterns].join(); }, COS)) === others && others === "shades,false,auto,reduced,true", others);
  // (The game itself saves the board in play, so compare what matters: progress, nickname, hints, timer.)
  const prog1 = JSON.parse(await p.evaluate(k => localStorage.getItem(k), MIXED)), meta1 = JSON.parse(await p.evaluate(k => localStorage.getItem(k), META));
  ok("progress and settings unchanged (last 30, level 31, nickname, hints, timer)", prog1.last === JSON.parse(prog0).last && prog1.level === JSON.parse(prog0).level && JSON.stringify(meta1) === JSON.stringify(JSON.parse(meta0)), JSON.stringify([prog1.last, prog1.level, meta1]));
  ok("no page errors", p.errs.length === 0, p.errs.join(" | "));
  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
