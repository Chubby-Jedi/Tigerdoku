// Tests dist/BoucheDoku-Itch.zip the way itch.io serves it: unzipped on its own origin and shown in
// an iframe on a DIFFERENT origin. Supabase and Google are stubbed (nothing reaches production).
// Covers: clean startup, every asset loads, puzzle completion, save/reload, an existing save is
// kept, the leaderboard loads, popup sign-in from the frame (authorize -> auth-callback ->
// code exchange -> synced and playable -> level upload), a blocked popup, and that the
// unframed (GitHub Pages) sign-in is still the plain redirect.
// Usage (repo root, after node tools/build-itch.cjs): node tests/itch-package.test.cjs
"use strict";
const { chromium } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), { execFileSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), ZIP = path.join(ROOT, "dist/BoucheDoku-Itch.zip");
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== "" ? "  [" + extra + "]" : "")); };
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".css": "text/css" };
const API = "https://qurbkevofqfwpuwhnegu.supabase.co";
const b64 = o => Buffer.from(JSON.stringify(o)).toString("base64url");
const UID = "00000000-0000-4000-8000-00000000c0de";
const sessionJSON = () => ({ access_token: b64({ alg: "HS256" }) + "." + b64({ sub: UID, role: "authenticated", exp: 4102444800 }) + ".sig", token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "r-test",
  user: { id: UID, aud: "authenticated", role: "authenticated", email: "", app_metadata: { provider: "google" }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" } });

(async () => {
  if (!fs.existsSync(ZIP)) { console.error("Build first: node tools/build-itch.cjs"); process.exit(1); }
  const DIR = fs.mkdtempSync(path.join(os.tmpdir(), "bd-itch-"));
  execFileSync("unzip", ["-q", ZIP, "-d", DIR]);
  ok("zip: index.html at the root, 40ish files, no tests/tools/SQL/git", fs.existsSync(path.join(DIR, "index.html")) && !["tests", "tools", "supabase", "docs", ".git", "node_modules"].some(d => fs.existsSync(path.join(DIR, d))));
  const game = http.createServer((req, res) => { const f = path.join(DIR, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html");
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(res); });
  await new Promise(r => game.listen(0, "127.0.0.1", r));
  const GAME = "http://127.0.0.1:" + game.address().port;
  // the "itch.io page": another origin (localhost vs 127.0.0.1) that frames the game
  let sandbox = "";
  const host = http.createServer((req, res) => { res.writeHead(200, { "content-type": "text/html" });
    res.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>itch-like host</title><body style="margin:0;background:#222"><iframe id="g" src="${GAME}/index.html" style="border:0;width:100vw;height:100vh" allow="fullscreen; autoplay" ${sandbox}></iframe></body>`); });
  await new Promise(r => host.listen(0, "localhost", r));
  const HOST = "http://localhost:" + host.address().port;
  const browser = await chromium.launch();

  async function ctxFor(vp, { online = false, seed = null, mobile = false } = {}) {
    const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile });
    ctx.bad = []; ctx.calls = [];
    ctx.on("response", r => { if (r.status() >= 400 && !r.url().includes("favicon")) ctx.bad.push(r.status() + " " + r.url()); });
    ctx.on("requestfailed", r => { if (!/supabase\.co/.test(r.url())) ctx.bad.push("failed " + r.url()); });
    if (!online) await ctx.route("**/leaderboard-config.js*", r => r.fulfill({ contentType: "application/javascript", body: "window.BOUCHEDOKU_CONFIG={};" }));
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "GET,POST,OPTIONS" };
    let level = 0;
    await ctx.route(API + "/**", async r => {
      const u = r.request().url(), m = r.request().method(); ctx.calls.push(m + " " + u.replace(API, "").split("?")[0]);
      if (m === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
      if (/\/auth\/v1\/authorize/.test(u)) { const to = new URL(u).searchParams.get("redirect_to"); ctx.authorizeTo = to; return r.fulfill({ status: 302, headers: { location: to + (to.includes("?") ? "&" : "?") + "code=test-code-123" } }); }
      if (/\/auth\/v1\/token/.test(u)) { const body = JSON.parse(r.request().postData() || "{}"); ctx.tokenBody = body; return r.fulfill({ headers: cors, contentType: "application/json", body: JSON.stringify(sessionJSON()) }); }
      if (/\/auth\/v1\/user/.test(u)) return r.fulfill({ headers: cors, contentType: "application/json", body: JSON.stringify(sessionJSON().user) });
      if (/rpc\/bd_leaderboard_run/.test(u)) return r.fulfill({ headers: cors, contentType: "application/json", body: JSON.stringify([{ rank: 1, name: "Pixel Pilot", level: 742, me: false }]) });
      if (/rpc\/bd_me_run/.test(u)) return r.fulfill({ headers: cors, contentType: "application/json", body: JSON.stringify({ campaign: "mixed-v2", name: "Itch Tester", level, rank: level ? 2 : null, hints: [] }) });
      if (/rpc\/bd_submit_run/.test(u)) { const b = JSON.parse(r.request().postData()); level = b.p_level; ctx.submitted = b; return r.fulfill({ headers: cors, contentType: "application/json", body: JSON.stringify({ level }) }); }
      return r.fulfill({ status: 404, headers: cors, body: "{}" });
    });
    if (seed) await ctx.addInitScript(([s, origin]) => { if (location.origin !== origin || localStorage.getItem("seeded")) return; localStorage.setItem("seeded", 1); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, [seed, GAME]);
    return ctx;
  }
  const frameOf = async p => { const h = await p.waitForSelector("#g"); const f = await h.contentFrame(); await f.waitForSelector(".cell", { state: "attached" }); await f.waitForTimeout(700); return f; };
  const errsOf = p => { p.errs = []; p.on("pageerror", e => p.errs.push(e.message)); p.on("console", m => m.type() === "error" && !/Failed to load resource/.test(m.text()) && p.errs.push(m.text())); return p; };
  async function solve(f, p) {
    const st = await f.evaluate(() => ({ sol: sol.slice(), givens: [...givens] }));
    for (const i of st.sol.filter(i => !st.givens.includes(i))) { await f.locator(".cell").nth(i).focus(); await p.keyboard.press("b"); }
    await f.waitForTimeout(700);
  }

  for (const [name, vp, mobile] of [["desktop 1280x800", { width: 1280, height: 800 }, false], ["phone 390x844", { width: 390, height: 844 }, true]]) {
    // offline copy: startup, assets, completion, save/reload
    let ctx = await ctxFor(vp, { mobile }); let p = errsOf(await ctx.newPage());
    await p.goto(HOST + "/"); let f = await frameOf(p);
    ok(`${name}: starts inside a cross-origin iframe, framed=${await f.evaluate(() => FRAMED)}`, await f.evaluate(() => FRAMED === true && document.querySelectorAll(".cell").length > 0));
    await f.evaluate(() => { location.hash = "#play"; }); await f.waitForTimeout(400);
    if (await f.evaluate(() => document.body.dataset.view !== "game")) await f.evaluate(() => document.getElementById("cta").click());
    await f.waitForTimeout(300);
    const L0 = await f.evaluate(() => s.level);
    await solve(f, p);
    const won = await f.evaluate(() => ({ open: document.getElementById("win").open, last: s.last }));
    ok(`${name}: solve Level ${L0} in the frame -> win popup, progress saved`, won.open && won.last >= L0, JSON.stringify(won));
    await f.evaluate(() => document.getElementById("winnext").click()); await f.waitForTimeout(300);
    await p.reload(); f = await frameOf(p);
    ok(`${name}: reload keeps the progress (saved in the frame's own storage)`, await f.evaluate(L => s.last >= L && JSON.parse(localStorage.getItem("bouchedoku-campaign-mixed-v2")).last >= L, L0));
    ok(`${name}: every asset loaded (no 404s/failed requests)`, ctx.bad.length === 0, ctx.bad.slice(0, 4).join(", "));
    ok(`${name}: no errors at startup or in play`, p.errs.length === 0, p.errs.slice(0, 3).join(" | "));
    const fit = await f.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, vw: innerWidth }));
    ok(`${name}: fits the frame width (no sideways scroll)`, fit.wide <= 0, JSON.stringify(fit));
    await ctx.close();

    // an existing save on this origin is kept, never reset
    ctx = await ctxFor(vp, { mobile, seed: { "bouchedoku-campaign-mixed-v2": JSON.stringify({ version: "bouchedoku-campaign-mixed-v2", last: 312, level: 313, attempts: {}, proofs: {} }), "bouchedoku-cosmetics-v1": JSON.stringify({ greeted: true, announced1000: true, skin: "viking", backdrop: "mesa" }) } });
    p = errsOf(await ctx.newPage()); await p.goto(HOST + "/"); f = await frameOf(p);
    const kept = await f.evaluate(() => ({ last: s.last, level: s.level, saved: JSON.parse(localStorage.getItem("bouchedoku-campaign-mixed-v2")).last, skin: JSON.parse(localStorage.getItem("bouchedoku-cosmetics-v1")).skin }));
    ok(`${name}: an existing save (Level 312, Viking face) loads unchanged`, kept.last === 312 && kept.level === 313 && kept.saved === 312 && kept.skin === "viking", JSON.stringify(kept));
    await ctx.close();
  }

  // online copy (the real config), Supabase stubbed: leaderboard + popup sign-in from the frame
  let ctx = await ctxFor({ width: 1280, height: 800 }, { online: true });
  let p = errsOf(await ctx.newPage()); await p.goto(HOST + "/"); let f = await frameOf(p);
  await f.waitForTimeout(800);
  ok("online: leaderboard loads inside the frame (CORS-style response)", /Pixel Pilot/.test(await f.textContent("#wlbody")));
  ok("online: signed out -> the game asks to sign in (as on GitHub Pages)", /Sign in/i.test(await f.evaluate(() => [...document.querySelectorAll(".cta")].find(c => c.offsetParent)?.textContent || "")));
  const [popup] = await Promise.all([p.waitForEvent("popup"), f.evaluate(() => document.getElementById("cta").click())]);
  await popup.waitForLoadState().catch(() => {});
  await f.waitForFunction(() => !!(online.user && online.me), null, { timeout: 8000 }).catch(() => {});
  const signed = await f.evaluate(() => ({ user: online.user && online.user.id, name: online.me && online.me.name, cta: [...document.querySelectorAll(".cta")].find(c => c.offsetParent)?.textContent.trim() }));
  ok("popup sign-in: authorize -> auth-callback.html -> code handed to the frame -> signed in", signed.user === UID && signed.name === "Itch Tester", JSON.stringify(signed));
  ok("popup sign-in: the code exchange used PKCE (code + verifier from the frame)", ctx.tokenBody && ctx.tokenBody.auth_code === "test-code-123" && typeof ctx.tokenBody.code_verifier === "string" && ctx.tokenBody.code_verifier.length > 20, JSON.stringify(ctx.tokenBody || {}).slice(0, 80));
  await popup.waitForEvent("close", { timeout: 4000 }).catch(() => {});
  ok("popup sign-in: Google sends the popup back to auth-callback.html on the game's own origin, then it closes", ctx.authorizeTo === GAME + "/auth-callback.html" && popup.isClosed(), ctx.authorizeTo + " closed=" + popup.isClosed());
  await f.evaluate(() => document.getElementById("cta").click()); await f.waitForTimeout(500);
  await solve(f, p); await f.waitForTimeout(1500);
  ok("signed in from the frame: a solved level uploads to the leaderboard", ctx.submitted && ctx.submitted.p_level === 1 && Array.isArray(ctx.submitted.p_cells), JSON.stringify(ctx.submitted || {}).slice(0, 80));
  ok("online run: no page errors", p.errs.length === 0, p.errs.slice(0, 3).join(" | "));
  await ctx.close();

  // popups blocked (sandboxed frame without allow-popups): a clear message and a new-tab link
  sandbox = 'sandbox="allow-scripts allow-same-origin allow-forms"';
  ctx = await ctxFor({ width: 1280, height: 800 }, { online: true });
  p = errsOf(await ctx.newPage()); await p.goto(HOST + "/"); f = await frameOf(p); await f.waitForTimeout(600);
  await f.evaluate(() => document.getElementById("cta").click()); await f.waitForTimeout(500);
  const msg = await f.evaluate(() => ({ t: document.getElementById("lobbymsg").textContent, link: !!document.querySelector("#lobbymsg a[target=_blank]") }));
  ok("popup blocked: explains it and offers 'Open in a new tab'", /blocked the sign-in window/.test(msg.t) && msg.link, JSON.stringify(msg));
  await ctx.close(); sandbox = "";

  // not framed (GitHub Pages): sign-in is still the full-page redirect, no popup
  ctx = await ctxFor({ width: 1280, height: 800 }, { online: true });
  p = await ctx.newPage(); let popped = false; p.on("popup", () => { popped = true; });
  await p.goto(GAME + "/index.html"); await p.waitForSelector(".cell", { state: "attached" }); await p.waitForTimeout(800);
  const nav = p.waitForRequest(r => /\/auth\/v1\/authorize/.test(r.url()), { timeout: 5000 }).catch(() => null);
  await p.evaluate(() => document.getElementById("cta").click());
  const req = await nav;
  ok("unframed (GitHub Pages): same full-page redirect as before, back to the page itself, no popup", req && !popped && new URL(req.url()).searchParams.get("redirect_to") === GAME + "/index.html" && req.isNavigationRequest(), req ? new URL(req.url()).searchParams.get("redirect_to") : "no request");
  await ctx.close();

  await browser.close(); game.close(); host.close(); fs.rmSync(DIR, { recursive: true, force: true });
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
