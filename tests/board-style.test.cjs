// DESIGN RULE: NO REGION OUTLINES. The only lines on a BoucheDoku board are thin, uniform white
// grid lines between squares; regions are told apart by color alone. This test renders boards of
// every size and reads the real pixels on every line between two squares: a line may never be
// darker than the squares it separates (a dark region outline would be). It checks plain play,
// hover, face placement (region pulse), a level transition, a win, all effects modes, desktop and phone.
// Usage (repo root): node tests/board-style.test.cjs
"use strict";
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const MIXED = "bouchedoku-campaign-mixed-v2", COS = "bouchedoku-cosmetics-v1";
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

// Pick the first level of each size, plus Level 594.
const levels = [594];
for (let n = 5; n <= 12; n++) { for (let lv = 26; lv <= 600; lv++) if (sizeOf(lv) === n) { levels.push(lv); break; } }

// In the page: decode a screenshot of the grid and measure every edge between two plain squares.
function measureInPage([png, scale]) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
      const c = cv.getContext("2d"); c.drawImage(img, 0, 0);
      const px = (x, y) => { const d = c.getImageData(Math.round(x), Math.round(y), 1, 1).data; return 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]; };
      const gr = document.getElementById("grid").getBoundingClientRect();
      const cells = [...document.querySelectorAll("#grid .cell")];
      const N = Math.round(Math.sqrt(cells.length));
      const plain = i => !cells[i].children.length && !cells[i].classList.contains("given") && !cells[i].classList.contains("hot") && !cells[i].classList.contains("bad") && document.activeElement !== cells[i];
      const box = i => { const r = cells[i].getBoundingClientRect(); return { l: (r.left - gr.left) * scale, t: (r.top - gr.top) * scale, r: (r.right - gr.left) * scale, b: (r.bottom - gr.top) * scale }; };
      const inner = i => { const b = box(i); return px((b.l + b.r) / 2 + (b.r - b.l) * 0.3, (b.t + b.b) / 2 + (b.b - b.t) * 0.3); };
      const worst = { region: 999, same: 999 }, sameCount = [0, 0], darkest = [];
      for (let i = 0; i < cells.length; i++) for (const j of [(i % N < N - 1) ? i + 1 : -1, i + N < cells.length ? i + N : -1]) {
        if (j < 0 || !plain(i) || !plain(j)) continue;
        const a = box(i), z = box(j), horiz = j === i + 1;
        // Scan across the shared line at 3 points along it; keep the darkest pixel found.
        let low = 999;
        for (const f of [0.3, 0.5, 0.7]) for (let d = -3 * scale; d <= 3 * scale; d += 0.5) {
          const x = horiz ? a.r + d : a.l + (a.r - a.l) * f, y = horiz ? a.t + (a.b - a.t) * f : a.b + d;
          low = Math.min(low, px(x, y));
        }
        // How much darker than the darker of the two squares the line gets (negative = lighter).
        const margin = Math.min(inner(i), inner(j)) - low;
        const kind = cells[i].style.getPropertyValue("--c") === cells[j].style.getPropertyValue("--c") ? "same" : "region";
        worst[kind] = Math.min(worst[kind], -margin);
        sameCount[kind === "same" ? 0 : 1]++;
        if (margin > 12) darkest.push(kind + " " + i + "|" + j + " by " + margin.toFixed(0));
      }
      resolve({ worst, sameCount, darkest: darkest.slice(0, 5) });
    };
    img.src = "data:image/png;base64," + png;
  });
}

