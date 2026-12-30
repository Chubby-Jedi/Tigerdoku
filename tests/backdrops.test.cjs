// Illustrated backdrops + Northern Lights streak: the unlock schedule, the Collection, random
// backdrop mode, the small win note, per-scene ambient effects and motion modes, the 3-day login
// streak (calendar days, refreshes, tabs, hidden tabs, missed days, DST and year changes,
// accounts, sign-out) and the one-time Aurora celebration.
// Disposable fixtures only: local server, a STUBBED sign-in (fake session in this test browser,
// RPCs answered by the test itself), fake clocks. Nothing reaches a real leaderboard or account.
// Usage (repo root): node tests/backdrops.test.cjs [shots dir]
"use strict";
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), SHOTS = process.argv[2] || "";
const COS = "bouchedoku-cosmetics-v1";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
const serve = () => new Promise(r => { const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); }); srv.listen(0, "127.0.0.1", () => r(srv)); });

const SCHEDULE = [["auto", 0], ["sunset", 3], ["fireflies", 8], ["ocean", 13], ["metro", 18], ["candy", 23], ["mesa", 28], ["winter", 33], ["sakura", 38],
  ["volcano", 43], ["prismcave", 48], ["space", 53], ["lanterns", 58], ["aurora", 68], ["jellies", 78], ["balloons", 88], ["clocktower", 98]];
const NEW_SCENES = ["prismcave", "balloons", "metro", "clocktower", "mesa", "aurora", "borealis", "jellies", "lanterns", "sakura", "fireflies"];
const API = "http://127.0.0.1:9";                     // never contacted: every request is answered by ctx.route
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const session = sub => JSON.stringify({ access_token: b64({ alg: "HS256" }) + "." + b64({ sub, role: "authenticated", exp: 4102444800 }) + ".sig", token_type: "bearer",
  expires_in: 86400, expires_at: 4102444800, refresh_token: "r-" + sub, user: { id: sub, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } });
const UA = "00000000-0000-4000-8000-0000000aaaaa", UB = "00000000-0000-4000-8000-0000000bbbbb";

