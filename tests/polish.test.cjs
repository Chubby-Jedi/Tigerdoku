// Visual polish layer (assets/bd-polish.css): on by default, switchable off, never touches the
// puzzle's colours or adds filters/blur to the board or text, calm in Reduced/Off effects,
// victory effects only on the win popup. Local server, no leaderboard.
// Usage (repo root): node tests/polish.test.cjs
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
  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  async function open(fx, q = "", vp = { width: 1200, height: 900 }) {
    const ctx = await browser.newContext({ viewport: vp });
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.addInitScript(f => { if (localStorage.getItem("seeded")) return; localStorage.setItem("seeded", 1);
      localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: 30, level: 12, attempts: {}, proofs: {} }));
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify({ greeted: true, announced1000: true, viewed: [], seen: [], fx: f, sound: { muted: true, volume: .5, sfx: true, music: true } })); }, fx);
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.goto(BASE + "/index.html" + q + "#play"); await p.waitForSelector(".cell"); await p.waitForTimeout(500);
    return p;
  }
  let p = await open("full");
  ok("polish is on by default", await p.evaluate(() => document.documentElement.classList.contains("bd-polish")));
  const cells = await p.evaluate(() => [...document.querySelectorAll(".cell")].map(c => { const cs = getComputedStyle(c); return { bg: cs.backgroundColor, want: c.style.getPropertyValue("--c"), filter: cs.filter, img: cs.backgroundImage }; }));
  const sameColour = await p.evaluate(() => [...document.querySelectorAll(".cell")].every(c => { const t = document.createElement("i"); t.style.color = getComputedStyle(c).getPropertyValue("--c").trim(); document.body.append(t); const want = getComputedStyle(t).color; t.remove(); return getComputedStyle(c).backgroundColor === want; }));
  ok("every tile keeps its exact region colour", sameColour);
  ok("tile sheen is white-only (no dark overlay)", cells.every(c => [...c.img.matchAll(/rgba?\(0, 0, 0(?:, ([\d.]+))?\)/g)].every(m => m[1] !== undefined && +m[1] === 0)), cells[0].img.slice(0, 90));
  ok("no filter on any tile or on the grid", cells.every(c => c.filter === "none") && await p.evaluate(() => getComputedStyle(document.getElementById("grid")).filter === "none"));
  ok("no blur on headings or text", await p.evaluate(() => [...document.querySelectorAll("h1, h2, p, td, button")].every(e => !/blur/.test(getComputedStyle(e).filter))));
  // win popup gets rays; lose popup doesn't
  const st = await p.evaluate(() => ({ sol: sol.slice(), givens: [...givens], n }));
  for (const i of st.sol.filter(i => !st.givens.includes(i))) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
  await p.waitForTimeout(700);
  const win = await p.evaluate(() => { const d = document.getElementById("win"); return { open: d.open, rays: getComputedStyle(d, "::before").backgroundImage, anim: getComputedStyle(d, "::before").animationName, textBlur: [...d.querySelectorAll("h2, p, button")].some(e => /blur/.test(getComputedStyle(e).filter)) }; });
  ok("win popup: light rays behind the trophy, animated in Full; no text blurred", win.open && /conic/.test(win.rays) && win.anim === "pz-rays" && !win.textBlur, JSON.stringify(win).slice(0, 160));
  await p.click("#winstay"); await p.waitForTimeout(200);
  ok("no page errors (full)", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  p = await open("full", "?polish=0");
  ok("?polish=0 switches it off (and stays off on reload)", !(await p.evaluate(() => document.documentElement.classList.contains("bd-polish"))) && await (async () => { await p.goto(p.url().replace("?polish=0", "")); await p.waitForSelector(".cell"); return !(await p.evaluate(() => document.documentElement.classList.contains("bd-polish"))); })());
  await p.goto(p.url().split("#")[0].split("?")[0] + "?polish=1#play"); await p.waitForSelector(".cell");
  ok("?polish=1 switches it back on", await p.evaluate(() => document.documentElement.classList.contains("bd-polish")));
  await p.context().close();

  for (const fx of ["reduced", "off"]) {
    p = await open(fx);
    const anims = await p.evaluate(() => [...document.querySelectorAll(".hearts svg, .bd-rank-tile")].map(e => getComputedStyle(e).animationName).filter(a => a !== "none" && !/^bd-/.test(a)));
    ok(`${fx} effects: no polish animations running`, anims.length === 0, anims.join());
    const st2 = await p.evaluate(() => ({ sol: sol.slice(), givens: [...givens] }));
    for (const i of st2.sol.filter(i => !st2.givens.includes(i))) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
    await p.waitForTimeout(600);
    const w = await p.evaluate(() => { const d = document.getElementById("win"); return { a: getComputedStyle(d, "::before").animationName, b: getComputedStyle(d, "::after").animationName, img: getComputedStyle(d.querySelector(":scope > img")).animationName, rays: getComputedStyle(d, "::before").display }; });
    ok(`${fx} effects: victory rays/sparkles/trophy blur not animated${fx === "off" ? ", rays hidden" : ""}`, w.a === "none" && w.b === "none" && w.img !== "pz-blurin" && (fx !== "off" || w.rays === "none"), JSON.stringify(w));
    await p.context().close();
  }
  // lose popup: no celebration rays
  p = await open("full");
  const st3 = await p.evaluate(() => ({ sol: sol.slice(), n }));
  for (const i of [...Array(st3.n * st3.n).keys()].filter(i => !st3.sol.includes(i)).slice(0, 3)) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); await p.waitForTimeout(200); }
  await p.waitForTimeout(800);
  ok("lose popup: matte panel, no victory rays", await p.evaluate(() => { const d = document.getElementById("lose"); return d.open && !/conic/.test(getComputedStyle(d, "::before").backgroundImage); }));
  await p.context().close();
  // phone: no sideways scroll
  p = await open("full", "", { width: 360, height: 740 });
  ok("360px phone: no sideways scroll in the game", await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.context().close();

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
