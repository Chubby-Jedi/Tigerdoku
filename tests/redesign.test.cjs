// Art redesign (assets/bd-redesign.css, assets/art/, bouche-face-v2.webp): on by default and
// switchable off, every art file loads and stays small, the new face is used everywhere, the
// glyph set and milestone wreaths appear, and common phone/tablet/desktop sizes never scroll
// sideways. Local server, no leaderboard. Usage (repo root): node tests/redesign.test.cjs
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

(async () => {
  // asset budget
  const art = ["assets/art/logo.webp", "assets/art/campaign.webp", "assets/art/trophy.webp", "assets/art/heart.svg", "assets/art/heart-spent.svg", "assets/bouche-face-v2.webp"];
  const sizes = art.map(f => [f, fs.statSync(path.join(ROOT, f)).size]);
  ok("every art file under 40 KB (total under 120 KB)", sizes.every(([, s]) => s < 40000) && sizes.reduce((a, [, s]) => a + s, 0) < 120000, sizes.map(([f, s]) => path.basename(f) + " " + (s / 1024).toFixed(1) + "K").join(", "));
  ok("the source photographs are not in the repo (only the finished cutout)", !fs.readdirSync(path.join(ROOT, "assets")).some(f => /\.(jpe?g|png|heic)$/i.test(f)) && !fs.readdirSync(path.join(ROOT, "assets/art")).some(f => /photo|source|original/i.test(f)));

  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  async function open({ last = 30, level = 12, q = "", vp = { width: 1200, height: 900 }, hash = "#play", mobile = false } = {}) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile });
    ctx.bad = []; ctx.on("response", r => { if (r.status() >= 400) ctx.bad.push(r.status() + " " + r.url()); });
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.addInitScript(([l, v]) => { if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", 1);
      localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: l, level: v, attempts: {}, proofs: {} }));
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify({ greeted: true, announced1000: true, viewed: ["original"], seen: [], fx: "full", sound: { muted: true, volume: .5, sfx: true, music: true } })); }, [last, level]);
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(BASE + "/index.html" + q + hash); await p.waitForSelector(".cell", { state: "attached" }); await p.waitForTimeout(600);
    return p;
  }
  let p = await open();
  ok("redesign is on by default", await p.evaluate(() => document.documentElement.classList.contains("bd-redesign")));
  ok("tiles use the new face cutout", await p.evaluate(() => [...document.querySelectorAll(".cell img")].length > 0 && [...document.querySelectorAll(".cell img")].every(i => /bouche-face-v2\.webp/.test(i.src))));
  ok("logo, hearts load (no 404s for any asset)", await p.evaluate(() => /logo\.webp/.test(getComputedStyle(document.querySelector(".brand"), "::before").backgroundImage) && /heart\.svg/.test(getComputedStyle(document.querySelector(".hearts svg")).backgroundImage)) && p.context().bad.length === 0, p.context().bad.join(", "));
  // wrong guess badge is the glossy red disc
  const st = await p.evaluate(() => ({ sol: sol.slice(), n }));
  const w = [...Array(st.n * st.n).keys()].find(i => !st.sol.includes(i));
  await p.locator(".cell").nth(w).focus(); await p.keyboard.press("b"); await p.waitForTimeout(400);
  ok("wrong guess: new badge (red disc, white ×) and a spent heart", await p.evaluate(() => !!document.querySelector(".wrong-badge circle[fill='url(#bdwb)']") && /heart-spent\.svg/.test(getComputedStyle(document.querySelector(".hearts svg.spent")).backgroundImage)));
  ok("no page errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  p = await open({ q: "?redesign=0" });
  ok("?redesign=0 switches it off (old face, old hearts)", !(await p.evaluate(() => document.documentElement.classList.contains("bd-redesign"))) && await p.evaluate(() => [...document.querySelectorAll(".cell img")].every(i => /bouche-face\.webp/.test(i.src))));
  await p.goto(BASE + "/index.html?redesign=1#play"); await p.waitForSelector(".cell");
  ok("?redesign=1 switches it back on", await p.evaluate(() => document.documentElement.classList.contains("bd-redesign")));
  await p.context().close();

  // every-25 reward and every-50 milestone get the wreath
  for (const [last, level, sel, label] of [[24, 25, ".bd-ul-face .bd-wreath", "Level 25 face unlock"], [49, 50, ".bd-tierwrap .bd-wreath", "Level 50 milestone"]]) {
    p = await open({ last, level });
    const s2 = await p.evaluate(() => ({ sol: sol.slice(), givens: [...givens] }));
    for (const i of s2.sol.filter(i => !s2.givens.includes(i))) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
    await p.waitForTimeout(900);
    const r = await p.evaluate(sel => { const w = document.querySelector(sel), d = document.getElementById("win"); if (!w) return null; const a = w.getBoundingClientRect(), b = d.getBoundingClientRect(); return { shown: getComputedStyle(w).display !== "none", inside: a.left >= b.left - 2 && a.right <= b.right + 2, open: d.open }; }, sel);
    ok(`${label}: laurel wreath shown inside the popup`, r && r.open && r.shown && r.inside, JSON.stringify(r));
    await p.context().close();
  }

  // Champion players (600+) keep their crown beside the brand name
  p = await open({ last: 620, level: 40 });
  ok("Level 600+ player: Champion crown still shows next to the brand", await p.evaluate(() => getComputedStyle(document.querySelector(".brand"), "::after").content.includes("👑")));
  await p.context().close();
  // devices: no sideways scroll, CTA visible, header tools on screen
  for (const [name, vp] of [["smallest 320x640", { width: 320, height: 640 }], ["iPhone SE 375x667", { width: 375, height: 667 }], ["Pixel 7 412x915", { width: 412, height: 915 }], ["small 360x740", { width: 360, height: 740 }], ["iPad 768x1024", { width: 768, height: 1024 }], ["laptop 1366x768", { width: 1366, height: 768 }], ["desktop 1920x1080", { width: 1920, height: 1080 }]]) {
    const mobile = vp.width < 800;
    for (const hash of ["", "#play"]) {
      p = await open({ vp, hash, mobile });
      const r = await p.evaluate(() => { const t = document.getElementById("bd-tsound"); const tr = t ? t.getBoundingClientRect() : null; return { wide: document.documentElement.scrollWidth - innerWidth, tool: tr ? tr.right <= innerWidth + .5 : true }; });
      ok(`${name} ${hash ? "game" : "welcome"}: no sideways scroll, header tools fully on screen`, r.wide <= 0 && r.tool, JSON.stringify(r));
      await p.context().close();
    }
  }
  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
