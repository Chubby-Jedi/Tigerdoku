// DESIGN RULE: NO REGION OUTLINES. The only lines on a BoucheDoku board are thin, uniform white
// grid lines between squares; regions are told apart by color alone. This test renders boards of
// every size and reads the real pixels on every line between two squares: a line may never be
// darker than the squares it separates (a dark region outline would be). It checks plain play,
// hover, face placement (region pulse), a level transition, a win, all effects modes, desktop and phone.
// Floating notices and confetti aren't board lines, so they're hidden while measuring; a test
// fails loudly if any popup covers the board.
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

// Named levels, plus the first level of each size in the original 600 and in 601-1000.
const LAST = 100 + exp.levels.length;
const levels = [1, 202, 594, 600, 601, 750, 900, 1000].filter(l => l <= LAST);
for (const [from, to] of [[26, Math.min(600, LAST)], [601, LAST]]) for (let n = 5; n <= 12; n++) { for (let lv = from; lv <= to; lv++) if (sizeOf(lv) === n) { if (!levels.includes(lv)) levels.push(lv); break; } }

// In the page: decode a screenshot of the grid and measure every edge between two plain squares.
function measureInPage([png, scale, nearFaces]) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
      const c = cv.getContext("2d"); c.drawImage(img, 0, 0);
      const px = (x, y) => { const d = c.getImageData(Math.round(x), Math.round(y), 1, 1).data; return 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]; };
      const gr = document.getElementById("grid").getBoundingClientRect();
      const cells = [...document.querySelectorAll("#grid .cell")];
      const N = Math.round(Math.sqrt(cells.length));
      // A face mid-bounce (the ~0.5 s placement pop) briefly overlaps its neighbors' lines; that's the
      // allowed temporary effect, not an outline, so only those touching squares are skipped.
      const popping = new Set();
      cells.forEach((c, i) => { if (c.querySelector(".bd-pop") || (nearFaces && c.querySelector(".bd-face"))) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const r = ((i / N) | 0) + dr, k = (i % N) + dc; if (r >= 0 && r < N && k >= 0 && k < N) popping.add(r * N + k); } });
      const plain = i => !popping.has(i) && !cells[i].children.length && !cells[i].classList.contains("given") && !cells[i].classList.contains("hot") && !cells[i].classList.contains("bad") && document.activeElement !== cells[i];
      const box = i => { const r = cells[i].getBoundingClientRect(); return { l: (r.left - gr.left) * scale, t: (r.top - gr.top) * scale, r: (r.right - gr.left) * scale, b: (r.bottom - gr.top) * scale }; };
      const inner = i => { const b = box(i); return px((b.l + b.r) / 2 + (b.r - b.l) * 0.3, (b.t + b.b) / 2 + (b.b - b.t) * 0.3); };
      const worst = { region: 999, same: 999 }, sameCount = [0, 0], darkest = [];
      for (let i = 0; i < cells.length; i++) for (const j of [(i % N < N - 1) ? i + 1 : -1, i + N < cells.length ? i + N : -1]) {
        if (j < 0 || !plain(i) || !plain(j)) continue;
        const a = box(i), z = box(j), horiz = j === i + 1;
        // At 3 points along the shared line, compare the darkest pixel ON the line with the squares
        // right beside it at the same spot. An outline is darker than both sides; lighting that
        // varies across the board (entry shimmer, region pulse) affects line and sides alike.
        let margin = -999;
        for (const f of [0.3, 0.5, 0.7]) {
          let low = 999;
          for (let d = -2 * scale; d <= 2 * scale; d += 0.5) low = Math.min(low, horiz ? px(a.r + d, a.t + (a.b - a.t) * f) : px(a.l + (a.r - a.l) * f, a.b + d));
          const off = 5 * scale;
          const sideA = horiz ? px(a.r - off, a.t + (a.b - a.t) * f) : px(a.l + (a.r - a.l) * f, a.b - off);
          const sideZ = horiz ? px(a.r + off, a.t + (a.b - a.t) * f) : px(a.l + (a.r - a.l) * f, a.b + off);
          margin = Math.max(margin, Math.min(sideA, sideZ) - low);
        }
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
      localStorage.setItem("bouchedoku-cosmetics-v1", JSON.stringify({ greeted: true, announced1000: true, seen: [], fx: f })); }, [lv, fx]);
    const p = await ctx.newPage(); await p.goto(BASE + "/index.html#play"); await p.waitForSelector(".cell"); await p.waitForTimeout(250);
    return p;
  }
  async function check(p, label, nearFaces = false) {
    const scale = await p.evaluate(() => devicePixelRatio);
    await p.mouse.move(0, 0);
    // Confetti and combo text float over the board for a moment; they aren't board lines, so they're
    // hidden while measuring. Everything on the board itself (cheering faces, pulses) stays in.
    await p.addStyleTag({ content: "#bd-sparks, .bd-combo, .bd-toast { visibility: hidden !important; }" });
    if (await p.evaluate(() => !!document.querySelector("dialog[open]"))) throw Error(label + ": a popup is covering the board");
    const buf = await p.locator("#grid").screenshot({ animations: "allow" });
    if (process.env.DEBUG_SHOTS) fs.writeFileSync(path.join(process.env.DEBUG_SHOTS, label.replace(/[^a-z0-9]+/gi, "_") + ".png"), buf);
    const png = buf.toString("base64");
    const r = await p.evaluate(measureInPage, [png, scale, nearFaces]);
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
               radius: getComputedStyle(document.getElementById("grid")).borderTopLeftRadius, overlay: document.querySelectorAll("#grid .bd-regions, #grid > svg").length };
    });
    ok(`${label}: every square has the same 1px white grid line`, s.widths.join() === "1px" && s.colors.length === 1 && /rgba\(255, 255, 255/.test(s.colors[0]), JSON.stringify(s));
    ok(`${label}: no stroked region-outline paths and no region overlay on the board`, s.strokes === 0 && s.regionLines === 0 && s.overlay === 0);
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
    await check(p, `Level ${lv} during face placement and region pulse`, true);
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
  // Every face (the 8 new accessories included) stays inside its own square on the smallest
  // and largest tiles: nothing spills onto neighbors or past the board.
  for (const lv of [2, 1]) {
    const p = await open(lv);
    const n = sizeOf(lv);
    const st = await p.evaluate(() => ({ sol, g: [...givens] }));
    const f = st.sol.find(i => !st.g.includes(i));
    await p.locator(".cell").nth(f).focus(); await p.keyboard.press("b"); await p.waitForTimeout(700);
    const res = await p.evaluate(async i => {
      const out = [];
      for (const sk of BoucheCosmetics.SKINS) {
        BoucheCosmetics.set({ skin: sk.id, random: false });
        BoucheCosmetics.dress(document.querySelectorAll("#grid .cell")[i].querySelector("img"), sk);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const cell = document.querySelectorAll("#grid .cell")[i], c = cell.getBoundingClientRect(), tol = c.width * 0.04;
        let worst = 0;
        for (const el of cell.querySelectorAll(".bd-skin *")) { if (el.tagName === "defs" || el.closest("defs")) continue; const r = el.getBoundingClientRect(); if (!r.width && !r.height) continue;
          worst = Math.max(worst, c.left - r.left, r.right - c.right, c.top - r.top, r.bottom - c.bottom); }
        // Mid-animation, the face and every accessory layer must carry the identical transform.
        const parts = [...cell.querySelectorAll(":scope > .bd-face, :scope > .bd-skin")];
        parts.forEach(e => { e.classList.remove("bd-cheer"); void e.getBoundingClientRect(); e.classList.add("bd-cheer"); });
        await new Promise(r => setTimeout(r, 180));
        const tf = new Set(parts.map(e => getComputedStyle(e).transform));
        parts.forEach(e => e.classList.remove("bd-cheer"));
        out.push([sk.id, +(worst / c.width * 100).toFixed(1), worst <= tol && tf.size === 1, tf.size]);
      }
      return out;
    }, f);
    const bad = res.filter(r => !r[2]);
    ok(`${n}x${n} tiles: all ${res.length} faces stay inside their square, and move as one piece mid-animation`, bad.length === 0 && res.length === 41, bad.map(r => r[0] + " +" + r[1] + "% transforms:" + r[3]).join(", "));
    await p.context().close();
  }
  for (const fx of ["reduced", "off"]) { const p = await open(594, { fx }); await check(p, `Level 594 with effects ${fx}`); await p.context().close(); }
  for (const lv of [594, 2, 1000, 750].filter(l => l <= LAST)) { const p = await open(lv, { phone: true }); await structure(p, `phone Level ${lv}`); await check(p, `phone Level ${lv}`); await p.context().close(); }

  await browser.close(); srv.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
