// Gameplay QA tests. Self-contained: serves this repo on a local port, stubs the
// leaderboard config to "not connected" (no network, no accounts), and seeds
// throwaway saves in a fresh browser context per case. Nothing real is touched.
// Usage (repo root): node tests/gameplay.test.cjs [screenshot dir]
"use strict";
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), SHOTS = process.argv[2] || "";
const MIXED = "bouchedoku-campaign-mixed-v2", META = "bouchedoku-meta-v2";
const order = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-mixed-v2.json"), "utf8"));
const exp = JSON.parse(fs.readFileSync(path.join(ROOT, "campaign-expansion-v1.json"), "utf8"));
const boardIdOf = lv => lv <= 100 ? "board-" + String(order.levels[lv - 1].sourceLevel).padStart(3, "0") : exp.levels[lv - 101].boardId;
const sizeOf = lv => lv <= 100 ? order.levels[lv - 1].size : exp.levels[lv - 101].size;

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };

// ---------- tiny static server ----------
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
function serve() {
  const srv = http.createServer((req, res) => {
    const p = path.normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^([/\\])+/, "");
    const f = path.join(ROOT, p || "index.html");
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, "127.0.0.1", () => r(srv)));
}

// ---------- helpers ----------
let BASE;
const fixture = (last, level, extra = {}) => ({ [MIXED]: JSON.stringify({ version: MIXED, last, level, attempts: {}, proofs: {}, ...extra }), [META]: JSON.stringify({ name: "", showTime: true, hints: {} }) });
async function open(browser, seed, opts = { viewport: { width: 1200, height: 900 } }) {
  const ctx = await browser.newContext(opts);
  await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());      // nothing leaves this machine
  if (seed) await ctx.addInitScript(s => { if (sessionStorage.seeded) return; sessionStorage.seeded = 1; localStorage.clear(); for (const k in s) localStorage.setItem(k, s[k]); }, seed);
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("console", m => m.type() === "error" && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text()));
  await p.goto(BASE + "/index.html#play");
  await p.waitForSelector(".cell"); await p.waitForTimeout(150);
  return p;
}
const cell = (p, i) => p.locator(".cell").nth(i);
const S = p => p.evaluate(() => ({ level: s.level, last: s.last, lives, done, faces: tiles.flatMap((v, i) => v === 1 ? [i] : []), marks: tiles.flatMap((v, i) => v === 2 ? [i] : []), undo: undo.length, sol: sol.slice(), givens: [...givens], n, boardId, wrong: [...wrongSquares] }));
const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), MIXED);
const lose = p => p.evaluate(() => document.getElementById("lose").open);
const winOpen = p => p.evaluate(() => document.getElementById("win").open);
const active = p => p.evaluate(() => { const a = document.activeElement; return a.id || (a.classList.contains("cell") ? "cell:" + [...document.querySelectorAll(".cell")].indexOf(a) : a.tagName); });
async function solveAllButLast(p) {
  const st = await S(p), todo = st.sol.filter(i => !st.givens.includes(i) && !st.faces.includes(i));
  for (const i of todo.slice(0, -1)) { await cell(p, i).focus(); await p.keyboard.press("b"); }
  return todo[todo.length - 1];
}
const wrongCells = st => [...Array(st.n * st.n).keys()].filter(i => !st.sol.includes(i) && !st.givens.includes(i));

