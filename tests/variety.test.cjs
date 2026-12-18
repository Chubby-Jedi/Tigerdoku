// Variety pass: combo phrases (bd-variety.js), one celebration owner per win, ordinary-win
// effects, final placement never competing with victory, dismissal cleanup, motion modes,
// narrow screens. Disposable fixtures only (local server, leaderboard stubbed).
// Usage (repo root): node tests/variety.test.cjs [shots dir]
"use strict";
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), SHOTS = process.argv[2] || "";
const MIXED = "bouchedoku-campaign-mixed-v2", META = "bouchedoku-meta-v2", COS = "bouchedoku-cosmetics-v1";
const order = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-mixed-v2.json"), "utf8"));
const exp = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-expansion-v1.json"), "utf8"));
const sizeOf = lv => lv <= 100 ? order.levels[lv - 1].size : exp.levels[lv - 101].size;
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
  async function open(last, level, { fx = "full", vp = { width: 1200, height: 900 }, sound } = {}) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 500, hasTouch: vp.width < 500 });
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.addInitScript(([l, v, f, snd]) => { if (sessionStorage.s) return; sessionStorage.s = 1; localStorage.clear();
      localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: l, level: v, attempts: {}, proofs: {} }));
      localStorage.setItem("bouchedoku-meta-v2", JSON.stringify({ name: "V", showTime: true, hints: {} }));
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify(Object.assign({ greeted: true, announced1000: true, viewed: [], fx: f }, snd ? { sound: snd } : {}))); }, [last, level, fx, sound || null]);
    const p = await ctx.newPage(); p.errs = [];
    p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => (m.type() === "error" || m.type() === "warning") && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
    await p.goto(BASE + "/index.html#play"); await p.waitForSelector(".cell"); await p.waitForTimeout(250);
    // Record every combo banner as it appears, with the combo count at that moment.
    await p.evaluate(() => { window.__banners = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList && n.classList.contains("bd-combo")) window.__banners.push({ text: n.textContent, k: BoucheFX.state.combo, done: BoucheFX.state.done, w: n.getBoundingClientRect().width, fw: document.getElementById("frame").clientWidth, top: n.getBoundingClientRect().top, gridTop: document.getElementById("grid").getBoundingClientRect().top }); }))).observe(document.getElementById("frame"), { childList: true }); });
    return p;
  }
  const S = p => p.evaluate(() => ({ level: s.level, last: s.last, lives, done, sol: sol.slice(), givens: [...givens], n, faces: tiles.flatMap((v, i) => v === 1 ? [i] : []) }));
  const place = async (p, i) => { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); };
  const solveAll = async p => { const st = await S(p); for (const i of st.sol.filter(i => !st.givens.includes(i) && !st.faces.includes(i))) await place(p, i); };
  const winInfo = p => p.evaluate(() => { const d = document.getElementById("win"); return { open: d.open, owner: d.dataset.owner, fx: d.dataset.winfx, img: !d.querySelector(":scope > img").hidden, flairs: [...d.querySelectorAll(".bd-flair")].filter(x => !x.hidden).map(x => x.textContent), text: d.innerText }; });   // visible text only

  // ---------- 1. the helper ----------
  let p = await open(10, 11);
  const h = await p.evaluate(() => {
    const order = [...document.scripts].map(s => s.getAttribute("src") || "").filter(s => /assets\/bd-/.test(s)).map(s => s.split("?")[0].replace("assets/", ""));
    return { order, frozen: Object.isFrozen(window.BoucheVariety), count: order.filter(x => x === "bd-variety.js").length };
  });
  ok("bd-variety.js loaded exactly once, before bd-fx.js", h.count === 1 && h.order.indexOf("bd-variety.js") < h.order.indexOf("bd-fx.js"), h.order.join(" "));
  const phr = await p.evaluate(() => { const out = []; for (let c = 0; c < 6; c++) for (let j = 0; j < 54; j++) out.push(window.BoucheVariety.combo([2, 5, 9][j % 3], false)); return out; });
  const strip = t => t.replace(/ ×\d+$/, "");
  const first54 = phr.slice(0, 54).map(strip);
  ok("54 eligible popups: 54 different phrases, the four classics among them", new Set(first54).size === 54 && ["NICE!", "ON FIRE!", "UNSTOPPABLE!", "BOUCHE MODE!"].every(x => first54.includes(x)), new Set(first54).size);
  let immediate = 0, near = 0; const all = phr.map(strip);
  for (let i = 1; i < all.length; i++) { if (all[i] === all[i - 1]) immediate++; for (let j = Math.max(0, i - 8); j < i; j++) if (all[i] === all[j]) near++; }
  ok("6 cycles (324 popups): no immediate repeats, none within 8 draws across cycle boundaries", immediate === 0 && near === 0, immediate + "/" + near);
  for (let c = 1; c < 6; c++) { const cyc = all.slice(c * 54, c * 54 + 54); if (new Set(cyc).size !== 54) ok("cycle " + c + " complete", false); }
  ok("multiplier only from 5 up; nothing for other counts or the final placement", await p.evaluate(() => { const V = window.BoucheVariety; return !/×/.test(V.combo(2)) && / ×5$/.test(V.combo(5)) && / ×9$/.test(V.combo(9)) && [1, 3, 4, 6, 7, 8, 10, 11].every(k => V.combo(k) === "") && V.combo(5, true) === "" && V.combo(2, true) === ""; }));
  await p.evaluate(() => { window.__v = window.BoucheVariety; });
  await p.selectOption("#levelpick", "3"); await p.waitForTimeout(150);
  await p.selectOption("#levelpick", "9"); await p.waitForTimeout(150);
  ok("helper stays alive across boards (same object after two level changes)", await p.evaluate(() => window.BoucheVariety === window.__v && typeof window.__v.combo === "function"));
  await p.context().close();

  // ---------- 2. real banners: 2, 5, 9 only; never on the final placement; one at a time ----------
  // One session, 12 consecutive boards (like a real player), Levels 126-137.
  const big = []; for (let lv = 101; lv <= 1000 && big.length < 3; lv++) if (sizeOf(lv) === 12 && lv % 25) big.push(lv);   // used again in section 8
  {
    p = await open(125, 126);
    await p.evaluate(() => { window.__maxBanners = 0; setInterval(() => { window.__maxBanners = Math.max(window.__maxBanners, document.querySelectorAll(".bd-combo").length); }, 20); });
    let expected = 0;
    for (let lv = 126; lv <= 137; lv++) {
      const st = await S(p); const k = st.sol.filter(i => !st.givens.includes(i)).length;
      expected += [2, 5, 9].filter(x => x < k).length;          // the completing placement never shows one
      await solveAll(p); await p.waitForTimeout(150); await p.click("#winnext"); await p.waitForTimeout(120);
    }
    const b = await p.evaluate(() => ({ list: window.__banners, max: window.__maxBanners }));
    const texts = b.list.map(x => strip(x.text));
    ok(`one session, 12 boards: ${texts.length} banners, exactly at 2, 5 and 9 in a row (expected ${expected})`, texts.length === expected && b.list.every(x => [2, 5, 9].includes(x.k)), b.list.map(x => x.k).join(","));
    ok("no banner on any final placement, never two banners at once", !b.list.some(x => x.done) && b.max <= 1, b.max);
    ok(`no phrase repeated across those ${texts.length} banners`, new Set(texts).size === texts.length, texts.join(", "));
    ok("banners sit on the board's top edge, never wider than the board", b.list.every(x => x.top <= x.gridTop + 2 && x.w <= x.fw + 1));
    await p.context().close();
  }

  // ---------- 3. the final placement doesn't compete with victory ----------
  {
    // A 5x5 board past the starter range: the 5th correct face is both k = 5 and the final placement.
    let lv = 26; while (sizeOf(lv) !== 5 || lv % 25 === 0) lv++;
    p = await open(lv - 1, lv);
    const st = await S(p);
    const todo = st.sol.filter(i => !st.givens.includes(i));
    for (const i of todo.slice(0, -1)) await place(p, i);
    await p.waitForTimeout(1300);
    await place(p, todo.at(-1)); await p.waitForTimeout(60);
    const w = await winInfo(p);
    ok(`Level ${lv}: the completing placement (k=${todo.length}) shows no banner; the win popup opens`, w.open && (await p.evaluate(() => document.querySelectorAll(".bd-combo").length)) === 0 && !(await p.evaluate(() => window.__banners.some(b => b.done))));
    await p.context().close();
  }

  // ---------- 4. eight ordinary full-effect wins: exactly one confetti shower; no immediate repeats ----------
  {
    p = await open(125, 126);                       // 126-141: no level here is a multiple of 25
    const styles = [], owners = [];
    for (let k = 0; k < 16; k++) {
      await solveAll(p); await p.waitForTimeout(120);
      const w = await winInfo(p);
      owners.push(w.owner); styles.push(w.fx);
      if (!w.img) owners.push("no-trophy");
      if (k === 0 && SHOTS) await p.screenshot({ path: path.join(SHOTS, "variety-ordinary.png") });
      await p.click("#winnext"); await p.waitForTimeout(150);
    }
    const first8 = styles.slice(0, 8);
    ok("16 ordinary wins, Levels 126-141, each owned by 'ordinary' with the trophy shown", owners.length === 16 && owners.every(o => o === "ordinary") && (await S(p)).level === 142, owners.join(","));
    ok("8 ordinary full-effect wins: each style once, exactly one 'confetti' shower", first8.filter(x => x === "confetti").length === 1 && new Set(first8).size === 8, first8.join(","));
    let rep = 0; for (let i = 1; i < styles.length; i++) if (styles[i] === styles[i - 1]) rep++;
    ok("16 wins (two cycles): no immediate repeat of a win effect", rep === 0, styles.join(","));
    await p.context().close();
  }

  // ---------- 5. one owner per win ----------
  const cases = [[126, "ordinary"], [125, "unlock"], [50, "milestone"], [650, "milestone"]];
  for (const [lv, want] of cases) {
    p = await open(lv - 1, lv);
    await solveAll(p); await p.waitForTimeout(250);
    const w = await winInfo(p);
    ok(`Level ${lv}: owner '${want}'`, w.owner === want, w.owner);
    if (want === "ordinary") ok(`Level ${lv}: trophy is the focal point; no reward card`, w.img && !(await p.$("#win .bd-unlock")));
    if (want === "unlock") {
      ok(`Level ${lv}: the new face is the focal point (no trophy, no confetti rain, big face, Equip now)`, !w.img && !w.fx && (await p.evaluate(() => { const f = document.querySelector("#win .bd-ul-face"); return f && f.offsetWidth >= 100; })) && await p.isVisible("#win .bd-equip"));
      if (SHOTS) { await p.waitForTimeout(1200); await p.screenshot({ path: path.join(SHOTS, "variety-face-125.png") }); }
    }
    if (want === "milestone") {
      ok(`Level ${lv}: tier trophy leads; the face card is compact with Equip now`, !w.img && await p.isVisible("#win .bd-trophy") && await p.isVisible("#win .bd-unlock.bd-compact .bd-equip"));
      ok(`Level ${lv}: the caption appears once (no line printed twice)`, (() => { const lines = w.text.split(/(?<=[.!?])\s*/).map(x => x.trim()).filter(x => x.length > 12); return new Set(lines).size === lines.length; })(), w.flairs.join(" | "));
      if (SHOTS) { await p.waitForTimeout(1200); await p.screenshot({ path: path.join(SHOTS, `variety-milestone-${lv}.png`) }); }
    }
    ok(`Level ${lv}: no errors`, p.errs.length === 0, p.errs.join(" | "));
    await p.context().close();
  }
  for (const lv of [600, 1000]) {
    p = await open(lv - 1, lv);
    await solveAll(p); await p.waitForTimeout(300);
    ok(`Level ${lv}: the finale owns the win (ordinary popup not opened or decorated)`, await p.evaluate(() => !!(document.getElementById("bd-finale") || {}).open && !document.getElementById("win").open));
    await p.context().close();
  }

  // ---------- 6. mistakes, retry, quick Next and cleanup ----------
  {
    p = await open(130, 131);
    const st = await S(p);
    const good = st.sol.filter(i => !st.givens.includes(i)), bad = [...Array(st.n * st.n).keys()].filter(i => !st.sol.includes(i));
    await place(p, good[0]); await place(p, bad[0]);
    ok("a mistake resets the combo", (await p.evaluate(() => BoucheFX.state.combo)) === 0);
    await place(p, bad[1]); await place(p, bad[2]); await p.waitForTimeout(300);
    await p.click("#loseretry"); await p.waitForTimeout(200);
    ok("Retry: fresh board, combo 0, no banner left", (await S(p)).lives === 3 && (await p.evaluate(() => BoucheFX.state.combo)) === 0 && (await p.evaluate(() => document.querySelectorAll(".bd-combo").length)) === 0);
    await solveAll(p); await p.waitForTimeout(60);
    await p.click("#winnext"); await p.waitForTimeout(80);
    const after = await p.evaluate(() => ({ level: s.level, particles: BoucheFX.particles() }));
    await p.waitForTimeout(1500);
    ok("quick Next: exactly one level forward; particles cleared on dismissal and nothing fires later", after.level === 132 && after.particles === 0 && (await p.evaluate(() => BoucheFX.particles())) === 0, JSON.stringify(after));
    ok("banners and particle layers never take the pointer", await p.evaluate(() => getComputedStyle(document.getElementById("bd-sparks")).pointerEvents === "none"));
    ok("no errors", p.errs.length === 0, p.errs.join(" | "));
    await p.context().close();
  }

  // ---------- 7. motion modes and sound ----------
  for (const fx of ["reduced", "off"]) {
    p = await open(130, 131, { fx });
    await solveAll(p); await p.waitForTimeout(250);
    const w = await winInfo(p);
    const b = await p.evaluate(() => window.__banners.length);
    ok(`effects ${fx}: ordinary win is quiet (no particles), trophy and Next shown; banners ${fx === "off" ? "off" : "on (soft)"}`, w.fx === "quiet" && (await p.evaluate(() => BoucheFX.particles())) === 0 && w.img && await p.isVisible("#winnext") && (fx === "off" ? b === 0 : b >= 1), JSON.stringify({ fx: w.fx, b }));
    await p.context().close();
  }
  for (const snd of [{ muted: false, volume: 0.5, sfx: true, music: true }, { muted: true, volume: 0.5, sfx: true, music: true }]) {
    p = await open(130, 131, { sound: snd });
    await p.locator(".cell").first().click(); await p.waitForTimeout(400);   // first gesture unlocks audio
    await solveAll(p); await p.waitForTimeout(400);
    ok(`sound ${snd.muted ? "muted" : "on"}: combos and win play without errors; sound setting untouched`, p.errs.length === 0 && (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).sound.muted, COS)) === snd.muted, p.errs.join(" | "));
    await p.context().close();
  }

  // ---------- 8. 320px phone: long phrases fit, board stays usable ----------
  {
    const levels = big.slice(0, 3); let shown = 0, wide = 0;
    for (const lv of levels) {
      p = await open(lv - 1, lv, { vp: { width: 320, height: 640 } });
      const st = await S(p);
      const todo = st.sol.filter(i => !st.givens.includes(i));
      for (const i of todo.slice(0, 9)) { await p.locator(".cell").nth(i).tap(); await p.waitForTimeout(60); await p.locator(".cell").nth(i).tap(); await p.waitForTimeout(90); }
      const list = await p.evaluate(() => window.__banners);
      shown += list.length; wide += list.filter(x => x.w > x.fw + 1).length;
      if (SHOTS && lv === levels[0]) await p.screenshot({ path: path.join(SHOTS, "variety-320.png") });
      ok(`320px Level ${lv}: taps during banners still place faces (9 placed), no horizontal overflow`, (await S(p)).faces.length === st.givens.length + 9 && (await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)));
      await p.context().close();
    }
    ok(`320px: ${shown} banners, all within the board width`, shown === 9 && wide === 0, wide);
  }

  // ---------- 9. saves untouched by any of this ----------
  {
    p = await open(130, 131);
    const before = await p.evaluate(() => [localStorage.getItem("bouchedoku-meta-v2"), JSON.parse(localStorage.getItem("bouchedoku-campaign-mixed-v2")).last]);
    await solveAll(p); await p.waitForTimeout(200); await p.keyboard.press("Escape");
    const after = await p.evaluate(() => [localStorage.getItem("bouchedoku-meta-v2"), JSON.parse(localStorage.getItem("bouchedoku-campaign-mixed-v2")).last]);
    ok("a win changes only what it should (progress +1, settings untouched)", after[0] === before[0] && after[1] === 131 && before[1] === 130);
    await p.context().close();
  }

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