(async () => {
  const srv = await serve(); const BASE = "http://127.0.0.1:" + srv.address().port;
  const browser = await chromium.launch();
  async function open(lv, { phone = false, fx = "full" } = {}) {
    const ctx = await browser.newContext(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
    await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    await ctx.addInitScript(([l, f]) => { if (sessionStorage.s) return; sessionStorage.s = 1; localStorage.clear();
      localStorage.setItem("bouchedoku-campaign-mixed-v2", JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: Math.max(0, l - 1), level: l, attempts: {}, proofs: {} }));
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify({ greeted: true, seen: [], fx: f })); }, [lv, fx]);
    const p = await ctx.newPage(); await p.goto(BASE + "/index.html#play"); await p.waitForSelector(".cell"); await p.waitForTimeout(250);
    return p;
  }
  async function check(p, label) {
    const scale = await p.evaluate(() => devicePixelRatio);
    await p.mouse.move(0, 0);
    // Confetti and combo text float over the board for a moment; they aren't board lines, so they're
    // hidden while measuring. Everything on the board itself (cheering faces, pulses) stays in.
    await p.addStyleTag({ content: "#bd-sparks, .bd-combo { visibility: hidden !important; }" });
    const png = (await p.locator("#grid").screenshot({ animations: "allow" })).toString("base64");
    const r = await p.evaluate(measureInPage, [png, scale]);
    ok(`${label}: no line darker than the squares it separates (region edges checked: ${r.sameCount[1]})`, r.darkest.length === 0 && r.sameCount[1] > 0, r.darkest.join("; "));
    return r;
  }
  async function structure(p, label) {
    const s = await p.evaluate(() => {
      const cells = [...document.querySelectorAll("#grid .cell")];
      const widths = new Set(), colors = new Set();
      cells.forEach(c => { const cs = getComputedStyle(c);
        if (!c.classList.contains("lastc")) { widths.add(cs.borderRightWidth); colors.add(cs.borderRightColor); }
        if (!c.classList.contains("lastr")) { widths.add(cs.borderBottomWidth); colors.add(cs.borderBottomColor); }
        if (cs.borderLeftWidth !== "0px" || cs.borderTopWidth !== "0px") widths.add("extra"); });
      const strokes = [...document.querySelectorAll("#grid svg path, #grid svg line, #grid svg polyline, #grid svg rect")]
        .filter(e => !e.closest(".mark-icon, .wrong-badge, .bd-skin") && getComputedStyle(e).stroke !== "none" && getComputedStyle(e).strokeWidth !== "0px");
      return { widths: [...widths], colors: [...colors], strokes: strokes.length, regionLines: document.querySelectorAll("#grid .bd-regions .line, #grid .bd-regions .halo").length,
               radius: getComputedStyle(document.getElementById("grid")).borderTopLeftRadius };
    });
    ok(`${label}: every square has the same 1px white grid line`, s.widths.join() === "1px" && s.colors.length === 1 && /rgba\(255, 255, 255/.test(s.colors[0]), JSON.stringify(s));
    ok(`${label}: no stroked region-outline paths on the board`, s.strokes === 0 && s.regionLines === 0);
    ok(`${label}: rounded outer frame kept`, parseFloat(s.radius) >= 8, s.radius);
  }

  for (const lv of levels) {
    const p = await open(lv);
    const n = sizeOf(lv);
    await structure(p, `Level ${lv} (${n}x${n})`);
    await check(p, `Level ${lv} (${n}x${n}) at rest`);
    // Hover a square, then place a face (region pulse + pop + particles) and check mid-animation.
    await p.locator(".cell").nth(n + 1).hover();
    const st = await p.evaluate(() => ({ sol, g: [...givens] }));
    const f = st.sol.find(i => !st.g.includes(i));
    await p.locator(".cell").nth(f).focus(); await p.keyboard.press("b"); await p.waitForTimeout(220);
    await check(p, `Level ${lv} during face placement and region pulse`);
    await p.context().close();
  }
  // Level transition (board entrance sweep) and a win (faces cheer).
  {
    const p = await open(594);
    const st = await p.evaluate(() => ({ sol, g: [...givens] }));
    for (const i of st.sol.filter(i => !st.g.includes(i))) { await p.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
    await p.waitForTimeout(150);
    await p.keyboard.press("Escape"); await p.waitForTimeout(150);
    await check(p, "Level 594 just after a win");
    await p.selectOption("#levelpick", "593"); await p.waitForTimeout(120);
    await check(p, "Level 593 mid level transition");
    await p.context().close();
  }
  for (const fx of ["reduced", "off"]) { const p = await open(594, { fx }); await check(p, `Level 594 with effects ${fx}`); await p.context().close(); }
  for (const lv of [594, 2]) { const p = await open(lv, { phone: true }); await structure(p, `phone Level ${lv}`); await check(p, `phone Level ${lv}`); await p.context().close(); }

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