(async () => {
  const srv = await serve(); BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();

  // ---------- 1. tile marking ----------
  let p = await open(browser, fixture(0, 1));
  let st = await S(p); const w = wrongCells(st);
  await cell(p, w[0]).click(); await p.waitForTimeout(450);
  st = await S(p);
  ok("mark: one click puts an X, no face, no life lost", st.marks.includes(w[0]) && !st.faces.includes(w[0]) && st.lives === 3);
  await cell(p, w[0]).click(); await p.waitForTimeout(450);
  ok("mark: a second (separate) click clears the X", !(await S(p)).marks.includes(w[0]));
  await cell(p, w[1]).focus(); await p.keyboard.press("x");
  ok("mark: X key marks", (await S(p)).marks.includes(w[1]));
  await p.keyboard.press("Backspace");
  ok("mark: Backspace clears", !(await S(p)).marks.includes(w[1]));

  // ---------- 2. correct placement: one double-click = one placement ----------
  st = await S(p);
  const right = st.sol.find(i => !st.givens.includes(i));
  const before = st;
  await cell(p, right).dblclick(); await p.waitForTimeout(450);
  st = await S(p);
  ok("correct: double-click places exactly one face", st.faces.length === before.faces.length + 1 && st.faces.includes(right) && st.marks.length === before.marks.length, JSON.stringify([before.faces.length, st.faces.length, st.marks]));
  ok("correct: no life lost; the face locks, so it isn't added to Undo (by design)", st.undo === before.undo && st.lives === 3);
  await cell(p, right).dblclick(); await p.waitForTimeout(450);
  ok("correct: face is locked (another double-click doesn't remove it)", (await S(p)).faces.includes(right));
  await p.context().close();

  // ---------- 3. mistaken placement ----------
  p = await open(browser, fixture(0, 1));
  st = await S(p); const ww = wrongCells(st);
  await cell(p, ww[0]).dblclick(); await p.waitForTimeout(450);
  st = await S(p);
  ok("mistake: double-click on a wrong square costs exactly one life", st.lives === 2, st.lives);
  ok("mistake: square not filled, recorded as ruled out", !st.faces.includes(ww[0]) && st.wrong.includes(ww[0]));
  await cell(p, ww[0]).dblclick(); await p.waitForTimeout(450);
  ok("mistake: repeating the same wrong square is free", (await S(p)).lives === 2);

  // ---------- 4. last-life failure ----------
  await cell(p, ww[1]).dblclick(); await p.waitForTimeout(300);
  ok("2 lives used, popup not yet open", (await S(p)).lives === 1 && !(await lose(p)));
  await cell(p, ww[2]).dblclick(); await p.waitForTimeout(400);
  st = await S(p);
  ok("last life: 0 lives, out-of-lives popup open, Retry focused", st.lives === 0 && await lose(p) && (await active(p)) === "loseretry");
  ok("last life: progress untouched (last 0, still Level 1)", st.last === 0 && st.level === 1 && (await saved(p)).last === 0);
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "qa-lose.png") });

  // ---------- 5. Retry ----------
  await p.click("#loseretry"); await p.waitForTimeout(200);
  st = await S(p);
  ok("Retry: popup closed, 3 lives, board reset (only starter faces), no X, no ruled-out squares", !(await lose(p)) && st.lives === 3 && st.faces.every(i => st.givens.includes(i)) && st.faces.length === st.givens.length && st.marks.length === 0 && st.wrong.length === 0 && st.undo === 0);
  ok("Retry: same level, progress unchanged", st.level === 1 && st.last === 0);
  ok("Retry: focus back on the board", /^cell:/.test(await active(p)));
  await p.context().close();

  // ---------- 6. single Next action advances exactly one level ----------
  for (const how of ["click", "dblclick", "enter-twice", "enter-held", "space"]) {
    p = await open(browser, fixture(4, 5));
    const last = await solveAllButLast(p);
    await cell(p, last).focus(); await p.keyboard.press("b"); await p.waitForTimeout(250);
    ok(how + ": win popup open on Level 5 with Next focused", await winOpen(p) && (await active(p)) === "winnext");
    if (how === "click") await p.click("#winnext");
    if (how === "dblclick") await p.dblclick("#winnext");
    if (how === "enter-twice") { await p.keyboard.press("Enter"); await p.keyboard.press("Enter"); }
    if (how === "enter-held") { await p.keyboard.down("Enter"); await p.keyboard.down("Enter"); await p.keyboard.down("Enter"); await p.keyboard.up("Enter"); }
    if (how === "space") await p.keyboard.press(" ");
    await p.waitForTimeout(500);
    st = await S(p);
    ok(how + ": exactly one level forward (5 -> 6)", st.level === 6 && st.last === 5, st.level + "/" + st.last);
    ok(how + ": new board untouched (no X, no face, no life lost)", st.marks.length === 0 && st.faces.length === st.givens.length && st.lives === 3, JSON.stringify({ marks: st.marks, faces: st.faces.length, lives: st.lives }));
    await p.context().close();
  }
  // A deliberate click on the new board right after Next still counts
  p = await open(browser, fixture(4, 5));
  { const last = await solveAllButLast(p); await cell(p, last).focus(); await p.keyboard.press("b"); await p.waitForTimeout(200); }
  await p.click("#winnext");
  { const w6 = wrongCells(await S(p)); await cell(p, w6[0]).click(); await p.waitForTimeout(450); st = await S(p);
    ok("a fresh click on the new board right after Next still marks (guard only eats the old gesture)", st.level === 6 && st.marks.join() === String(w6[0]), JSON.stringify(st.marks)); }
  await p.context().close();
  // Double-clicking Retry: one reset, nothing placed on the fresh board
  p = await open(browser, fixture(0, 1));
  { const wr = wrongCells(await S(p)); for (const i of wr.slice(0, 3)) { await cell(p, i).focus(); await p.keyboard.press("b"); } }
  await p.waitForTimeout(200); await p.dblclick("#loseretry"); await p.waitForTimeout(450);
  st = await S(p);
  ok("Retry double-clicked: fresh board, 3 lives, nothing marked", st.lives === 3 && st.marks.length === 0 && st.faces.length === st.givens.length && !(await lose(p)), JSON.stringify({ lives: st.lives, marks: st.marks }));
  await p.context().close();
  // Under-board "Next level ->" button after Stay here
  p = await open(browser, fixture(4, 5));
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(250); }
  await p.click("#winstay"); await p.waitForTimeout(100);
  await p.dblclick("#next"); await p.waitForTimeout(500);
  st = await S(p);
  ok("under-board Next, double-clicked: one level forward, new board untouched", st.level === 6 && st.last === 5 && st.marks.length === 0 && st.lives === 3, JSON.stringify({ level: st.level, marks: st.marks }));
  await p.context().close();

  // ---------- 7. victory transitions from the QA report ----------
  for (const [a, z] of [[202, 203], [203, 204], [241, 242], [249, 250], [310, 311], [382, 383]]) {
    p = await open(browser, fixture(a - 1, a));
    st = await S(p);
    ok(`${a}: loads ${boardIdOf(a)} (${sizeOf(a)}x${sizeOf(a)})`, st.boardId === boardIdOf(a) && st.n === sizeOf(a), st.boardId);
    const last = await solveAllButLast(p);
    await cell(p, last).dblclick(); await p.waitForTimeout(300);
    ok(`${a}: win popup says Level ${a}, Next focused, board keys blocked`, await winOpen(p) && (await p.textContent("#wintext")) === `Level ${a} cleared.` && (await active(p)) === "winnext");
    const snap = JSON.stringify(await S(p));
    await p.keyboard.press("x"); await p.keyboard.press("b"); await p.keyboard.press("u");
    ok(`${a}: keys pressed during the popup change nothing`, JSON.stringify(await S(p)) === snap && await winOpen(p));
    await p.keyboard.press("Enter"); await p.waitForTimeout(400);
    st = await S(p);
    ok(`${a} -> ${z}: one step, ${boardIdOf(z)} (${sizeOf(z)}x${sizeOf(z)}), fresh board`, st.level === z && st.last === a && st.boardId === boardIdOf(z) && st.n === sizeOf(z) && st.lives === 3 && st.marks.length === 0 && st.faces.length === st.givens.length);
    ok(`${z}: heading, picker and focus updated`, (await p.textContent("#lv")) === "Level " + z && (await p.inputValue("#levelpick")) === String(z) && /^cell:/.test(await active(p)));
    ok(`${z}: saved as last ${a}, level ${z}`, (await saved(p)).last === a && (await saved(p)).level === z);
    ok(`${a}: no page errors`, p.errs.length === 0, p.errs.join(" | "));
    await p.context().close();
  }

  // ---------- 8. 599 -> 600 (Champion milestone, campaign continues) ----------
  const LAST = 100 + exp.levels.length;
  ok("campaign data has 1000 levels", LAST === 1000);
  const fin = () => p.evaluate(() => { const d = document.getElementById("bd-finale"); return !!(d && d.open); });
  const finTier = () => p.evaluate(() => (document.getElementById("bd-finale") || {}).dataset?.tier || "");
  p = await open(browser, fixture(598, 599));
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  ok("599: popup offers Next", await winOpen(p) && !(await p.isHidden("#winnext")));
  await p.click("#winnext"); await p.waitForTimeout(300);
  st = await S(p);
  ok("599 -> 600: Level 600 (" + boardIdOf(600) + ")", st.level === 600 && st.last === 599 && st.boardId === boardIdOf(600));
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  st = await S(p);
  ok("600 solved: last 600, Level 601 unlocked", st.last === 600 && st.level === 600 && (await saved(p)).last === 600 && (await p.evaluate(() => [...document.querySelectorAll("#levelpick option")].some(o => o.value === "601"))));
  ok("first clear of 600: the Champion finale opens (not the ordinary popup)", await fin() && (await finTier()) === "champion" && !(await winOpen(p)));
  ok("Champion finale: 'YOU DID IT!', '600 LEVELS. ONE LEGEND.', champion line", (await p.textContent("#bdfh")) === "YOU DID IT!" && /600 LEVELS\. ONE LEGEND\./.test(await p.textContent("#bd-finale")) && /YOU ARE THE ULTIMATE BOUCHEDOKU CHAMPION!/.test(await p.textContent("#bdfd")));
  ok("Champion finale: 'Continue to Level 601' focused; View board, Browse levels and View cosmetics offered", (await active(p)) === "bdfcontinue" && (await p.textContent("#bdfcontinue")) === "Continue to Level 601" && await p.isVisible("#bdfview") && await p.isVisible("#bdfbrowse") && await p.isVisible("#bdfcos"));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "qa-final.png") });
  await p.click("#bdfskip").catch(() => {});
  ok("finale: Skip animation stops the show and keeps the dialog", await fin() && !(await p.evaluate(() => document.getElementById("bd-finale").classList.contains("bd-playing"))));
  await p.dblclick("#bdfcontinue"); await p.waitForTimeout(450);
  st = await S(p);
  ok("Continue (even double-clicked) -> exactly Level 601 (" + boardIdOf(601) + "), fresh untouched board, progress 600", !(await fin()) && st.level === 601 && st.last === 600 && st.boardId === boardIdOf(601) && st.marks.length === 0 && st.lives === 3, JSON.stringify({ level: st.level, marks: st.marks }));
  ok("champion: 'Watch the Level 600 finale' button and champion badge shown", await p.isVisible(".bd-watch:not(.nova)") && await p.isVisible(".bd-champpill") && !(await p.isVisible(".bd-watch.nova")));
  await p.click(".bd-watch:not(.nova)"); await p.waitForTimeout(300);
  ok("Watch the 600 finale replays it without touching progress", await fin() && (await finTier()) === "champion" && (await saved(p)).last === 600 && (await S(p)).level === 601);
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  // Replaying 600 later is an ordinary 'complete again' clear with Next: no second finale.
  await p.selectOption("#levelpick", "600"); await p.waitForTimeout(150);
  await p.click("#clear"); await p.waitForTimeout(150);
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  ok("replaying 600: ordinary popup with Next level, no repeat finale, progress unchanged", await winOpen(p) && !(await fin()) && (await p.textContent("#winh")) === "Level complete!" && !(await p.isHidden("#winnext")) && (await saved(p)).last === 600);
  await p.keyboard.press("Escape");
  ok("600: no page errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- 8b. 999 -> 1000 and the Supernova finale ----------
  p = await open(browser, fixture(998, 999));
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  await p.click("#winnext"); await p.waitForTimeout(300);
  st = await S(p);
  ok("999 -> 1000: Level 1000 (" + boardIdOf(1000) + ")", st.level === 1000 && st.last === 999 && st.boardId === boardIdOf(1000));
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  st = await S(p);
  ok("1000 solved: last 1000, level stays 1000", st.last === 1000 && st.level === 1000 && (await saved(p)).last === 1000);
  ok("first clear of 1000: the Supernova finale opens", await fin() && (await finTier()) === "nova" && !(await winOpen(p)));
  ok("Supernova finale: '1,000 LEVELS CONQUERED!', 'YOU ARE THE SUPERNOVA SOVEREIGN!', 'THE ULTIMATE BOUCHEDOKU LEGEND.'", (await p.textContent("#bdfh")) === "1,000 LEVELS CONQUERED!" && /YOU ARE THE SUPERNOVA SOVEREIGN!/.test(await p.textContent("#bd-finale")) && (await p.textContent("#bdfd")) === "THE ULTIMATE BOUCHEDOKU LEGEND.");
  ok("Supernova finale: View completed board focused; Browse, Equip and Cosmetics offered; no continue/next action", (await active(p)) === "bdfview" && await p.isVisible("#bdfbrowse") && await p.isVisible("#bdfequip") && !(await p.isVisible("#bdfcontinue")) && !(await p.evaluate(() => [...document.querySelectorAll("#bd-finale button")].some(b => /next|continue/i.test(b.textContent)))));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, "qa-final-1000.png") });
  ok("no 'Level 1001' anywhere in the page", !(await p.evaluate(() => document.body.innerText.includes("1001"))));
  await p.click("#bdfequip");
  ok("Equip Supernova Sovereign equips it (and only the cosmetic key changes)", (await p.evaluate(() => BoucheCosmetics.prefs.skin)) === "nova" && (await saved(p)).last === 1000);
  await p.click("#bdfequip");
  ok("tap again unequips (back to the original face)", (await p.evaluate(() => BoucheCosmetics.prefs.skin)) === "original");
  await p.keyboard.press("Escape"); await p.waitForTimeout(250);
  st = await S(p);
  ok("final: Escape closes the finale, still on 1000, progress 1000", !(await fin()) && st.level === 1000 && st.last === 1000 && (await saved(p)).last === 1000);
  ok("final: under-board Next hidden, picker tops out at 1000", (await p.isHidden("#next")) && (await p.evaluate(() => Math.max(...[...document.querySelectorAll("#levelpick option")].map(o => +o.value)))) === 1000);
  await p.evaluate(() => nextLevel()); await p.waitForTimeout(100);
  ok("final: calling nextLevel() directly does nothing", (await S(p)).level === 1000);
  await p.evaluate(() => goLevel(1001)); await p.waitForTimeout(100);
  ok("final: goLevel(1001) does nothing (no Level 1001 can be opened)", (await S(p)).level === 1000);
  ok("sovereign: both finale replay buttons and the Sovereign badge shown", await p.isVisible(".bd-watch.nova") && await p.isVisible(".bd-watch:not(.nova)") && /Sovereign/.test(await p.textContent(".bd-champpill")));
  await p.click(".bd-watch.nova"); await p.waitForTimeout(300);
  ok("Watch the 1,000 finale replays it without touching progress", await fin() && (await finTier()) === "nova" && (await saved(p)).last === 1000);
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.click(".bd-watch:not(.nova)"); await p.waitForTimeout(300);
  ok("the original 600 finale is still replayable at 1000", await fin() && (await finTier()) === "champion" && !(await p.isVisible("#bdfcontinue")));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  await p.click("#clear"); await p.waitForTimeout(150);
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  ok("replaying 1000: ordinary 'Campaign complete!' popup, no repeat finale, progress unchanged", await winOpen(p) && !(await fin()) && (await p.textContent("#winh")) === "Campaign complete!" && (await p.isHidden("#winnext")) && (await saved(p)).last === 1000);
  await p.keyboard.press("Escape");
  ok("final: no page errors", p.errs.length === 0, p.errs.join(" | "));
  await p.context().close();

  // ---------- 9. earlier-level replay ----------
  p = await open(browser, fixture(10, 11));
  await p.selectOption("#levelpick", "3"); await p.waitForTimeout(200);
  st = await S(p);
  ok("replay: earlier level 3 opens, progress still 10", st.level === 3 && st.last === 10);
  { const last = await solveAllButLast(p); await cell(p, last).dblclick(); await p.waitForTimeout(300); }
  ok("replay: solving Level 3 again says 'complete again', progress unchanged", /complete again/.test(await p.textContent("#status")) && (await S(p)).last === 10);
  await p.click("#winstay"); await p.click("#clear"); await p.waitForTimeout(150);
  st = await S(p);
  ok("replay: Replay board starts a fresh attempt, progress unchanged", !st.done && st.lives === 3 && st.last === 10 && (await saved(p)).last === 10);
  await p.selectOption("#levelpick", "11"); await p.waitForTimeout(150);
  ok("replay: back to the frontier (Level 11) works", (await S(p)).level === 11);
  await p.context().close();

  // ---------- 10. retained campaign progress ----------
  const seed = fixture(240, 120, { attempts: { [boardIdOf(241)]: { tiles: [], base: 0, done: false, lives: 2, givens: [], wrongSquares: [] } } });
  p = await open(browser, seed);
  st = await S(p);
  ok("reload with a saved game: same level and last (120 / 240)", st.level === 120 && st.last === 240);
  const raw0 = await saved(p);
  await p.reload(); await p.waitForSelector(".cell"); await p.waitForTimeout(150);
  const raw1 = await saved(p);
  ok("reload keeps last, level and the other boards' attempts", raw1.last === 240 && raw1.level === 120 && raw1.attempts[boardIdOf(241)] && raw1.attempts[boardIdOf(241)].lives === 2);
  ok("save keys unchanged", Object.keys(raw1).sort().join() === "attempts,last,level,proofs,version" && raw1.version === raw0.version);
  await p.selectOption("#levelpick", "241"); await p.waitForTimeout(150);
  ok("Level 241 keeps its saved 2 lives (by board ID " + boardIdOf(241) + ")", (await S(p)).lives === 2);
  ok("picker offers exactly 1-241", (await p.evaluate(() => [...document.querySelectorAll("#levelpick option")].map(o => +o.value))).join() === Array.from({ length: 241 }, (_, i) => i + 1).join());
  await p.context().close();
  // A tampered/invalid save is clamped, not trusted
  p = await open(browser, fixture(9999, 9999));
  st = await S(p);
  ok("out-of-range save clamps to 1000/1000, no 1001", st.last === 1000 && st.level === 1000);
  await p.context().close();

  // ---------- 11. phone: double-tap = one placement; Next tap advances one ----------
  p = await open(browser, fixture(4, 5), { ...devices["iPhone 13"] });
  st = await S(p);
  const r5 = st.sol.find(i => !st.givens.includes(i));
  await cell(p, r5).tap(); await p.waitForTimeout(60); await cell(p, r5).tap(); await p.waitForTimeout(450);
  const st2 = await S(p);
  ok("phone: double-tap places exactly one face, no X left behind", st2.faces.length === st.faces.length + 1 && st2.marks.length === 0 && st2.lives === 3);
  { const last = await solveAllButLast(p); await cell(p, last).tap(); await p.waitForTimeout(60); await cell(p, last).tap(); await p.waitForTimeout(300); }
  if (await winOpen(p)) { await p.locator("#winnext").tap(); await p.waitForTimeout(450); }
  st = await S(p);
  ok("phone: one Next tap -> Level 6, new board untouched", st.level === 6 && st.lives === 3 && st.marks.length === 0 && st.faces.length === st.givens.length, JSON.stringify({ level: st.level, marks: st.marks }));
  await p.context().close();

  // ---------- optional: play the whole campaign, 1 -> 1000 (FULL=1) ----------
  if (process.env.FULL) {
    p = await open(browser, fixture(0, 1));
    const bad = [];
    for (let lv = 1; lv <= LAST; lv++) {
      st = await S(p);
      if (st.level !== lv || st.boardId !== boardIdOf(lv) || st.n !== sizeOf(lv) || st.lives !== 3 || st.marks.length) { bad.push(lv + ": wrong board/state " + JSON.stringify({ level: st.level, id: st.boardId })); break; }
      const last = await solveAllButLast(p);
      await cell(p, last).focus(); await p.keyboard.press("b");
      await p.waitForFunction(() => document.getElementById("win").open || (document.getElementById("bd-finale") || {}).open, null, { timeout: 5000 }).catch(() => bad.push(lv + ": no win popup"));
      const text = await p.textContent("#wintext");
      if (lv !== 600 && lv < LAST && text !== "Level " + lv + " cleared.") bad.push(lv + ": popup text " + text);
      if ((await S(p)).last !== lv) bad.push(lv + ": progress not " + lv);
      if (lv === 600) { if ((await p.textContent("#bdfcontinue")) !== "Continue to Level 601") bad.push("600: no Champion finale with Continue"); await p.keyboard.press("Enter"); await p.waitForTimeout(60); }
      else if (lv < LAST) { await p.keyboard.press("Enter"); await p.waitForTimeout(30); }
    }
    ok("FULL: all 1000 levels solved in order, each Next advanced exactly one level, Champion finale at 600, Supernova finale at 1000", !bad.length && (await p.textContent("#bdfh")) === "1,000 LEVELS CONQUERED!" && (await saved(p)).last === 1000, bad.slice(0, 5).join(" | "));
    ok("FULL: no page errors", p.errs.length === 0, p.errs.slice(0, 3).join(" | "));
    await p.context().close();
  }

  // ---------- 12. phone: the tap that ends a board must not also press a popup button ----------
  // Browsers follow a touch with a "click" at the same spot. When that tap opens a popup,
  // the click lands on whatever popup button is now under the finger.
  const center = r => [r.x + r.width / 2, r.y + r.height / 2];
  const inside = ([x, y], r) => x > r.x + 2 && x < r.x + r.width - 2 && y > r.y + 2 && y < r.y + r.height - 2;
  async function cellUnder(p, dialog, buttonIds, pick) {
    const rects = await p.evaluate(([d, ids]) => { const el = document.getElementById(d); el.showModal(); const r = ids.map(id => document.getElementById(id)).filter(b => !b.hidden).map(b => b.getBoundingClientRect().toJSON()); el.close(); return r; }, [dialog, buttonIds]);
    const cells = await p.evaluate(() => [...document.querySelectorAll(".cell")].map(c => c.getBoundingClientRect().toJSON()));
    return pick.find(i => rects.some(r => inside(center(cells[i]), r)));
  }
  let found = false;
  for (let lv = 2; lv <= 40 && !found; lv++) {
    p = await open(browser, fixture(lv - 1, lv), { ...devices["iPhone 13"] });
    st = await S(p);
    const todo = st.sol.filter(i => !st.givens.includes(i));
    const target = await cellUnder(p, "win", ["winnext", "winstay"], todo);
    if (target === undefined) { await p.context().close(); continue; }
    found = true;
    for (const i of todo.filter(i => i !== target)) { await cell(p, i).focus(); await p.keyboard.press("b"); }
    await cell(p, target).tap(); await p.waitForTimeout(60); await cell(p, target).tap(); await p.waitForTimeout(500);
    st = await S(p);
    ok(`phone ghost click (Level ${lv}, last face under a popup button): trophy popup stays open, still on Level ${lv}`, st.done && await winOpen(p) && st.level === lv, JSON.stringify({ open: await winOpen(p), level: st.level }));
    await p.context().close();
  }
  ok("found a level where the last tap sits under a trophy-popup button", found);
  found = false;
  for (let lv = 2; lv <= 40 && !found; lv++) {
    p = await open(browser, fixture(lv - 1, lv), { ...devices["iPhone 13"] });
    st = await S(p);
    const wr = wrongCells(st);
    const target = await cellUnder(p, "lose", ["loseretry", "losestay"], wr);
    if (target === undefined) { await p.context().close(); continue; }
    found = true;
    for (const i of wr.filter(i => i !== target).slice(0, 2)) { await cell(p, i).focus(); await p.keyboard.press("b"); }
    await cell(p, target).tap(); await p.waitForTimeout(60); await cell(p, target).tap(); await p.waitForTimeout(500);
    st = await S(p);
    ok(`phone ghost click (Level ${lv}, third miss under a popup button): out-of-lives popup stays open, board not reset`, st.lives === 0 && await lose(p) && st.wrong.length === 3, JSON.stringify({ open: await lose(p), lives: st.lives, wrong: st.wrong.length }));
    await p.context().close();
  }
  ok("found a level where the third miss sits under an out-of-lives button", found);

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
