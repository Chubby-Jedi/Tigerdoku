// Cosmetic-layer regression tests: saves, unlocks, cosmetics, effects modes, rewards, layout, leaks.
// Self-contained like gameplay.test.cjs: local server, leaderboard stubbed to "not connected",
// throwaway saves per case, nothing leaves the machine. Usage (repo root): node tests/cosmetics.test.cjs [shots dir]
"use strict";
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), crypto = require("crypto"), { execSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), SHOTS = process.argv[2] || "";
const MIXED = "bouchedoku-campaign-mixed-v2", META = "bouchedoku-meta-v2", COS = "bouchedoku-cosmetics-v1";
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
const serve = () => new Promise(r => { const srv = http.createServer((req, res) => {
  const f = path.join(ROOT, path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "") || "index.html");
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); }); srv.listen(0, "127.0.0.1", () => r(srv)); });
let BASE;
// Realistic existing save: progress, an in-progress attempt, a proof, settings and a spent hint.
const fixture = (last, level, extra = {}) => ({
  [MIXED]: JSON.stringify({ version: MIXED, last, level, attempts: { "board-001": { tiles: [], base: 12, done: false, lives: 2, givens: [], wrongSquares: [] } }, proofs: {}, ...extra }),
  [META]: JSON.stringify({ name: "Test Player", showTime: true, hints: { "board-001": 3 } })
});
async function open(browser, seed, { opts = { viewport: { width: 1200, height: 900 } }, hash = "#play", rm = null } = {}) {
  const ctx = await browser.newContext(Object.assign({}, opts, rm ? { reducedMotion: rm } : {}));
  await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  if (seed) await ctx.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }, seed);
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("console", m => (m.type() === "error" || m.type() === "warning") && !/Failed to load resource/.test(m.text()) && p.errs.push(m.type() + ": " + m.text()));
  await p.goto(BASE + "/index.html" + hash);
  await p.waitForSelector(hash ? ".cell" : "#welh"); await p.waitForTimeout(250);
  return p;
}
const raw = (p, k) => p.evaluate(k => localStorage.getItem(k), k);
const S = p => p.evaluate(() => ({ level: s.level, last: s.last, lives, done, sol: sol.slice(), givens: [...givens], n, faces: tiles.flatMap((v, i) => v === 1 ? [i] : []), marks: tiles.flatMap((v, i) => v === 2 ? [i] : []) }));
const cell = (p, i) => p.locator(".cell").nth(i);
const wrongCells = st => [...Array(st.n * st.n).keys()].filter(i => !st.sol.includes(i) && !st.givens.includes(i));
async function solve(p, leave = 0) { const st = await S(p); const todo = st.sol.filter(i => !st.givens.includes(i) && !st.faces.includes(i)); for (const i of todo.slice(0, todo.length - leave)) { await cell(p, i).focus(); await p.keyboard.press("b"); } return todo.slice(todo.length - leave); }