(async () => {
  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  // One browser profile. signedIn: a stubbed session for that account. time: a fake local clock.
  async function profile({ last = 1000, level = 1, fx = "full", vp = { width: 1200, height: 900 }, user = null, time = null, tz = "America/New_York", cos = {} } = {}) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: vp.width < 500, hasTouch: vp.width < 500, timezoneId: tz });
    ctx.badSvg = [];
    ctx.on("response", r => { if (/scenes\/.*\.svg/.test(r.url()) && r.status() !== 200) ctx.badSvg.push(r.url()); });
    const online = !!user;
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript",
      body: online ? `window.BOUCHEDOKU_CONFIG={supabaseUrl:${JSON.stringify(API)},supabaseAnonKey:"test-anon-key"};` : "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.route(API + "/**", r => {
      const u = r.request().url();
      if (/rpc\/bd_me_run/.test(u)) return r.fulfill({ contentType: "application/json", body: JSON.stringify({ campaign: "mixed-v2", name: "Streak Tester", level: last, rank: 1, hints: [] }) });
      if (/rpc\/bd_leaderboard_run/.test(u)) return r.fulfill({ contentType: "application/json", body: "[]" });
      if (/auth\/v1\/logout/.test(u)) return r.fulfill({ status: 204, body: "" });
      return r.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    });
    await ctx.addInitScript(([l, v, f, sess, c]) => { if (localStorage.getItem("bd-test-seeded")) return; localStorage.setItem("bd-test-seeded", "1");
      localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: l, level: v, attempts: {}, proofs: {} }));
      localStorage.setItem("bouchedoku-meta-v2", JSON.stringify({ name: "T", showTime: true, hints: {} }));
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify(Object.assign({ greeted: true, announced1000: true, viewed: [], seen: [], fx: f }, c)));
      if (sess) localStorage.setItem("sb-127-auth-token", sess); }, [last, level, fx, user ? session(user) : null, cos]);
    ctx.time = async t => { for (const p of ctx.pages()) await p.clock.setFixedTime(new Date(t)); ctx.now = t; };
    ctx.page = async (hash = "") => {
      const p = await ctx.newPage(); p.errs = [];
      p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => (m.type() === "error" || m.type() === "warning") && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
      if (ctx.now || time) await p.clock.setFixedTime(new Date(ctx.now || time));
      await p.goto(BASE + "/index.html" + hash); await p.waitForSelector(".cell", { state: "attached" }); await p.waitForTimeout(online ? 900 : 300);
      return p;
    };
    if (time) ctx.now = time;
    return ctx;
  }
  const streak = p => p.evaluate(() => window.BoucheAurora.state());
  const tracker = p => p.evaluate(() => { const t = document.querySelector(".bd-streakhost .bd-streak"); return t ? { text: t.innerText.replace(/\s+/g, " ").trim(), on: t.querySelectorAll(".bd-streak-days li.on").length, done: t.classList.contains("done"), visible: !!t.offsetParent } : null; });
  const celeOpen = p => p.evaluate(() => !!(document.querySelector(".bd-aurora-cele") || {}).open);
  const scene = p => p.evaluate(() => document.getElementById("bd-ambient").dataset.t);
  const pref = (p, k) => p.evaluate(([key, k]) => JSON.parse(localStorage.getItem(key))[k], [COS, k]);

  // ---------- 1. schedule ----------
  let ctx = await profile({ last: 0 }), p = await ctx.page();
  const sched = await p.evaluate(() => BoucheCosmetics.BACKDROPS.map(b => [b.id, b.level, !!b.exclusive, b.name]));
  ok("18 choices: Match the level + 16 illustrated scenes + Aurora Borealis", sched.length === 18, sched.length);
  ok("regular unlock levels exactly as specified (0,3,8,...,98)", JSON.stringify(sched.filter(x => !x[2]).map(x => [x[0], x[1]])) === JSON.stringify(SCHEDULE), JSON.stringify(sched.map(x => x[1])));
  ok("names: Polar Lights (68) and Aurora Borealis (exclusive) are separate", sched.find(x => x[0] === "aurora")[3] === "Polar Lights" && sched.find(x => x[0] === "borealis")[3] === "Aurora Borealis" && sched.find(x => x[0] === "borealis")[2]);
  const earnedAt = await p.evaluate(() => [0, 2, 3, 97, 98, 1000].map(l => [l, BoucheCosmetics.earned(BoucheCosmetics.BACKDROPS, l).filter(b => b.id !== "auto").length, BoucheCosmetics.isEarned(BoucheCosmetics.BACKDROPS.find(b => b.id === "borealis"), l)]));
  ok("earned scenes by level: 0→0, 2→0, 3→1, 97→15, 98→16, 1000→16", JSON.stringify(earnedAt.map(x => x[1])) === "[0,0,1,15,16,16]", JSON.stringify(earnedAt));
  ok("Aurora Borealis is never earned by level (not even 1000) without the streak", earnedAt.every(x => !x[2]));
  ok("bd-aurora.js loads once, after cosmetics and before bd-fx/bd-ui", await p.evaluate(() => { const o = [...document.scripts].map(s => (s.getAttribute("src") || "").split("?")[0]); const i = n => o.indexOf("assets/" + n); return o.filter(x => x === "assets/bd-aurora.js").length === 1 && i("bd-cosmetics.js") < i("bd-aurora.js") && i("bd-aurora.js") < i("bd-fx.js") && i("bd-fx.js") < i("bd-ui.js"); }));
  await ctx.close();

  // ---------- 2. level 98+ players get all 16 regular scenes; Collection layout ----------
  for (const vp of [{ width: 1200, height: 900 }, { width: 390, height: 844 }, { width: 360, height: 740 }]) {
    ctx = await profile({ last: 98, level: 99, vp }); p = await ctx.page();
    await p.click("#bd-tcoll"); await p.waitForTimeout(250);
    const cards = await p.evaluate(() => [...document.querySelectorAll("#bd-coll .bd-bgs .bd-card")].map(c => ({ id: c.dataset.id, locked: c.classList.contains("locked"), excl: !!c.querySelector(".bd-excl"), small: c.querySelector("small").textContent })));
    const tag = vp.width + "px";
    ok(`${tag}: Collection lists 18 backdrops in unlock order, Aurora last`, cards.map(c => c.id).join() === [...SCHEDULE.map(x => x[0]), "borealis"].join(), cards.map(c => c.id).join());
    ok(`${tag}: Level 98 player has all 16 regular scenes + Match the level unlocked`, cards.filter(c => !c.locked).length === 17 && cards.find(c => c.id === "borealis").locked);
    ok(`${tag}: Aurora card says EXCLUSIVE with the streak lock text`, cards.find(c => c.id === "borealis").excl && /Sign in 3 days in a row/.test(cards.find(c => c.id === "borealis").small));
    const lay = await p.evaluate(() => {
      const g = document.querySelector("#bd-coll .bd-bgs"), gr = g.getBoundingClientRect(), cs = [...g.querySelectorAll(".bd-card")].map(c => c.getBoundingClientRect());
      let overlap = 0; for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) { const a = cs[i], b = cs[j]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlap++; }
      const outside = cs.filter(c => c.left < gr.left - 1 || c.right > gr.right + 1).length;
      const clipped = [...g.querySelectorAll(".bd-card strong, .bd-card small, .bd-bgdetail h3, .bd-bgdetail .bd-detblurb")].filter(e => e.scrollWidth > e.clientWidth + 1).length;
      const panel = document.querySelector("#bd-coll"); const sw = panel.scrollWidth - panel.clientWidth;
      // the faces preview must not cover the backdrop preview when it scrolls into view
      const bd = document.querySelector(".bd-bgdetail"); bd.scrollIntoView({ block: "start" });
      const fd = document.querySelector(".bd-facesec .bd-detail").getBoundingClientRect(), bdr = bd.getBoundingClientRect();
      const covered = fd.bottom > bdr.top + 1 && fd.top < bdr.bottom - 1;
      // scrolled further down, the stuck backdrop preview sits fully below the panel header
      panel.scrollTop += 300;
      const hd = document.querySelector("#bd-coll .bd-phead").getBoundingClientRect(), b2 = bd.getBoundingClientRect();
      const underHeader = b2.top < hd.bottom - 1;
      return { overlap, outside, clipped, sw, covered, underHeader };
    });
    ok(`${tag}: backdrop cards don't overlap, clip text, or overflow the panel`, lay.overlap === 0 && lay.outside === 0 && lay.clipped === 0 && lay.sw <= 0, JSON.stringify(lay));
    ok(`${tag}: the faces preview never sits on top of the backdrop preview`, !lay.covered);
    ok(`${tag}: the stuck backdrop preview stays below the Collection header`, !lay.underHeader);
    // Nothing in the grids may paint over a pinned preview while it scrolls underneath (faces' hats
    // carry their own z-index; a real bug Mike found on 2026-12-30).
    const bleed = await p.evaluate(() => {
      const d = document.getElementById("bd-coll"); let bad = 0, n = 0;
      for (const sel of [".bd-facesec .bd-detail", ".bd-bgsec .bd-detail"]) {
        const det = d.querySelector(sel);
        for (const off of [200, 450, 700]) {
          d.scrollTop = det.parentElement.offsetTop + off;
          const r = det.getBoundingClientRect(), hd = d.querySelector(".bd-phead").getBoundingClientRect();
          for (let x = r.left + 4; x < r.right - 4; x += 14) for (let y = Math.max(r.top, hd.bottom) + 4; y < r.bottom - 4; y += 14) {
            const e = document.elementFromPoint(x, y); n++; if (!e || !e.closest(sel + ", .bd-phead")) bad++;
          }
        }
      }
      d.scrollTop = 0; return { bad, n };
    });
    ok(`${tag}: no face, hat or card ever shows through a pinned preview`, bleed.bad === 0 && bleed.n > 100, JSON.stringify(bleed));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `bg-collection-${vp.width}.png`) });
    // locked Aurora: preview works, Equip disabled, double-click does nothing
    await p.locator("#bd-coll .bd-bgs .bd-card[data-id=borealis]").click({ force: true }); await p.waitForTimeout(100);
    ok(`${tag}: Aurora preview shows EXCLUSIVE, lock text, Equip disabled`, /EXCLUSIVE/.test(await p.textContent(".bd-bgdetail")) && /Sign in 3 days in a row/.test(await p.textContent(".bd-bgdetail")) && await p.isDisabled("#bd-bgequip"));
    await p.locator("#bd-coll .bd-bgs .bd-card[data-id=borealis]").dblclick({ force: true }); await p.waitForTimeout(100);
    ok(`${tag}: a locked player can't equip Aurora (even by double-click)`, (await pref(p, "backdrop")) !== "borealis");
    if (vp.width === 1200) {
      await p.locator("#bd-coll .bd-bgs .bd-card[data-id=clocktower]").click(); await p.click("#bd-bgequip"); await p.waitForTimeout(150);
      ok("equip Clockwork City from the preview: stored, card marked equipped, scene applied", (await pref(p, "backdrop")) === "clocktower" && await p.evaluate(() => document.querySelector(".bd-bgs .bd-card[data-id=clocktower]").classList.contains("sel")) && (await scene(p)) === "clocktower");
      if (SHOTS) { await p.locator("#bd-coll .bd-bgdetail").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, "bg-collection-equipped.png") }); }
    }
    ok(`${tag}: no console errors`, p.errs.length === 0, p.errs.join(" | "));
    await ctx.close();
  }
  ctx = await profile({ last: 97, level: 98 }); p = await ctx.page();
  ok("Level 97 player: Clockwork City still locked (15 regular scenes)", await p.evaluate(() => !BoucheCosmetics.isEarned(BoucheCosmetics.BACKDROPS.find(b => b.id === "clocktower"), s.last) && BoucheCosmetics.earned(BoucheCosmetics.BACKDROPS, s.last).length === 16));
  await ctx.close();

  // ---------- 3. ambient effects per scene, motion modes ----------
  ctx = await profile({ last: 1000, level: 5 }); p = await ctx.page("#play");
  for (const id of NEW_SCENES.filter(x => x !== "borealis")) {
    await p.evaluate(id => BoucheCosmetics.set({ backdrop: id }), id); await p.waitForTimeout(80);
    const info = await p.evaluate(() => { const a = document.getElementById("bd-ambient"), g = a.querySelector(".bd-glow.on"), fx = [...a.querySelectorAll(".bd-scenefx b")].map(b => getComputedStyle(b));
      return { t: a.dataset.t, bg: getComputedStyle(g).backgroundImage, layers: fx.filter(s => s.display !== "none").length, anim: fx.filter(s => s.display !== "none" && s.animationName !== "none").length, pe: getComputedStyle(a).pointerEvents }; });
    ok(`scene ${id}: applied, its SVG art behind, ${info.layers} animated layer(s), never takes clicks`, info.t === id && info.bg.includes("scenes/" + id + ".svg") && info.layers >= 1 && info.anim === info.layers && info.pe === "none", JSON.stringify(info));
  }
  await p.waitForTimeout(500);
  ok("every scene SVG loaded (no 404s)", ctx.badSvg.length === 0, ctx.badSvg.join());
  const board = await p.evaluate(() => { const g = document.getElementById("grid"), a = document.getElementById("bd-ambient"); const r = g.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return { onTop: !!top.closest("#grid"), filter: getComputedStyle(g).filter, cellFilter: getComputedStyle(document.querySelector(".cell")).filter, behind: a.compareDocumentPosition(g) & Node.DOCUMENT_POSITION_FOLLOWING }; });
  ok("the board sits above the backdrop; no filter on the grid or cells", board.onTop && board.filter === "none" && board.cellFilter === "none", JSON.stringify(board));
  await p.evaluate(() => BoucheCosmetics.set({ fx: "reduced" })); await p.waitForTimeout(80);
  const red = await p.evaluate(() => { const a = document.getElementById("bd-ambient"); return { anims: [...a.querySelectorAll(".bd-scenefx b")].filter(b => getComputedStyle(b).display !== "none" && getComputedStyle(b).animationName !== "none").length, parts: [...a.querySelectorAll(":scope > i")].filter(i => getComputedStyle(i).display !== "none").length }; });
  ok("reduced effects: no moving scene layers and no particles", red.anims === 0 && red.parts === 0, JSON.stringify(red));
  await p.evaluate(() => BoucheCosmetics.set({ fx: "off" })); await p.waitForTimeout(80);
  ok("effects off: no ambient layer at all", await p.evaluate(() => getComputedStyle(document.getElementById("bd-ambient")).display === "none"));
  await p.evaluate(() => BoucheCosmetics.set({ fx: "full", backdrop: "jellies" })); await p.waitForTimeout(80);
  await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  ok("hidden tab: every ambient animation paused", await p.evaluate(() => [...document.querySelectorAll("#bd-ambient .bd-scenefx b, #bd-ambient > i")].filter(e => getComputedStyle(e).display !== "none").every(e => getComputedStyle(e).animationPlayState === "paused")));
  await p.evaluate(() => { delete document.hidden; delete document.visibilityState; document.dispatchEvent(new Event("visibilitychange")); });
  ok("visible again: animations resume", await p.evaluate(() => getComputedStyle(document.querySelector("#bd-ambient .bd-scenefx b")).animationPlayState === "running"));
  await p.evaluate(() => BoucheCosmetics.set({ backdrop: "metro" })); await p.waitForTimeout(80);
  ok("switching scene cleans up the previous scene's layers", await p.evaluate(() => [...document.querySelectorAll("#bd-ambient .bd-scenefx b")].filter(b => getComputedStyle(b).display !== "none").length) <= 2);
  if (SHOTS) for (const id of NEW_SCENES.filter(x => x !== "borealis")) { await p.evaluate(id => BoucheCosmetics.set({ backdrop: id }), id); await p.waitForTimeout(1500); await p.screenshot({ path: path.join(SHOTS, `scene-${id}.png`) }); }
  // Match the level uses level themes, never a scene, and never Aurora
  await p.evaluate(() => BoucheCosmetics.set({ backdrop: "auto" })); await p.waitForTimeout(80);
  const autoT = await scene(p);
  ok("Match the level: a level theme, not an illustrated scene or Aurora", !NEW_SCENES.includes(autoT) && autoT !== "borealis", autoT);
  // random unlocked backdrop: new per puzzle, no repeats, earned only, independent of random face
  await p.evaluate(() => BoucheCosmetics.set({ bgRandom: true, random: false }));
  const seq = [];
  for (let l = 1; l <= 14; l++) { await p.selectOption("#levelpick", String(l)); await p.waitForTimeout(60); seq.push(await scene(p)); }
  await p.selectOption("#levelpick", "14"); await p.waitForTimeout(60);
  const regular = SCHEDULE.slice(1).map(x => x[0]);
  ok("random backdrop: a scene per puzzle, never the same twice in a row", seq.every((x, i) => i === 0 || x !== seq[i - 1]), seq.join(","));
  ok("random backdrop: only unlocked scenes, never Aurora (not earned), never Match the level", seq.every(x => regular.includes(x)), seq.join(","));
  ok("random backdrop: same puzzle reloaded keeps its scene", (await scene(p)) === seq[13]);
  ok("random backdrop doesn't touch random face", (await pref(p, "random")) === false);
  ok("ambient/random checks: no console errors", p.errs.length === 0, p.errs.join(" | "));
  await ctx.close();
  ctx = await profile({ last: 9, level: 5, cos: { bgRandom: true } }); p = await ctx.page("#play");
  const few = []; for (const l of [1, 2, 3, 4, 5, 6]) { await p.selectOption("#levelpick", String(l)); await p.waitForTimeout(50); few.push(await scene(p)); }
  ok("random backdrop at Level 9: only Sunset and Firefly Hollow, alternating", few.every(x => ["sunset", "fireflies"].includes(x)) && few.every((x, i) => i === 0 || x !== few[i - 1]), few.join(","));
  await ctx.close();

  // ---------- 4. a new regular backdrop is a small note in the existing win popup ----------
  ctx = await profile({ last: 7, level: 8 }); p = await ctx.page("#play");
  const st = await p.evaluate(() => ({ sol: sol.slice(), givens: [...givens], faces: tiles.flatMap((v, i) => v === 1 ? [i] : []) }));
  for (const i of st.sol.filter(i => !st.givens.includes(i) && !st.faces.includes(i))) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
  await p.waitForTimeout(600);
  const win = await p.evaluate(() => { const d = document.getElementById("win"); return { open: d.open, note: (d.querySelector(".bd-bgnote") || {}).innerText || "", bigBox: !!d.querySelector(".bd-unlock"), owner: d.dataset.owner }; });
  ok("clear Level 8: the normal win popup, with a small 'New backdrop: Firefly Hollow' note", win.open && /New backdrop: Firefly Hollow/.test(win.note) && !win.bigBox, JSON.stringify(win));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "bg-win-note.png") });
  await p.click(".bd-bgnote-eq"); await p.waitForTimeout(100);
  ok("'Use it' equips Firefly Hollow (and nothing else changes)", (await pref(p, "backdrop")) === "fireflies" && (await p.evaluate(() => s.last)) === 8);
  ok("win note: no console errors", p.errs.length === 0, p.errs.join(" | "));
  await ctx.close();

  // ---------- 5. Northern Lights streak ----------
  // Signed out: the tracker invites sign-in, nothing is earned.
  ctx = await profile({ last: 1000, user: null }); p = await ctx.page();
  ok("signed-out copy without sign-in (no leaderboard config): no streak tracker", (await tracker(p)) === null);
  await ctx.close();
  // A: day 1 on March 7 (US DST starts March 8), Eastern time.
  ctx = await profile({ last: 1000, level: 1000, user: UA, time: "2026-03-07T23:30:00-05:00" }); p = await ctx.page();
  let tr = await tracker(p), s1 = await streak(p);
  ok("Day 1 signed in (existing session): 1/3, chip 1 lit, 'One day down! Two more to go.'", s1.count === 1 && tr && tr.on === 1 && /NORTHERN LIGHTS/.test(tr.text) && /Exclusive Login Reward/.test(tr.text) && /One day down! Two more to go\./.test(tr.text), JSON.stringify(tr));
  ok("tracker is on the welcome screen", tr.visible);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "streak-day1.png") });
  await p.reload(); await p.waitForTimeout(900);
  ok("refresh on the same day: still 1/3", (await streak(p)).count === 1);
  const p2 = await ctx.page();
  ok("a second tab on the same day: still 1/3", (await streak(p2)).count === 1 && (await streak(p)).count === 1);
  await p2.close();
  await p.click("#bd-tcoll"); await p.waitForTimeout(200);
  ok("the Collection shows the same tracker beside Aurora Borealis, which is still locked", /One day down/.test(await p.textContent("#bd-coll .bd-streak")) && await p.evaluate(() => document.querySelector(".bd-bgs .bd-card[data-id=borealis]").classList.contains("locked")));
  await p.keyboard.press("Escape");
  // Day 2: the next calendar day across the DST change (a 23-hour day), page left open.
  await ctx.time("2026-03-08T23:40:00-04:00");
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("focus")); });
  ok("next day, tab hidden: no credit", (await streak(p)).count === 1);
  await p.evaluate(() => { delete document.visibilityState; });
  await p.waitForTimeout(200);
  ok("next day, visible tab nobody touches: still no credit (idle tabs don't earn)", (await streak(p)).count === 1);
  await p.mouse.click(5, 5); await p.waitForTimeout(150);
  tr = await tracker(p);
  ok("next day (across DST), first tap: 2/3, 'You're almost there! Come back tomorrow.'", (await streak(p)).count === 2 && tr.on === 2 && /You're almost there! Come back tomorrow\./.test(tr.text), JSON.stringify(tr));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "streak-day2.png") });
  // Day 3 while a puzzle is in progress: no interruption.
  await p.evaluate(() => document.getElementById("cta").click()); await p.waitForTimeout(400);
  ok("(in a puzzle now)", await p.evaluate(() => document.body.dataset.view === "game" && !done));
  const bdBefore = await pref(p, "backdrop");
  await ctx.time("2026-03-09T00:10:00-04:00");
  await p.locator(".cell").first().focus(); await p.keyboard.press("ArrowRight"); await p.waitForTimeout(900);
  ok("Day 3 earned mid-puzzle: the celebration waits (no popup over the board)", (await streak(p)).earned && !(await celeOpen(p)));
  await p.click("#tolobby"); await p.waitForTimeout(900);
  const cele = await p.evaluate(() => { const d = document.querySelector(".bd-aurora-cele"); return d && { open: d.open, text: d.innerText.replace(/\s+/g, " "), focus: document.activeElement.textContent, confetti: window.BoucheFX.particles() }; });
  ok("back on the welcome screen: the Aurora celebration appears", cele && cele.open, JSON.stringify(cele));
  ok("celebration texts: EXCLUSIVE BACKDROP UNLOCKED! / AURORA BOREALIS / Three days in a row. The Northern Lights are yours!", /EXCLUSIVE BACKDROP UNLOCKED!/.test(cele.text) && /AURORA BOREALIS/.test(cele.text) && /Three days in a row\. The Northern Lights are yours!/.test(cele.text));
  ok("celebration: Equip now (focused) and Continue; no confetti", /Equip now/.test(cele.text) && /Continue/.test(cele.text) && cele.focus === "Equip now" && cele.confetti === 0);
  ok("celebration never equips by itself", (await pref(p, "backdrop")) === bdBefore);
  if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: path.join(SHOTS, "aurora-celebration.png") }); }
  await p.click(".bd-ac-eq"); await p.waitForTimeout(300);
  ok("Equip now: Aurora Borealis equipped and on screen", (await pref(p, "backdrop")) === "borealis" && (await scene(p)) === "borealis" && !(await celeOpen(p)));
  tr = await tracker(p);
  ok("tracker collapses to one line once earned", tr.done && /Northern Lights earned/.test(tr.text), JSON.stringify(tr));
  if (SHOTS) { await p.waitForTimeout(1600); await p.screenshot({ path: path.join(SHOTS, "scene-borealis.png") }); }
  const bfx = await p.evaluate(() => [...document.querySelectorAll("#bd-ambient .bd-scenefx b")].filter(b => getComputedStyle(b).display !== "none" && getComputedStyle(b).animationName !== "none").length);
  ok("Aurora Borealis runs the most layers (3 moving curtains + breathing scene)", bfx === 3 && (await p.evaluate(() => getComputedStyle(document.querySelector("#bd-ambient .bd-glow.on")).animationName)) === "bd-north");
  await p.reload(); await p.waitForTimeout(1500);
  ok("celebration shows only once (not after a refresh)", !(await celeOpen(p)) && (await streak(p)).earned);
  await ctx.time("2026-03-20T12:00:00-04:00"); await p.reload(); await p.waitForTimeout(900);
  ok("ownership is permanent: days later, still earned and still equipped", (await streak(p)).earned && (await scene(p)) === "borealis");
  await p.evaluate(() => BoucheCosmetics.set({ backdrop: "auto" })); await p.waitForTimeout(80);
  ok("Match the level never selects Aurora, even once earned", (await scene(p)) !== "borealis");
  await p.evaluate(() => BoucheCosmetics.set({ backdrop: "borealis" }));
  // Account switching and sign-out on the same browser.
  await p.evaluate(id => BoucheAurora.setUser(id), UB); await p.waitForTimeout(200);
  ok("another account on this browser: its own streak (1/3), Aurora locked, scene falls back", (await streak(p)).count === 1 && !(await streak(p)).earned && (await scene(p)) !== "borealis");
  await p.evaluate(id => BoucheAurora.setUser(id), UA); await p.waitForTimeout(200);
  ok("back to the first account: still earned", (await streak(p)).earned && (await scene(p)) === "borealis");
  await p.evaluate(() => document.getElementById("signout").click()); await p.waitForTimeout(500);   // the game-view account panel's Sign out
  tr = await tracker(p);
  ok("sign out: tracker says 'Sign in to begin your Northern Lights streak.', Aurora locked even at Level 1000", /Sign in to begin your Northern Lights streak\./.test(tr.text) && !(await streak(p)).signedIn && (await scene(p)) !== "borealis" && (await p.evaluate(() => s.last)) === 1000, JSON.stringify(tr));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "streak-signedout.png") });
  ok("campaign save untouched by the streak", await p.evaluate(() => JSON.parse(localStorage.getItem("bouchedoku-campaign-mixed-v2")).last === 1000));
  ok("streak run: no console errors", p.errs.length === 0, p.errs.join(" | "));
  await ctx.close();

  // B: a missed day restarts an unfinished streak.
  ctx = await profile({ last: 50, user: UA, time: "2026-03-01T10:00:00-05:00" }); p = await ctx.page();
  await ctx.time("2026-03-02T10:00:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  ok("missed-day check: Mar 1 + Mar 2 = 2/3", (await streak(p)).count === 2);
  await ctx.time("2026-03-04T10:00:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  ok("skip Mar 3, come back Mar 4: back to 1/3", (await streak(p)).count === 1 && /One day down/.test((await tracker(p)).text));
  await ctx.time("2026-03-03T10:00:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  ok("clock moved back a day: no credit, no reset", (await streak(p)).count === 1);
  await ctx.close();

  // C: month and year change (Dec 31 → Jan 1 → Jan 2), and the end of DST (Nov 1, 25-hour day).
  ctx = await profile({ last: 50, user: UA, time: "2026-12-31T23:59:00-05:00" }); p = await ctx.page();
  await ctx.time("2027-01-01T00:01:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  await ctx.time("2027-01-02T08:00:00-05:00"); await p.reload(); await p.waitForTimeout(1500);
  ok("Dec 31 → Jan 1 → Jan 2: three days in a row, earned", (await streak(p)).earned);
  ok("celebration on load at the welcome screen", await celeOpen(p));
  await p.keyboard.press("Escape"); await p.waitForTimeout(150);
  ok("Esc skips it; nothing equipped", !(await celeOpen(p)) && (await pref(p, "backdrop")) !== "borealis");
  await ctx.close();
  ctx = await profile({ last: 50, user: UB, time: "2026-10-31T22:00:00-04:00" }); p = await ctx.page();
  await ctx.time("2026-11-01T23:30:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  await ctx.time("2026-11-02T00:30:00-05:00"); await p.reload(); await p.waitForTimeout(800);
  ok("Oct 31 → Nov 1 (DST ends) → Nov 2: earned", (await streak(p)).earned);
  await ctx.close();
  // Another timezone: the local date, not UTC, decides the day.
  ctx = await profile({ last: 50, user: UA, time: "2026-05-01T23:30:00+12:00", tz: "Pacific/Auckland" }); p = await ctx.page();
  await ctx.time("2026-05-02T00:30:00+12:00"); await p.reload(); await p.waitForTimeout(800);
  ok("Auckland: 23:30 then 00:30 local are two calendar days (2/3)", (await streak(p)).count === 2);
  await ctx.close();

  // D: muted sound and reduced effects are respected by the celebration.
  ctx = await profile({ last: 10, user: UA, fx: "reduced", time: "2026-06-01T09:00:00-04:00", cos: { sound: { muted: true, volume: 0.5, sfx: true, music: true } } });
  p = await ctx.page();
  // Count real sounds (oscillators/noise sources). The first tap may create a silent audio context
  // (the existing autoplay unlock, volume 0 while muted); no sound may actually be started.
  await p.evaluate(() => { window.__ac = 0; for (const k of ["createOscillator", "createBufferSource"]) { const f = AudioContext.prototype[k]; AudioContext.prototype[k] = function (...a) { window.__ac++; return f.apply(this, a); }; } });
  await p.mouse.click(5, 5);
  for (const d of ["2026-06-02T09:00:00-04:00", "2026-06-03T09:00:00-04:00"]) { await ctx.time(d); await p.mouse.click(5, 5); await p.waitForTimeout(150); }
  await p.waitForTimeout(900);
  const red2 = await p.evaluate(() => ({ open: document.querySelector(".bd-aurora-cele").open, anims: [...document.querySelectorAll(".bd-ac-sky i, .bd-ac-prev")].filter(e => getComputedStyle(e).animationName !== "none").length, ac: window.__ac }));
  ok("muted + reduced: celebration shows, no audio started, no animation", red2.open && red2.ac === 0 && red2.anims === 0, JSON.stringify(red2));
  if (SHOTS) { await p.setViewportSize({ width: 360, height: 740 }); await p.waitForTimeout(200); await p.screenshot({ path: path.join(SHOTS, "aurora-celebration-360.png") }); }
  const fits = await p.evaluate(() => { const d = document.querySelector(".bd-aurora-cele"), r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && d.scrollWidth <= d.clientWidth; });
  ok("celebration fits a 360px phone screen", fits);
  ok("muted/reduced run: no console errors", p.errs.length === 0, p.errs.join(" | "));
  await ctx.close();

  // D2: control: with sound on, the celebration does play its gentle chime.
  ctx = await profile({ last: 10, user: UA, time: "2026-06-01T09:00:00-04:00" }); p = await ctx.page();
  await p.evaluate(() => { window.__ac = 0; for (const k of ["createOscillator", "createBufferSource"]) { const f = AudioContext.prototype[k]; AudioContext.prototype[k] = function (...a) { window.__ac++; return f.apply(this, a); }; } });
  for (const d of ["2026-06-02T09:00:00-04:00", "2026-06-03T09:00:00-04:00"]) { await ctx.time(d); await p.mouse.click(5, 5); await p.waitForTimeout(150); }
  await p.waitForTimeout(900);
  ok("control: sound on → the celebration plays its chime", await celeOpen(p) && (await p.evaluate(() => window.__ac)) > 0);
  await ctx.close();

  // E: phone welcome screen with the tracker.
  ctx = await profile({ last: 12, user: UA, vp: { width: 390, height: 844 }, time: "2026-07-01T12:00:00-04:00" }); p = await ctx.page();
  const ph = await p.evaluate(() => { const t = document.querySelector(".bd-streakhost .bd-streak"); const r = t.getBoundingClientRect(); return { inside: r.left >= 0 && r.right <= innerWidth, wide: document.documentElement.scrollWidth - innerWidth, chips: [...t.querySelectorAll("li")].every(li => li.scrollWidth <= li.clientWidth + 1) }; });
  ok("phone welcome: tracker fits, chips unclipped, no sideways scroll", ph.inside && ph.wide <= 0 && ph.chips, JSON.stringify(ph));
  if (SHOTS) { await p.locator(".bd-streakhost").scrollIntoViewIfNeeded(); await p.screenshot({ path: path.join(SHOTS, "streak-phone.png") }); }
  await ctx.close();

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