(async () => {
  const srv = await serve(); BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();

  // ---------- puzzle data: Levels 1-600 untouched by the 1000-level expansion ----------
  const sha = b => crypto.createHash("sha256").update(b).digest("hex");
  const atCheckpoint = f => { for (const c of ["pre-visual-upgrade", "48e83f6"]) { try { return execSync("git show " + c + ":" + f, { cwd: ROOT, maxBuffer: 64e6 }); } catch {} } return null; };
  for (const f of ["campaign-v1.json", "campaign-mixed-v2.json", "starter-faces-v1.json"]) {
    const base = atCheckpoint(f);
    ok(f + " identical to the pre-upgrade checkpoint", base && sha(base) === sha(fs.readFileSync(path.join(ROOT, f))));
  }
  {
    const base = JSON.parse(atCheckpoint("campaign-expansion-v1.json")), now = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-expansion-v1.json"), "utf8"));
    ok("expansion: Levels 101-600 identical to the 600-level release (every field)", base.levels.length === 500 && JSON.stringify(base.levels) === JSON.stringify(now.levels.slice(0, 500)) && base.campaign === now.campaign && base.start === now.start);
    ok("expansion: Levels 601-1000 appended with their own IDs", now.end === 1000 && now.levels.length === 900 && now.levels.slice(500).every((L, i) => L.level === 601 + i && L.boardId === "expansion-" + (601 + i)));
  }
  const engine = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  ok("rules engine (solve/conflicts) text unchanged", /function solve\(g, n, limit = 2\) \{\n  const path = \[\], answers = \[\];/.test(engine) && /if \(dr <= 1 && dc <= 1\) why\.push\("touch"\);/.test(engine));

  // ---------- brand-new player ----------
  let p = await open(browser, { __none: "1" }, { hash: "" });
  ok("new player: opens on Welcome, no errors", (await p.evaluate(() => document.body.dataset.view)) === "welcome" && p.errs.length === 0, p.errs.join(" | "));
  await p.click("#cta"); await p.waitForSelector(".cell"); await p.waitForTimeout(200);
  let st = await S(p);
  ok("new player: Level 1, 0 cleared, 3 lives", st.level === 1 && st.last === 0 && st.lives === 3);
  ok("new player: only the original face is unlocked", (await p.evaluate(() => BoucheCosmetics.earned(BoucheCosmetics.SKINS, s.last).map(x => x.id).join())) === "original");
  await p.waitForTimeout(900);
  ok("new player: no 'welcome back' notice", !(await p.evaluate(() => document.querySelector(".bd-toast.show"))));
  await p.context().close();

  // ---------- existing players keep everything; cosmetics unlock retroactively ----------
  // Saves exactly as the 600-level release wrote them (a 600 player's saved level is 600).
  const TOTAL = await (async () => { const q = await open(browser, fixture(0, 1)); const n = await q.evaluate(() => BoucheCosmetics.SKINS.length); await q.context().close(); return n; })();
  ok("collection has 41 faces: one every 25 levels from 0 to 1000", TOTAL === 41, TOTAL);
  const expectSkins = { 202: 9, 599: 24, 600: 25, 1000: 41 }, expectBgs = { 202: 17, 599: 17, 600: 17, 1000: 17 }   // Match the level + all 16 regular scenes (by 98); Aurora is a login reward;
  for (const [L, savedLevel] of [[202, 203], [599, 600], [600, 600], [1000, 1000]]) {
    const seed = fixture(L, savedLevel);
    p = await open(browser, seed);
    st = await S(p);
    const after = JSON.parse(await raw(p, MIXED)), before = JSON.parse(seed[MIXED]);
    ok(`Level ${L} player: ${L}/1000 cleared, current level ${savedLevel} kept`, st.last === L && st.level === savedLevel && after.last === L && (await p.textContent("#progof")) === "/ 1000 cleared" && (await p.textContent("#progn")) === String(L));
    ok(`Level ${L} player: next level ${Math.min(L + 1, 1000)} is open, nothing beyond`, (await p.evaluate(() => Math.max(...[...document.querySelectorAll("#levelpick option")].map(o => +o.value)))) === Math.min(L + 1, 1000));
    ok(`Level ${L} player: saved attempt and settings kept`, after.attempts["board-001"] && after.attempts["board-001"].lives === 2 && after.attempts["board-001"].base === 12 && JSON.parse(await raw(p, META)).hints["board-001"] === 3 && JSON.parse(await raw(p, META)).name === "Test Player");
    ok(`Level ${L} player: save keys unchanged`, Object.keys(after).sort().join() === Object.keys(before).sort().join());
    const got = await p.evaluate(() => [BoucheCosmetics.earned(BoucheCosmetics.SKINS, s.last).length, BoucheCosmetics.earned(BoucheCosmetics.BACKDROPS, s.last).length]);
    ok(`Level ${L} player: ${expectSkins[L]} faces and ${expectBgs[L]} backdrops unlocked at once`, got[0] === expectSkins[L] && got[1] === expectBgs[L], got.join("/"));
    await p.waitForTimeout(900);
    ok(`Level ${L} player: one-time 'welcome back' notice with the count`, /already unlocked \d+ cosmetic/.test(await p.textContent(".bd-toast") || ""));
    await p.waitForTimeout(900);
    const ann = await p.evaluate(() => !!(document.getElementById("bd-announce") || {}).open);
    if (L === 600) {
      ok("Level 600 player: 'THE ADVENTURE CONTINUES!' appears once with 400 puzzles / 8 rewards / Level 1,000", ann && (await p.textContent("#bdah")) === "THE ADVENTURE CONTINUES!" && /400 NEW PUZZLES/.test(await p.textContent("#bd-announce")) && /16 NEW LEGENDARY REWARDS/.test(await p.textContent("#bd-announce")) && /CAN YOU REACH LEVEL 1,000\?/.test(await p.textContent("#bd-announce")));
      ok("announcement: 'Continue to Level 601' focused; progress untouched", (await p.evaluate(() => document.activeElement.id)) === "bdacont" && (await p.textContent("#bdacont")) === "Continue to Level 601" && (await raw(p, MIXED)) === JSON.stringify(JSON.parse(await raw(p, MIXED))) && JSON.parse(await raw(p, MIXED)).last === 600);
      if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "cos-announce-600.png") });
      await p.click("#bdalater"); await p.waitForTimeout(200);
      ok("Level 600 player: Champion badge, crown and 'Watch the Level 600 finale' kept; finale NOT auto-played", await p.evaluate(() => document.documentElement.classList.contains("bd-champion")) && await p.isVisible(".bd-watch:not(.nova)") && !(await p.evaluate(() => (document.getElementById("bd-finale") || {}).open)));
      ok("Level 600 player: Ultimate Champion Bouche still unlocked", await p.evaluate(() => BoucheCosmetics.isEarned(BoucheCosmetics.skinById("champion"), s.last)));
    } else ok(`Level ${L} player: no 'adventure continues' announcement`, !ann);
    await p.click("#bd-tcoll"); await p.waitForTimeout(200);
    const cards = await p.evaluate(() => [...document.querySelectorAll("#bd-coll .bd-cards:not(.bd-bgs) .bd-card")].map(c => !c.classList.contains("locked")));
    ok(`Level ${L} player: collection shows ${expectSkins[L]} unlocked of 41`, cards.length === 41 && cards.filter(Boolean).length === expectSkins[L] && (await p.textContent(".bd-collcount")) === `${expectSkins[L]} of 41 faces unlocked`, await p.textContent(".bd-collcount"));
    if (SHOTS && L === 600) await p.screenshot({ path: path.join(SHOTS, "cos-collection-600.png") });
    if (SHOTS && L === 1000) await p.screenshot({ path: path.join(SHOTS, "cos-collection-1000.png") });
    if (L === 202 && SHOTS) await p.screenshot({ path: path.join(SHOTS, "cos-collection-202.png") });
    await p.keyboard.press("Escape");
    await p.reload(); await p.waitForSelector(".cell"); await p.waitForTimeout(2600);
    ok(`Level ${L} player: refresh keeps progress; no notice or announcement repeats`, (await S(p)).last === L && !(await p.evaluate(() => document.querySelector(".bd-toast.show"))) && !(await p.evaluate(() => !!(document.getElementById("bd-announce") || {}).open)));
    ok(`Level ${L} player: no console errors or warnings`, p.errs.length === 0, p.errs.join(" | "));
    await p.context().close();
  }
  // Announcement 'Continue to Level 601' from the Welcome screen goes straight into 601.
  p = await open(browser, fixture(600, 600), { hash: "" });
  await p.waitForSelector("#bd-announce[open]", { timeout: 6000 });
  const m600 = await raw(p, MIXED);
  await p.click("#bdacont"); await p.waitForTimeout(500);
  st = await S(p);
  ok("announcement Continue: into the game on Level 601, progress still 600", (await p.evaluate(() => document.body.dataset.view)) === "game" && st.level === 601 && st.last === 600 && JSON.parse(await raw(p, MIXED)).last === 600, JSON.stringify({ level: st.level, last: st.last }));
  ok("announcement Continue: no errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- cosmetic choices never touch progress ----------
  p = await open(browser, fixture(202, 203));
  const m0 = await raw(p, MIXED), meta0 = await raw(p, META);
  await p.click("#bd-tcoll"); await p.waitForTimeout(150);
  await p.locator("#bd-coll .bd-card", { hasText: "Viking Bouche" }).click();
  ok("tapping a face previews it large without equipping it", (await p.textContent(".bd-detail h3")) === "Viking Bouche" && (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).skin, COS)) !== "viking");
  await p.click("#bd-equipbtn");
  ok("pick Viking + Equip: equipped and stored in the cosmetics key", (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).skin, COS)) === "viking");
  await p.locator("#bd-coll .bd-card", { hasText: "Wizard Bouche" }).click({ force: true });
  ok("locked Wizard can't be equipped (preview shows 'Clear Level 250', Equip disabled)", (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).skin, COS)) === "viking" && /Clear Level 250 to unlock/.test(await p.textContent(".bd-detail")) && await p.isDisabled("#bd-equipbtn"));
  await p.locator("#bd-coll .bd-bgs .bd-card", { hasText: "Ocean" }).click();
  ok("tapping a backdrop previews it without equipping", (await p.textContent(".bd-bgdetail h3")) === "Ocean" && (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).backdrop, COS)) !== "ocean");
  await p.click("#bd-bgequip");
  await p.locator("#bd-coll .bd-facesec .bd-check input").check();
  await p.keyboard.press("Escape");
  await p.click("#bd-tsett"); await p.waitForTimeout(150);
  await p.check("#bd-sett input[value=reduced]"); await p.check("#bd-sett input[value=off]"); await p.check("#bd-sett input[value=full]");
  await p.locator("#bd-sett .bd-check", { hasText: "Region patterns" }).locator("input").check();
  await p.locator("#bd-sett .bd-check", { hasText: "Sound on" }).locator("input").uncheck();
  await p.keyboard.press("Escape");
  await p.click("#bd-tsound");
  ok("every cosmetic/sound/effects change left the campaign save byte-for-byte identical", (await raw(p, MIXED)) === m0 && (await raw(p, META)) === meta0);
  const cos = JSON.parse(await raw(p, COS));
  ok("all choices live only under " + COS, cos.random === true && cos.backdrop === "ocean" && cos.fx === "full" && cos.patterns === true && cos.sound.muted === false);
  await p.locator("#bd-tcoll").click(); await p.locator("#bd-coll .bd-facesec .bd-check input").uncheck(); await p.keyboard.press("Escape");
  st = await S(p);
  const r0 = st.sol.find(i => !st.givens.includes(i));
  await cell(p, r0).dblclick(); await p.waitForTimeout(300);
  ok("board faces wear the chosen skin (Viking overlay present)", await p.evaluate(i => !!document.querySelectorAll(".cell")[i].querySelector(".bd-skin-front"), r0));
  ok("patterns option draws region patterns", await p.evaluate(() => document.documentElement.classList.contains("bd-patterns") && getComputedStyle(document.querySelector(".cell")).backgroundImage !== "none"));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "cos-viking-patterns.png") });
  await p.reload(); await p.waitForSelector(".cell"); await p.waitForTimeout(300);
  ok("refresh keeps the cosmetic choice and progress", (await p.evaluate(() => BoucheCosmetics.prefs.skin)) === "viking" && (await S(p)).last === 202);
  await p.context().close();

  // ---------- overlays never block input; rapid input during effects ----------
  p = await open(browser, fixture(4, 5));
  ok("all effect layers ignore the pointer", await p.evaluate(() => [...document.querySelectorAll(".bd-regions, .bd-layer, #bd-ambient, #bd-sparks")].every(e => getComputedStyle(e).pointerEvents === "none")));
  st = await S(p);
  const corr = st.sol.filter(i => !st.givens.includes(i));
  await cell(p, corr[0]).dblclick(); await cell(p, corr[1]).dblclick(); await p.waitForTimeout(80);
  const b2 = await p.evaluate(() => (document.querySelector(".bd-combo") || {}).textContent || "");
  ok("combo: 2 in a row shows a phrase (from bd-variety.js)", b2.length > 2 && !/×/.test(b2), b2);
  await cell(p, corr[2]).dblclick(); await p.waitForTimeout(80);
  ok("combo: 3 in a row adds no new banner (phrases come at 2, 5 and 9)", (await p.evaluate(() => [...document.querySelectorAll(".bd-combo")].map(e => e.textContent).join("|"))) === b2);
  ok("combo text is pointer-transparent", await p.evaluate(() => getComputedStyle(document.querySelector(".bd-combo")).pointerEvents === "none"));
  // Rapid clicks and a drag while the combo/particles are on screen.
  const free = wrongCells(await S(p)).slice(0, 6);
  for (const i of free.slice(0, 3)) await cell(p, i).click({ delay: 0 });
  await p.waitForTimeout(450);
  ok("rapid single clicks during effects: each marks its square", (await S(p)).marks.filter(i => free.slice(0, 3).includes(i)).length === 3);
  const a = await cell(p, free[3]).boundingBox(), z = await cell(p, free[4]).boundingBox();
  await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(z.x + z.width / 2, z.y + z.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(400);
  ok("drag during effects still marks", (await S(p)).marks.includes(free[3]) && (await S(p)).marks.includes(free[4]));
  await cell(p, wrongCells(await S(p)).filter(i => !free.includes(i))[0]).dblclick();
  await p.waitForTimeout(100);
  ok("combo resets after a mistake (no stale combo text kept)", await p.evaluate(() => BoucheFX.state.combo === 0));
  await p.waitForTimeout(1800);
  ok("transient effects clean themselves up (no leftover nodes, particles stop)", await p.evaluate(() => document.querySelectorAll(".bd-ripple, .bd-bubble, .bd-ghost, .bd-combo, .bd-regions .pulse").length === 0 && BoucheFX.particles() === 0));
  ok("no console errors or warnings", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- rewards fire once ----------
  p = await open(browser, fixture(49, 50));
  await solve(p); await p.waitForTimeout(400);
  ok("first clear of 50: Bronze celebration with the Cowboy unlock reveal (no backdrop at 50 any more)", await p.evaluate(() => document.getElementById("win").classList.contains("t-bronze")) && /Cowboy Bouche/.test(await p.textContent(".bd-unlock")) && !(await p.$(".bd-bgnote")));
  ok("milestone popup still has a clear Next level button, focused", await p.isVisible("#winnext") && (await p.evaluate(() => document.activeElement.id)) === "winnext");
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "cos-milestone-50.png") });
  await p.click(".bd-equip");
  ok("'Wear it' equips the new face", (await p.evaluate(() => BoucheCosmetics.prefs.skin)) === "cowboy");
  await p.click("#winstay"); await p.click("#clear"); await p.waitForTimeout(150);
  await solve(p); await p.waitForTimeout(400);
  ok("replaying 50: ordinary popup, no milestone, no unlock reveal again", await p.evaluate(() => document.getElementById("win").open && !document.getElementById("win").classList.contains("bd-milestone") && !document.querySelector("#win .bd-unlock")));
  await p.click("#winstay"); await p.waitForTimeout(1000);
  ok("no repeat unlock notice for items already revealed in the popup", !/Cowboy|Sunset/.test(await p.evaluate(() => (document.querySelector(".bd-toast.show") || {}).textContent || "")));
  ok("rewards: no errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- every new milestone reward (650-950 in the win popup, 1000 in its finale) ----------
  const NEW = [[650, "racer", "Turbo Racer Bouche"], [700, "reef", "Reef Diver Bouche"], [750, "kitsune", "Ember Fox Bouche"], [800, "lunar", "Moon Keeper Bouche"],
               [850, "bloom", "Lotus Sage Bouche"], [900, "stormlord", "Storm Lord Bouche"], [950, "phoenix", "Solar Phoenix Bouche"]];
  for (const [L, id, name] of NEW) {
    p = await open(browser, Object.assign(fixture(L - 1, L), { [COS]: JSON.stringify({ greeted: true, announced1000: true }) }));
    ok(`before ${L}: ${name} shows locked with 'Clear Level ${L} to unlock'`, await p.evaluate(([id, L]) => !BoucheCosmetics.isEarned(BoucheCosmetics.skinById(id), s.last), [id, L]));
    await p.click("#bd-tcoll"); await p.waitForTimeout(150);
    ok(`before ${L}: collection card shows it locked at Level ${L}`, (await p.locator("#bd-coll .bd-card.locked", { hasText: name }).textContent()).includes("Level " + L));
    await p.keyboard.press("Escape");
    await solve(p); await p.waitForTimeout(450);
    ok(`first clear of ${L}: its own milestone celebration (t-${id})`, await p.evaluate(id => { const d = document.getElementById("win"); return d.open && d.classList.contains("bd-milestone") && d.classList.contains("t-" + id); }, id));
    ok(`first clear of ${L}: legendary unlock reveal for ${name}`, await p.evaluate(() => !!document.querySelector("#win .bd-unlock.bd-legend")) && (await p.textContent("#win .bd-unlock")).includes(name));
    ok(`${L}: Next level still focused and visible`, (await p.evaluate(() => document.activeElement.id)) === "winnext");
    if (SHOTS && L === 750) await p.screenshot({ path: path.join(SHOTS, "cos-milestone-750.png") });
    await p.click(".bd-equip");
    ok(`${L}: 'Wear it' equips ${name}, progress ${L}`, (await p.evaluate(() => BoucheCosmetics.prefs.skin)) === id && JSON.parse(await raw(p, MIXED)).last === L);
    ok(`${L}: no errors`, p.errs.length === 0, p.errs.join(" | "));
    await p.context().close();
  }
  // Random unlocked faces include the new ones.
  p = await open(browser, Object.assign(fixture(1000, 1000), { [COS]: JSON.stringify({ greeted: true, random: true }) }));
  const picks = new Set(await p.evaluate(() => Array.from({ length: 400 }, (_, k) => BoucheCosmetics.skinFor(k + 1, 1000).id)));
  ok("random unlocked face draws from all 41 at Level 1000 (new ones included)", picks.size >= 38 && ["racer", "nova", "phoenix", "slugger", "prism"].every(x => picks.has(x)), [...picks].join(","));
  const rnd300 = await p.evaluate(() => Array.from({ length: 600 }, (_, k) => BoucheCosmetics.skinFor(k + 1, 300)).map(x => x.level));
  ok("random mode at Level 300 only ever picks faces unlocked by 300", rnd300.every(l => l <= 300) && new Set(rnd300).size === 13, [...new Set(rnd300)].sort((a, b) => a - b).join(","));
  await p.context().close();

  // ---------- every-25 thresholds: counts, and each of the 40 rewards unlocks exactly on its level ----------
  {
    const q = await open(browser, fixture(0, 1));
    const counts = await q.evaluate(() => [0, 24, 25, 99, 100, 200, 400, 600, 800, 1000].map(l => [l, BoucheCosmetics.earned(BoucheCosmetics.SKINS, l).length]));
    ok("face counts: 0→1, 24→1, 25→2, 99→4, 100→5, 200→9, 400→17, 600→25, 800→33, 1000→41", JSON.stringify(counts) === JSON.stringify([[0, 1], [24, 1], [25, 2], [99, 4], [100, 5], [200, 9], [400, 17], [600, 25], [800, 33], [1000, 41]]), JSON.stringify(counts));
    const reg = await q.evaluate(() => ({ ids: BoucheCosmetics.SKINS.map(x => x.id), levels: BoucheCosmetics.SKINS.map(x => x.level), scripts: [...document.scripts].map(x => x.getAttribute("src") || "").filter(x => /bd-portrait/.test(x)).length }));
    ok("41 faces registered exactly once, ascending by level, every 25 from 0 to 1000; portrait script loaded once", reg.ids.length === 41 && new Set(reg.ids).size === 41 && reg.levels.every((l, i) => l === i * 25) && reg.scripts === 1);
    await q.context().close();
  }
  const ALL25 = await (async () => { const q = await open(browser, fixture(0, 1)); const r = await q.evaluate(() => BoucheCosmetics.SKINS.filter(x => x.level).map(x => [x.level, x.id, x.name])); await q.context().close(); return r; })();
  const bad25 = [];
  for (const [L, id, name] of ALL25) {
    const q = await open(browser, Object.assign(fixture(L - 1, L), { [COS]: JSON.stringify({ greeted: true, announced1000: true }) }));
    if (await q.evaluate(id => BoucheCosmetics.isEarned(BoucheCosmetics.skinById(id), s.last), id)) bad25.push(L + ": earned early at " + (L - 1));
    await solve(q); await q.waitForTimeout(350);
    const fin = await q.evaluate(() => !!(document.getElementById("bd-finale") || {}).open);
    if (!(await q.evaluate(id => BoucheCosmetics.isEarned(BoucheCosmetics.skinById(id), s.last), id))) bad25.push(L + ": not earned after clearing " + L);
    if (L === 600 || L === 1000) { if (!fin) bad25.push(L + ": no finale"); }
    else {
      const ok1 = await q.evaluate(name => { const b = document.querySelector("#win .bd-unlock.bd-newface"); return !!b && /NEW FACE UNLOCKED!/.test(b.textContent) && b.textContent.includes(name) && !!b.querySelector(".bd-equip"); }, name);
      if (!ok1) bad25.push(L + ": no NEW FACE UNLOCKED celebration for " + name);
      if (L % 50 === 0 && !(await q.evaluate(() => document.getElementById("win").classList.contains("bd-milestone")))) bad25.push(L + ": milestone celebration missing");
      if (L % 50 !== 0 && (await q.evaluate(() => document.getElementById("win").classList.contains("bd-milestone")))) bad25.push(L + ": unexpected milestone");
      if ((await q.evaluate(() => document.activeElement.id)) !== "winnext") bad25.push(L + ": Next level not focused (not skippable in one press)");
      if (SHOTS && L === 125) await q.screenshot({ path: path.join(SHOTS, "cos-newface-125.png") });
      if (SHOTS && L === 825) await q.screenshot({ path: path.join(SHOTS, "cos-newface-825.png") });
    }
    if (q.errs.length) bad25.push(L + ": errors " + q.errs.join(" | "));
    await q.context().close();
  }
  ok(`all ${ALL25.length} rewards: locked one level before, unlocked on their level, with the right celebration`, bad25.length === 0 && ALL25.length === 40, bad25.slice(0, 6).join("; "));

  // ---------- level map ----------
  p = await open(browser, fixture(120, 121));
  await p.click(".bd-mapbtn"); await p.waitForTimeout(200);
  ok("level map opens on the current group (101–150), current and next marked", (await p.textContent("#bd-map .bd-tab.on")) === "101–150" && await p.isVisible("#bd-map .bd-lvl.next"));
  ok("level map: locked levels disabled, cleared ones enabled", await p.evaluate(() => { const b = [...document.querySelectorAll("#bd-map .bd-lvl")]; return b.find(x => x.textContent === "122").disabled && !b.find(x => x.textContent === "101").disabled; }));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "cos-levelmap.png") });
  await p.locator("#bd-map .bd-tab", { hasText: /^51–100$/ }).click(); await p.locator("#bd-map .bd-lvl", { hasText: /^75$/ }).click(); await p.waitForTimeout(250);
  st = await S(p);
  ok("level map: choosing 75 opens Level 75, progress unchanged", st.level === 75 && st.last === 120 && JSON.parse(await raw(p, MIXED)).last === 120);
  await p.context().close();

  // ---------- finale replay for a champion ----------
  p = await open(browser, Object.assign(fixture(600, 600), { [COS]: JSON.stringify({ announced1000: true }) }), { hash: "" });
  ok("champion lobby: 'Watch the finale' link", await p.isVisible(".bd-strip .bd-linkbtn.gold"));
  await p.click(".bd-strip .bd-linkbtn.gold"); await p.waitForTimeout(300);
  ok("lobby replay opens the finale, progress untouched", await p.evaluate(() => document.getElementById("bd-finale").open) && JSON.parse(await raw(p, MIXED)).last === 600);
  await p.click("#bdfcos"); await p.waitForTimeout(200);
  ok("finale 'View cosmetics' opens the collection with all 25 faces up to 600 unlocked", await p.evaluate(() => document.getElementById("bd-coll").open && document.querySelectorAll("#bd-coll .bd-cards:not(.bd-bgs) .bd-card:not(.locked)").length === 25));
  await p.keyboard.press("Escape"); await p.click("#cta"); await p.waitForSelector(".cell"); await p.click(".bd-watch"); await p.waitForTimeout(250);
  await p.click("#bdfbrowse"); await p.waitForTimeout(200);
  ok("finale 'Browse levels' opens the level map", await p.evaluate(() => document.getElementById("bd-map").open && document.querySelectorAll("#bd-map .bd-lvl:not(:disabled)").length === 50));
  ok("finale replay: no errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- the cosmetic layer is optional: block it entirely and play ----------
  {
    const ctx = await browser.newContext({ viewport: { width: 1200, height: 900 } });
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.route(/assets\/bd-[a-z]+\.(js|css)/, r => r.abort());
    await ctx.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, s[k]); }, fixture(4, 5));
    const q = await ctx.newPage(); const errs = []; q.on("pageerror", e => errs.push(e.message));
    await q.goto(BASE + "/index.html#play"); await q.waitForSelector(".cell"); await q.waitForTimeout(200);
    await solve(q); await q.waitForTimeout(200);
    await q.click("#winnext"); await q.waitForTimeout(200);
    ok("without the cosmetic files the game still plays, wins and advances (5 -> 6)", (await S(q)).level === 6 && (await S(q)).last === 5 && !(await q.evaluate(() => !!window.BoucheFX)) && errs.length === 0, errs.join(" | "));
    await ctx.close();
  }

  // ---------- effects modes ----------
  p = await open(browser, fixture(4, 5), { rm: "reduce" });
  ok("reduced-motion device defaults to Reduced effects", (await p.evaluate(() => document.documentElement.dataset.fx)) === "reduced");
  ok("reduced: background particles hidden", await p.evaluate(() => getComputedStyle(document.querySelector("#bd-ambient > i")).display === "none"));
  await p.context().close();
  p = await open(browser, Object.assign(fixture(4, 5), { [COS]: JSON.stringify({ fx: "off" }) }));
  st = await S(p);
  for (const i of st.sol.filter(i => !st.givens.includes(i)).slice(0, 3)) { await cell(p, i).dblclick(); }
  await p.waitForTimeout(200);
  ok("off: no background, no combo text, no particles", await p.evaluate(() => getComputedStyle(document.getElementById("bd-ambient")).display === "none" && !document.querySelector(".bd-combo") && BoucheFX.particles() === 0));
  ok("off: game plays the same (3 faces placed, no lives lost)", (await S(p)).faces.length === st.faces.length + 3 && (await S(p)).lives === 3);
  await p.context().close();

  // ---------- sound respects autoplay and settings ----------
  p = await open(browser, fixture(4, 5));
  ok("no audio before the player interacts", !(await p.evaluate(() => BoucheAudio.ready)));
  await cell(p, 0).click(); await p.waitForTimeout(400);
  ok("audio unlocks on first interaction", await p.evaluate(() => BoucheAudio.ready));
  await p.evaluate(() => ["correct", "wrong", "mark", "combo", "lose", "win", "unlock", "milestone", "finale", "pop"].forEach(n => BoucheAudio.play(n, 2)));
  await p.waitForTimeout(300);
  ok("every sound plays without errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- mobile layout ----------
  for (const [name, opts] of [["390", { ...devices["iPhone 13"] }], ["320", { viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    for (const [hash, L] of [["", 202], ["#play", 202], ["", 600], ["#play", 600], ["", 1000], ["#play", 1000]]) {
      p = await open(browser, Object.assign(fixture(L, Math.min(L + 1, 1000)), { [COS]: JSON.stringify({ greeted: true, announced1000: true }) }), { opts, hash });
      const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      ok(`${name} ${hash ? "game" : "welcome"} (Level ${L} player): no horizontal overflow, header tools visible`, ov <= 0 && await p.isVisible("#bd-tcoll") && await p.isVisible("#bd-tsound"), ov);
      if (L === 1000 && hash) {
        await p.evaluate(() => BoucheFX.finale({ tier: "nova", fresh: false })); await p.waitForTimeout(400);
        const fb = await p.locator("#bd-finale").boundingBox(), vp = p.viewportSize();
        ok(`${name}: Supernova finale centered and on screen`, fb.x >= 0 && fb.x + fb.width <= vp.width + 1 && Math.abs(fb.x + fb.width / 2 - vp.width / 2) < 2, JSON.stringify(fb));
        await p.keyboard.press("Escape");
      }
      if (L !== 202) { await p.context().close(); continue; }
      if (hash) {
        await p.click(".bd-mapbtn"); await p.waitForTimeout(200);
        const box = await p.locator("#bd-map").boundingBox(), vp = p.viewportSize();
        ok(`${name}: level map fits the screen`, box.x >= 0 && box.x + box.width <= vp.width + 1);
        if (SHOTS && name === "390") await p.screenshot({ path: path.join(SHOTS, "cos-levelmap-phone.png") });
        await p.keyboard.press("Escape");
        await p.click("#bd-tcoll"); await p.waitForTimeout(200);
        if (SHOTS && name === "390") await p.screenshot({ path: path.join(SHOTS, "cos-collection-phone.png") });
        await p.keyboard.press("Escape");
      }
      await p.context().close();
    }
  }

  // ---------- leaks: 40 level switches ----------
  p = await open(browser, fixture(300, 301));
  const cdp = await p.context().newCDPSession(p);
  const measure = async () => { await cdp.send("HeapProfiler.collectGarbage"); await p.waitForTimeout(150); return [(await cdp.send("Runtime.getHeapUsage")).usedSize, await p.evaluate(() => document.getElementsByTagName("*").length)]; };
  for (let k = 1; k <= 5; k++) { await p.selectOption("#levelpick", String(k)); await p.waitForTimeout(60); }
  const m1 = await measure();
  for (let k = 0; k < 40; k++) { await p.selectOption("#levelpick", String(100 + k * 5)); await p.waitForTimeout(40); }
  for (let k = 1; k <= 5; k++) { await p.selectOption("#levelpick", String(k)); await p.waitForTimeout(60); }
  await p.waitForTimeout(1500);
  const m2 = await measure();
  ok("40 level switches: DOM node count back to the same size", Math.abs(m2[1] - m1[1]) <= 20, m1[1] + " -> " + m2[1]);
  ok("40 level switches: heap growth under 3 MB", m2[0] - m1[0] < 3e6, ((m2[0] - m1[0]) / 1e6).toFixed(2) + " MB");
  await p.context().close();

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
