// BoucheDoku visual effects. Listens to game events (BoucheFX.emit) and only decorates:
// it never changes tiles, lives, hints, progress or saves, never reveals a solution, and
// everything it adds is pointer-events:none (dialogs aside), so clicks and drags are untouched.
(() => {
  "use strict";
  const C = window.BoucheCosmetics, A = window.BoucheAudio || { play() {} };
  const NS = "http://www.w3.org/2000/svg";
  const $ = id => document.getElementById(id);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const RM = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false, addEventListener() {} };

  // ---------- state shared with bd-ui.js ----------
  const S = { level: 1, last: 0, LAST: 1000, theme: "", n: 0, g: [], buttons: [], grid: null, done: false, view: "welcome", combo: 0, perfectRun: true };
  const mode = () => (C.prefs.fx || (RM.matches ? "reduced" : "full"));
  const on = () => mode() !== "off";
  const full = () => mode() === "full";
  function applyMode() {
    const r = document.documentElement;
    r.dataset.fx = mode();
    r.classList.toggle("bd-patterns", !!C.prefs.patterns);
    ambient.update();
  }

  // ---------- particle canvas (one canvas, runs only while particles exist) ----------
  const fxc = (() => {
    const cv = document.createElement("canvas");
    cv.id = "bd-sparks"; cv.setAttribute("aria-hidden", "true");
    const canPop = typeof cv.showPopover === "function";
    if (canPop) cv.setAttribute("popover", "manual");
    let ctx = null, parts = [], raf = 0, lt = 0, w = 0, h = 0, dpr = 1;
    const MAX = 450;
    function mount() {
      if (!cv.isConnected) document.body.append(cv);
      if (canPop) { try { if (cv.matches(":popover-open")) cv.hidePopover(); cv.showPopover(); } catch {} }   // stay above open dialogs
    }
    function size() {
      dpr = Math.min(full() ? 2 : 1, window.devicePixelRatio || 1);
      w = innerWidth; h = innerHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function star(c, r) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); c.fill(); }
    function loop(t) {
      const dt = Math.min(0.05, lt ? (t - lt) / 1000 : 0.016); lt = t;
      ctx.clearRect(0, 0, w, h);
      for (let k = parts.length - 1; k >= 0; k--) {
        const p = parts[k];
        p.age += dt;
        if (p.age >= p.life || p.y > h + 40) { parts[k] = parts[parts.length - 1]; parts.pop(); continue; }
        if (p.age < 0) continue;
        p.vx *= p.drag; p.vy = p.vy * p.drag + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
        if (p.burst && p.age >= p.burst.at) { const b = p.burst; p.burst = null; p.life = 0; burst(p.x, p.y, b.opt); continue; }
        const a = Math.min(1, (p.life - p.age) / (p.life * 0.35));
        ctx.globalAlpha = a; ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.shape === "rect") ctx.fillRect(-p.s, -p.s * 0.45, p.s * 2, p.s * 0.9);
        else if (p.shape === "star") star(ctx, p.s);
        else if (p.shape === "trail") { ctx.fillRect(-p.s * 0.3, -p.s * 2, p.s * 0.6, p.s * 4); }
        else { ctx.beginPath(); ctx.arc(0, 0, p.s, 0, 6.283); ctx.fill(); }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      if (parts.length) raf = requestAnimationFrame(loop); else { raf = 0; lt = 0; ctx.clearRect(0, 0, w, h); }
    }
    function add(p) {
      if (!on()) return;
      if (!ctx || w !== innerWidth || h !== innerHeight) size();
      if (parts.length >= MAX) parts.splice(0, parts.length - MAX + 1);
      parts.push(Object.assign({ vx: 0, vy: 0, g: 600, drag: 0.985, rot: 0, spin: 0, age: 0, life: 1, s: 4, shape: "rect", color: "#fff" }, p));
      if (!raf) { mount(); raf = requestAnimationFrame(loop); }
    }
    function burst(x, y, { count = 14, colors = ["#ffd84a", "#fff"], speed = 260, shape = null, g = 500, life = 0.8, size = 4, spread = 6.283, dir = 0 } = {}) {
      if (!on()) return;
      const k = full() ? count : Math.ceil(count * 0.35);
      for (let i = 0; i < k; i++) {
        const a = dir - spread / 2 + Math.random() * spread, v = speed * rnd(0.35, 1);
        add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g, life: life * rnd(0.7, 1.15), s: size * rnd(0.6, 1.3), color: pick(colors),
              shape: shape || pick(["rect", "circle", "star"]), spin: rnd(-9, 9), rot: rnd(0, 6) });
      }
    }
    function rain(colors, count = 80, shapes = ["rect", "rect", "circle", "star"]) {
      if (!on()) return;
      if (!ctx || w !== innerWidth) size();
      const k = full() ? count : Math.ceil(count * 0.3);
      for (let i = 0; i < k; i++) add({ x: rnd(0, w), y: rnd(-80, -10), vx: rnd(-60, 60), vy: rnd(60, 220), g: 180, drag: 0.995, life: rnd(2.2, 3.6),
        s: rnd(3, 7), color: pick(colors), shape: pick(shapes), spin: rnd(-6, 6), age: -rnd(0, full() ? 0.9 : 0.2) });
    }
    function rocket(x, colors) {
      if (!on()) return;
      if (!ctx || w !== innerWidth) size();
      add({ x, y: h + 10, vx: rnd(-40, 40), vy: -rnd(h * 0.9, h * 1.25), g: 520, drag: 0.99, life: 4, s: 3, color: "#fff3c4", shape: "trail",
            burst: { at: rnd(0.75, 1.05), opt: { count: 46, colors, speed: 330, g: 260, life: 1.4, size: 3.2, shape: "circle" } } });
    }
    function clear() { parts = []; }
    window.addEventListener("resize", () => { if (ctx) size(); });
    return { burst, rain, rocket, clear, mount, count: () => parts.length };
  })();

  // ---------- ambient backgrounds ----------
  const THEMES = {
    "Peach Pop": "peach", "Pool Party": "pool", "Grape Soda": "grape", "Lemon Bar": "lemon", "Mint Chip": "mint",
    "Cherry Ice": "cherry", "Retro Arcade": "arcade", "Campfire": "campfire", "Electric Daydream": "electric", "Finale": "finale"
  };
  const ambient = (() => {
    let el = null, cur = "";
    function build() {
      el = document.createElement("div"); el.id = "bd-ambient"; el.setAttribute("aria-hidden", "true");
      // .bd-scenefx: three empty layers each illustrated scene animates in CSS (bd-scenes.css).
      el.innerHTML = '<div class="bd-glow a"></div><div class="bd-glow b"></div><div class="bd-floor"></div><div class="bd-scenefx"><b></b><b></b><b></b></div>';
      for (let k = 0; k < 22; k++) {
        const p = document.createElement("i");
        p.style.cssText = `--x:${rnd(0, 100).toFixed(1)}%;--y:${rnd(0, 100).toFixed(1)}%;--d:${rnd(9, 22).toFixed(1)}s;--dl:-${rnd(0, 22).toFixed(1)}s;--s:${rnd(0.5, 1.5).toFixed(2)};--sw:${rnd(-30, 30).toFixed(0)}px`;
        el.append(p);
      }
      document.body.prepend(el);
    }
    // Random unlocked backdrop: a new earned scene for each puzzle, never the same one twice in a
    // row, never a locked one (so Aurora Borealis only once it's earned).
    let rndKey = null, rndId = null;
    function randomScene() {
      const pool = C.BACKDROPS.filter(x => x.id !== "auto" && C.isEarned(x, S.last));
      if (!pool.length) return null;
      if (rndKey === S.level && pool.some(x => x.id === rndId)) return rndId;
      const opts = pool.length > 1 ? pool.filter(x => x.id !== rndId) : pool;
      rndKey = S.level; rndId = pick(opts).id;
      return rndId;
    }
    function chosen() {
      if (C.prefs.bgRandom) return randomScene();
      const bd = C.prefs.backdrop;
      return bd && bd !== "auto" && C.isEarned(C.BACKDROPS.find(x => x.id === bd) || { level: Infinity }, S.last) ? bd : null;
    }
    function update() {
      if (!el) build();
      const want = chosen() || THEMES[S.theme] || "peach";     // "Match the level" uses the level themes only
      if (want === cur) return;
      // Crossfade: the outgoing glow fades while the new one comes in.
      const [a, b] = el.querySelectorAll(".bd-glow");
      const showB = a.classList.contains("on");
      (showB ? b : a).dataset.t = want;
      (showB ? b : a).classList.add("on"); (showB ? a : b).classList.remove("on");
      el.dataset.t = want; cur = want;
    }
    return { update, current: () => cur };
  })();

  // ---------- board decorations ----------
  let layer = null, pending = [], cheerPending = false;
  function decorateBoard() {
    const { grid, n, g } = S;
    if (!grid) return;
    // DESIGN RULE: NO REGION OUTLINES. Regions are told apart by their colors alone; the only
    // lines on the board are the thin, uniform white grid lines between squares (index.html .cell).
    // Nothing is drawn over the board for regions: the completion pulse tints the region's own
    // squares (pulseRegion), so it can never leave a seam or edge line either.
    layer = document.createElement("div"); layer.className = "bd-layer"; layer.setAttribute("aria-hidden", "true");
    grid.append(layer);
    // Colorblind patterns (shown only when the option is on).
    S.buttons.forEach((b, i) => b.style.setProperty("--pat", "var(--pat" + (g[i] % 12) + ")"));
    if (on()) { grid.classList.remove("bd-enter"); void grid.offsetWidth; grid.classList.add("bd-enter"); }
  }
  const cellBox = i => { const b = S.buttons[i]; return b ? b.getBoundingClientRect() : null; };
  const center = i => { const r = cellBox(i); return r ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2, innerHeight / 2]; };
  function faceParts(btn) { return btn ? [...btn.querySelectorAll(":scope > .bd-face, :scope > .bd-skin")] : []; }
  function animFace(btn, cls, ms, delay = 0) {
    if (!on()) return;
    for (const el of faceParts(btn)) {
      el.classList.remove(cls); void el.getBoundingClientRect();
      if (delay) el.style.animationDelay = delay + "ms";
      el.classList.add(cls);
      setTimeout(() => { el.classList.remove(cls); el.style.animationDelay = ""; }, ms + delay + 40);
    }
  }
  function pulseRegion(reg) {
    if (!on()) return;
    const cells = S.buttons.filter((b, i) => S.g[i] === reg);
    cells.forEach(b => { b.classList.remove("bd-gold"); void b.offsetWidth; b.classList.add("bd-gold"); });
    setTimeout(() => cells.forEach(b => b.classList.remove("bd-gold")), 950);
  }
  function ripple(e) {
    if (!on() || !layer || !S.grid) return;
    const gr = S.grid.getBoundingClientRect();
    const r = document.createElement("span"); r.className = "bd-ripple";
    r.style.left = (e.clientX - gr.left) + "px"; r.style.top = (e.clientY - gr.top) + "px";
    r.style.setProperty("--r", (gr.width / S.n) * 1.1 + "px");
    layer.append(r); setTimeout(() => r.remove(), 560);
  }
  function bubble(i, text, cls = "") {
    if (!on() || !layer || !S.grid) return;
    const gr = S.grid.getBoundingClientRect(), r = cellBox(i); if (!r) return;
    const b = document.createElement("span"); b.className = "bd-bubble " + cls; b.textContent = text;
    b.style.left = (r.left - gr.left + r.width / 2) + "px"; b.style.top = (r.top - gr.top + r.height * 0.18) + "px";
    layer.append(b); setTimeout(() => b.remove(), 1300);
  }
  // A startled Bouche pops up over a rejected square, then vanishes. The square itself is untouched.
  function surprised(i) {
    if (!on() || !layer || !S.grid) return;
    const gr = S.grid.getBoundingClientRect(), r = cellBox(i); if (!r) return;
    const box = C.preview(currentSkin(), Math.round(r.width * 0.8));
    box.classList.add("bd-ghost");
    box.style.left = (r.left - gr.left + r.width / 2) + "px"; box.style.top = (r.top - gr.top + r.height / 2) + "px";
    layer.append(box); setTimeout(() => box.remove(), 820);
    bubble(i, pick(["?!", "!!", "Huh?", "Nope", "Oof"]), "bad");
  }
  const currentSkin = () => C.skinFor(S.level, S.last);
  function dressAll() {
    const sk = currentSkin();
    S.buttons.forEach(b => { const img = b.querySelector(":scope > img"); if (img) C.dress(img, sk); });
  }

  // ---------- idle life: an occasional tilt, bob or one-word reaction ----------
  let idleTimer = 0;
  function idleTick() {
    if (!full() || S.view !== "game" || document.hidden || S.done || document.querySelector("dialog[open]")) return;
    const faces = S.buttons.filter(b => b.querySelector(":scope > .bd-face"));
    if (!faces.length) return;
    const b = pick(faces);
    animFace(b, pick(["bd-tilt", "bd-bob", "bd-peek", "bd-tilt"]), 900);
    if (Math.random() < 0.22) bubble(S.buttons.indexOf(b), pick(["👀", "😎", "🤔", "✨", "💪", "🙂", "🧐"]));
  }
  function startIdle() { clearInterval(idleTimer); idleTimer = setInterval(idleTick, 4200); }

  // ---------- combos ----------
  // Phrases come from BoucheVariety (bd-variety.js): a shuffled bag of 54 lines, shown at
  // 2, 5 and 9 in a row, never on the placement that completes the board.
  const V = window.BoucheVariety || null;
  function comboText(text, tier) {
    if (!on() || !text) return;
    const fr = $("frame"); if (!fr) return;
    fr.querySelectorAll(".bd-combo").forEach(e => e.remove());      // never two banners at once
    const el = document.createElement("div"); el.className = "bd-combo t" + tier; el.setAttribute("aria-hidden", "true");
    el.textContent = text; fr.append(el);
    // Long phrases on a narrow phone: shrink to fit the board width instead of spilling off screen.
    const room = fr.clientWidth * 0.94, w = el.scrollWidth;
    if (w > room) el.style.fontSize = Math.max(14, parseFloat(getComputedStyle(el).fontSize) * room / w) + "px";
    setTimeout(() => el.remove(), 1150);
  }
  function onCorrect(i, final) {
    S.combo++;
    pulseRegion(S.g[i]);
    if (final) return;                    // the victory owns this moment: no burst, banner or chime
    const k = S.combo, [x, y] = center(i);
    const hot = ["#ffd84a", "#fff3b0", "#ffffff", "#ffb347"];
    fxc.burst(x, y, { count: 10 + Math.min(k, 6) * 5, colors: k >= 4 ? ["#ff6b3d", "#ffd84a", "#ff3df2", "#fff"] : hot, speed: 200 + k * 25, life: 0.7, size: 3.4, g: 380 });
    const text = V ? V.combo(k, false) : "";
    if (text) { const tier = Math.min(k, 5); comboText(text, tier); A.play("combo", tier); }
    else A.play("correct", 0);
  }

  // ---------- hearts ----------
  function hearts() { return $("hearts") ? [...$("hearts").children] : []; }
  function heartBreak(livesLeft) {
    const h = hearts()[livesLeft]; if (!h || !on()) return;
    h.classList.remove("bd-break"); void h.getBoundingClientRect(); h.classList.add("bd-break");
    setTimeout(() => h.classList.remove("bd-break"), 750);
    const r = h.getBoundingClientRect();
    fxc.burst(r.left + r.width / 2, r.top + r.height / 2, { count: 10, colors: ["#e50808", "#ff6b6b", "#5c0d0d"], speed: 160, shape: "rect", size: 3, g: 700, life: 0.7 });
  }
  function heartsRefill() { if (!on()) return; hearts().forEach((h, k) => { h.style.animationDelay = k * 90 + "ms"; h.classList.add("bd-refill"); setTimeout(() => { h.classList.remove("bd-refill"); h.style.animationDelay = ""; }, 700 + k * 90); }); }
  function heartsState(lives) { const hs = hearts(); hs.forEach((h, k) => h.classList.toggle("bd-last", lives === 1 && k === 0)); }

  // ---------- victory ----------
  const TIERS = {
    50: { id: "bronze", name: "Bronze", c: ["#e8a46f", "#9a5b2c", "#ffd9b5"], msg: ["Fifty boards. Your beard is officially seasoned.", "Bronze! The Bouche is mildly impressed."] },
    100: { id: "silver", name: "Silver", c: ["#eef2f7", "#8d99a8", "#c9d6e6"], msg: ["One hundred! You've earned the right to stroke your chin thoughtfully.", "Silver. Shiny. Like a freshly waxed scalp."] },
    150: { id: "neon", name: "Neon", c: ["#ff3df2", "#3df5ff", "#b6ff3d"], msg: ["150 and glowing. Turn it down, we can't see the regions.", "Neon tier! The arcade cabinet salutes you."] },
    200: { id: "gold", name: "Gold", c: ["#ffd84a", "#c58e14", "#fff3b0"], msg: ["Gold! Two hundred puzzles and zero haircuts.", "Two hundred. The Bouche has started a fan club. You're the only member."] },
    250: { id: "cosmic", name: "Cosmic", c: ["#8b5cf6", "#22d3ee", "#f0abfc"], msg: ["Cosmic! Somewhere a telescope just found your beard.", "250 levels. You're orbiting greatness."] },
    300: { id: "diamond", name: "Diamond", c: ["#bdf3ff", "#5ec8e8", "#ffffff"], msg: ["Diamond! Formed under pressure, like your column logic.", "300. Unbreakable. Mostly."] },
    350: { id: "fire", name: "Fire", c: ["#ff7a18", "#ff2d2d", "#ffd23f"], msg: ["350 and on fire. Please don't touch the regions.", "Fire tier! Someone get this player a fire extinguisher."] },
    400: { id: "royal", name: "Royal", c: ["#7c3aed", "#f2c230", "#d22f5a"], msg: ["Royal! Four hundred subjects bow to your placements.", "400. The crown fits suspiciously well."] },
    450: { id: "electric", name: "Electric", c: ["#fff35c", "#3d9bff", "#ffffff"], msg: ["450 volts of pure puzzle.", "Electric! The beard is now statically charged."] },
    500: { id: "legendary", name: "Legendary", c: ["#ff9f1c", "#ffd84a", "#ff3d6e"], msg: ["Five hundred. Bards are writing songs. They're mostly about the beard.", "Legendary! Tell your friends. They won't believe you."] },
    550: { id: "mythic", name: "Mythic", c: ["#34d399", "#a78bfa", "#f472b6"], msg: ["550. Scholars debate whether you are real.", "Mythic tier! Fifty more and they'll name a region after you."] }
  };
  // Beyond 600: milestone tiers for 650-950 (from the 1000-level expansion). 600 and 1000 get finales.
  Object.assign(TIERS, {
  "650": {
    "id": "racer",
    "name": "Turbo Racer",
    "msg": [
      "Pole position. No speed limit."
    ],
    "c": [
      "#ff5381",
      "#553799",
      "#fff6c4"
    ]
  },
  "700": {
    "id": "reef",
    "name": "Reef Diver",
    "msg": [
      "A pearl from the seventh sea."
    ],
    "c": [
      "#81f7ff",
      "#553799",
      "#fff6c4"
    ]
  },
  "750": {
    "id": "kitsune",
    "name": "Ember Fox",
    "msg": [
      "Two ears. Nine lives in spirit."
    ],
    "c": [
      "#ff844d",
      "#553799",
      "#fff6c4"
    ]
  },
  "800": {
    "id": "lunar",
    "name": "Moon Keeper",
    "msg": [
      "Keeper of the midnight orbit."
    ],
    "c": [
      "#a481ff",
      "#553799",
      "#fff6c4"
    ]
  },
  "850": {
    "id": "bloom",
    "name": "Lotus Sage",
    "msg": [
      "A rare bloom above the clouds."
    ],
    "c": [
      "#ff87bf",
      "#553799",
      "#fff6c4"
    ]
  },
  "900": {
    "id": "stormlord",
    "name": "Storm Lord",
    "msg": [
      "Thunder in both ears."
    ],
    "c": [
      "#5ad5ff",
      "#553799",
      "#fff6c4"
    ]
  },
  "950": {
    "id": "phoenix",
    "name": "Solar Phoenix",
    "msg": [
      "Born again in a blaze of gold."
    ],
    "c": [
      "#ff6741",
      "#553799",
      "#fff6c4"
    ]
  }
});
  const FLAIR = ["Bouche-tiful.", "The beard approves.", "Not a single face out of place.", "Regions: handled.", "Smooth as a fresh trim.",
    "Big brain energy.", "Chef's kiss.", "Clean sweep.", "That's how it's done.", "Another one for the trophy shelf.", "Neat. Very neat.", "The grid never stood a chance."];
  let winVariant = 0;
  function trophySVG(tier, label) {
    const [a, b, c] = tier.c, id = "bdg" + tier.id;
    return `<svg class="bd-trophy t-${tier.id}" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c}"/><stop offset=".45" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
      <g class="rays" stroke="${a}" stroke-width="5" stroke-linecap="round" opacity=".6">${Array.from({ length: 12 }, (_, k) => { const t = k * Math.PI / 6; return `<path d="M${100 + Math.cos(t) * 70} ${88 + Math.sin(t) * 70}L${100 + Math.cos(t) * 90} ${88 + Math.sin(t) * 90}"/>`; }).join("")}</g>
      <path d="M58 38h84v34c0 30-18 50-42 50S58 102 58 72Z" fill="url(#${id})" stroke="${b}" stroke-width="4"/>
      <path d="M58 48H38c0 26 10 36 26 38M142 48h20c0 26-10 36-26 38" fill="none" stroke="url(#${id})" stroke-width="9" stroke-linecap="round"/>
      <path d="M90 120h20v22H90z" fill="${b}"/><rect x="66" y="142" width="68" height="16" rx="4" fill="url(#${id})"/><rect x="56" y="156" width="88" height="18" rx="5" fill="${b}"/>
      <text x="100" y="${label.length > 2 ? 90 : 92}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="${label.length > 2 ? 30 : 34}" fill="${b}">${label}</text>
      <path class="shine" d="M70 44l14 0-22 64-8-10Z" fill="#fff" opacity=".45"/></svg>`;
  }
  // Code-drawn laurel wreath (two arcs of leaves, open at the top) for milestone and every-25 rewards.
  // Shown only with the redesign (CSS); tinted with the tier colour.
  function laurelSVG(color = "#ffd84a") {
    // Leaves along a circle (centre 100,100, radius 78) from just past the bottom up the side,
    // each turned to follow the arc; the right side mirrors the left.
    let leaves = "";
    for (let k = 0; k < 9; k++) {
      const phi = 102 + k * 17, rad = phi * Math.PI / 180;
      const x = 100 + 78 * Math.cos(rad), y = 100 + 78 * Math.sin(rad), rot = phi + 90 - 28;
      leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="12" ry="5" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
      leaves += `<ellipse cx="${(200 - x).toFixed(1)}" cy="${y.toFixed(1)}" rx="12" ry="5" transform="rotate(${180 - rot} ${(200 - x).toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return `<svg class="bd-x bd-wreath" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs><linearGradient id="bdlg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="#9a6a12"/></linearGradient></defs><g fill="url(#bdlg)" stroke="#5a3d08" stroke-width=".6" stroke-opacity=".5">${leaves}</g></svg>`;
  }
  // One celebration owner per win, in priority order: finale (handled by finale()), milestone
  // (trophy every 50), cosmetic unlock (the new face every 25), ordinary. Every reward stays in
  // the popup with its Equip button, but only the owner gets effects and a sound.
  let winTimers = [];
  const later = (fn, ms) => winTimers.push(setTimeout(fn, ms));
  function stopWinFx() { winTimers.forEach(clearTimeout); winTimers = []; fxc.clear(); }
  function decorateWin(d) {
    const dlg = $("win"); if (!dlg) return;
    if (!dlg._bdClose) { dlg._bdClose = true; dlg.addEventListener("close", stopWinFx); }   // dismissing clears it all
    stopWinFx();
    // Remove last time's extras.
    dlg.querySelectorAll(".bd-x").forEach(e => e.remove());
    dlg.classList.remove("bd-milestone", "bd-flawless", "bd-faceowner"); dlg.className = dlg.className.replace(/\bt-\S+/g, "").trim();
    const img = dlg.querySelector("img");
    const tier = d.fresh ? TIERS[d.level] : null;
    const newly = d.fresh ? [...C.SKINS, ...C.BACKDROPS].filter(x => x.level > d.prevLast && x.level <= d.last && x.level > 0) : [];
    const sk2 = newly.find(x => C.SKINS.includes(x)), bgs = newly.filter(x => C.BACKDROPS.includes(x));
    const owner = tier ? "milestone" : sk2 ? "unlock" : "ordinary";
    winVariant = (winVariant + 1 + ((Math.random() * 3) | 0)) % 4;
    // Focal point: the tier trophy (milestone), the new face (unlock) or the usual trophy (ordinary).
    if (img) { img.hidden = owner !== "ordinary"; img.className = on() ? "bd-tro-" + winVariant : ""; }
    const head = $("winh");
    if (tier) {
      dlg.classList.add("bd-milestone", "t-" + tier.id);
      head.insertAdjacentHTML("beforebegin", `<div class="bd-x bd-tierwrap">${laurelSVG(tier.c[0])}${trophySVG(tier, String(d.level))}<p class="bd-tier">${tier.name} celebration</p></div>`);
    }
    if (owner === "unlock") dlg.classList.add("bd-faceowner");
    // One caption only: skip the flair line if the unlocked face's own line says the same thing.
    const caption = tier ? pick(tier.msg) : pick(FLAIR);
    const flair = document.createElement("p"); flair.className = "bd-x bd-flair";
    flair.textContent = caption;
    flair.hidden = !!(sk2 && sk2.blurb && sk2.blurb.trim().toLowerCase() === caption.trim().toLowerCase());
    $("wintext").after(flair);
    if (d.flawless) {
      dlg.classList.add("bd-flawless");
      flair.insertAdjacentHTML("beforebegin", '<p class="bd-x bd-flaw" aria-label="Flawless: no mistakes on this board">FLAWLESS!</p>');
    }
    // Face parade on ordinary wins only.
    const parade = document.createElement("div"); parade.className = "bd-x bd-parade"; parade.setAttribute("aria-hidden", "true");
    const sk = currentSkin();
    for (let k = 0; k < Math.min(5, Math.max(3, S.n >> 1)); k++) { const p = C.preview(sk, 34); p.style.animationDelay = k * 90 + "ms"; parade.append(p); }
    parade.hidden = owner !== "ordinary";
    flair.after(parade);
    // A new backdrop on its own is a small note: heads stay the headline reward.
    if (bgs.length && !sk2) {
      const note = document.createElement("div"); note.className = "bd-x bd-bgnote";
      const sw = document.createElement("span"); sw.className = "bd-swatch"; sw.dataset.t = bgs[0].id; sw.setAttribute("aria-hidden", "true");
      const txt = document.createElement("span"); txt.textContent = "New backdrop: " + bgs.map(x => x.name).join(" + ");
      const eq = document.createElement("button"); eq.type = "button"; eq.className = "bd-bgnote-eq"; eq.textContent = "Use it";
      eq.setAttribute("aria-label", "Use the " + bgs[0].name + " backdrop");
      eq.onclick = () => { C.set({ backdrop: bgs[0].id, bgRandom: false }); eq.textContent = "In use ✓"; eq.disabled = true; A.play("pop"); };
      note.append(sw, txt, eq);
      parade.after(note);
      markSeen(bgs.map(x => x.id));
    }
    // Rewards earned by THIS fresh clear: always shown, with Equip now.
    if (sk2) {
      const box = document.createElement("div"); box.className = "bd-x bd-unlock";
      if (sk2) box.classList.add("bd-newface");
      if (sk2 && owner === "milestone") box.classList.add("bd-compact");          // the trophy leads; the face rides along
      const h = document.createElement("p"); h.className = "bd-ul-h";
      h.textContent = sk2 ? "NEW FACE UNLOCKED!" : "UNLOCKED!";
      box.append(h);
      if (sk2) { const pv = C.preview(sk2, owner === "unlock" ? 132 : 72); pv.classList.add("bd-ul-face"); if (owner === "unlock") pv.insertAdjacentHTML("afterbegin", laurelSVG()); box.append(pv); }
      const t = document.createElement("div"); t.className = "bd-ul-text";
      const names = document.createElement("p"); names.className = "bd-ul-n"; names.textContent = (sk2 ? [sk2] : bgs).map(x => x.name).join(" + ");
      t.append(names);
      if (sk2) { const bl = document.createElement("p"); bl.className = "bd-ul-b"; bl.textContent = sk2.blurb; t.append(bl); }
      if (sk2 && bgs.length) { const extra = document.createElement("p"); extra.className = "bd-ul-b"; extra.textContent = "+ " + bgs.map(x => x.name).join(" + ") + " backdrop"; t.append(extra); }
      box.append(t);
      if (sk2) {
        const eq = document.createElement("button"); eq.type = "button"; eq.className = "bd-equip"; eq.textContent = "Equip now";
        eq.onclick = () => { C.set({ skin: sk2.id, random: false }); eq.textContent = "Equipped ✓"; eq.disabled = true; dressAll(); A.play("pop"); };
        box.append(eq);
      }
      parade.after(box);
      if (newly.some(x => x.level > 600)) box.classList.add("bd-legend");
      markSeen(newly.map(x => x.id));
    }
    // Effects and sound: the owner's only.
    fxc.mount();
    if (owner === "milestone") {
      const cols = tier.c.concat(["#ffffff"]);
      fxc.rain(cols, 150, tier.id === "diamond" || tier.id === "electric" ? ["star", "star", "rect"] : ["rect", "rect", "circle", "star"]);
      if (full()) [0.25, 0.5, 0.75].forEach((f, k) => later(() => fxc.rocket(innerWidth * f, cols), 300 + k * 350));
      A.play("milestone", Object.keys(TIERS).indexOf(String(d.level)));
    } else if (owner === "unlock") {
      const legend = sk2.level > 600;
      later(() => { const pv = dlg.querySelector(".bd-ul-face"); if (!pv || !dlg.open) return; const r = pv.getBoundingClientRect();
        fxc.burst(r.left + r.width / 2, r.top + r.height / 2, { count: legend ? 40 : 28, colors: ["#fff6c4", "#ffd84a", "#7df9ff", "#ff9ae8"], speed: legend ? 320 : 250, shape: "star", size: legend ? 5 : 4, g: 160, life: 1.1 }); }, 600);
      // every-25 reward: a gold star shower and, in Full effects, two fireworks
      later(() => { if (dlg.open) fxc.rain(["#ffd84a", "#fff6c4", "#ffb347", "#ffffff"], legend ? 90 : 60, ["star", "star", "circle"]); }, 250);
      if (full()) [0.28, 0.72].forEach((f, k) => later(() => { if (dlg.open) fxc.rocket(innerWidth * f, ["#ffd84a", "#fff6c4", "#ff9ae8", "#7df9ff"]); }, 700 + k * 420));
      A.play("unlock");
    } else {
      // Ordinary win: one varied effect from BoucheVariety, centred on the visible trophy.
      const cols = ["#ffd84a", "#7df9ff", "#ff7ab6", "#b6ff7a", "#ffffff", "#ffb347"];
      requestAnimationFrame(() => {
        if (!dlg.open) return;
        const r = (img && !img.hidden ? img : dlg).getBoundingClientRect();
        const x = r.left + r.width / 2, y = r.top + r.height / 2;
        if (V) dlg.dataset.winfx = V.win(fxc, x, y, cols, mode());
        else if (on()) fxc.rain(cols, d.flawless ? 90 : 55);
      });
      A.play("win", winVariant);
    }
    dlg.dataset.owner = owner;
    cheerPending = true;
  }

  // ---------- finales: Champion (Level 600) and Supernova Sovereign (Level 1000) ----------
  // Which finale (if any) a FIRST clear of this level earns. Replays never trigger one.
  function finaleTier(level, LAST) {
    if (level === LAST && LAST >= 1000) return "nova";
    if (level === 600 || level === LAST) return "champion";
    return null;
  }
  function novaTrophySVG() {
    return `<svg class="bd-trophy t-nova" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><defs>
      <linearGradient id="bdgnova" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6c4"/><stop offset=".35" stop-color="#ffd84a"/><stop offset="1" stop-color="#b8860b"/></linearGradient>
      <radialGradient id="bdgcosmos" cx=".45" cy=".35" r=".8"><stop offset="0" stop-color="#ff9ae8"/><stop offset=".35" stop-color="#7c5cff"/><stop offset=".75" stop-color="#2a1a6e"/><stop offset="1" stop-color="#120a33"/></radialGradient></defs>
      <g class="rays" stroke="#ffd84a" stroke-width="4" stroke-linecap="round" opacity=".7">${Array.from({ length: 16 }, (_, k) => { const t = k * Math.PI / 8; return `<path d="M${100 + Math.cos(t) * 74} ${86 + Math.sin(t) * 74}L${100 + Math.cos(t) * 94} ${86 + Math.sin(t) * 94}"/>`; }).join("")}</g>
      <ellipse class="orbit" cx="100" cy="80" rx="88" ry="22" fill="none" stroke="#7df9ff" stroke-width="2.5" stroke-dasharray="6 8" opacity=".8"/>
      <path d="M56 34h88v36c0 32-19 52-44 52S56 102 56 70Z" fill="url(#bdgcosmos)" stroke="url(#bdgnova)" stroke-width="6"/>
      <path d="M56 46H34c0 28 11 38 28 40M144 46h22c0 28-11 38-28 40" fill="none" stroke="url(#bdgnova)" stroke-width="9" stroke-linecap="round"/>
      <circle cx="80" cy="56" r="2.2" fill="#fff"/><circle cx="118" cy="48" r="1.6" fill="#fff"/><circle cx="104" cy="96" r="1.8" fill="#fff"/><circle cx="126" cy="78" r="1.4" fill="#fff"/>
      <path d="M100 52l5 11 12 2-9 8 2 12-10-6-10 6 2-12-9-8 12-2Z" fill="#fff6c4" opacity=".95"/>
      <path d="M89 120h22v22H89z" fill="#b8860b"/><rect x="62" y="142" width="76" height="16" rx="4" fill="url(#bdgnova)"/><rect x="50" y="156" width="100" height="20" rx="6" fill="#2a1a6e" stroke="url(#bdgnova)" stroke-width="3"/>
      <text x="100" y="171" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="15" fill="#ffd84a">1000</text>
      <path class="shine" d="M68 40l14 0-22 64-8-10Z" fill="#fff" opacity=".4"/></svg>`;
  }
  const FINALES = {
    champion: { face: "champion", trophy: () => trophySVG({ id: "ultimate", c: ["#ffd84a", "#a87412", "#fff6c4"] }, "600"),
      h: "YOU DID IT!", sub: "600 LEVELS. ONE LEGEND.", desc: "YOU ARE THE ULTIMATE BOUCHEDOKU CHAMPION!",
      badge: "Champion badge earned · Ultimate Champion Bouche unlocked", sound: "finale",
      colors: ["#ffd84a", "#fff6c4", "#ffb000", "#ffffff", "#ff7ab6", "#7df9ff"], rockets: 9, rain: 170, ms: 6200 },
    nova: { face: "nova", trophy: novaTrophySVG,
      h: "1,000 LEVELS CONQUERED!", sub: "YOU ARE THE SUPERNOVA SOVEREIGN!", desc: "THE ULTIMATE BOUCHEDOKU LEGEND.",
      badge: "Sovereign badge earned · Supernova Sovereign Bouche unlocked", sound: "nova",
      colors: ["#ffd84a", "#fff6c4", "#b388ff", "#7df9ff", "#ff9ae8", "#ffffff"], rockets: 16, rain: 260, ms: 8500 }
  };
  let finaleDlg = null, finaleTimers = [];
  function finale({ tier = "champion", fresh = true, onBrowse, onCollection, onContinue, nextLevel = 0, back } = {}) {
    const F = FINALES[tier] || FINALES.champion;
    stopFinale();
    if (!finaleDlg) {
      finaleDlg = document.createElement("dialog");
      finaleDlg.id = "bd-finale";
      finaleDlg.setAttribute("aria-labelledby", "bdfh"); finaleDlg.setAttribute("aria-describedby", "bdfd");
      document.body.append(finaleDlg);
      finaleDlg.addEventListener("cancel", e => { e.preventDefault(); stopFinale(); finaleDlg.close(); });
      finaleDlg.addEventListener("close", () => { stopFinale(); const to = finaleDlg._back; if (to && to.isConnected) to.focus({ preventScroll: true }); });
      finaleDlg.addEventListener("keydown", e => {
        if (e.key !== "Tab") return;
        const f = [...finaleDlg.querySelectorAll("button")].filter(x => !x.hidden && !x.disabled);
        const i = f.indexOf(document.activeElement); e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      });
    }
    if (finaleDlg.open) finaleDlg.close();
    finaleDlg.className = "win bd-finale" + (tier === "nova" ? " bd-nova" : "");
    finaleDlg.dataset.tier = tier;
    const cont = onContinue && nextLevel;
    finaleDlg.innerHTML = `<button type="button" class="bd-skip" id="bdfskip">Skip animation</button>
      <div class="bd-fstage" aria-hidden="true">${F.trophy()}<span class="bd-fface"></span></div>
      <h2 id="bdfh" class="bd-goldtxt">${F.h}</h2>
      <p class="bd-fsub">${F.sub}</p>
      <p id="bdfd" class="bd-fdesc">${F.desc}</p>
      <div class="bd-champ"><svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 3l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" fill="#ffd84a" stroke="#a87412" stroke-width="2"/></svg><span></span></div>
      <div class="btns">
        ${cont ? `<button type="button" class="primary" id="bdfcontinue">Continue to Level ${nextLevel}</button>` : ""}
        <button type="button" class="${cont ? "secondary" : "primary"}" id="bdfview">${fresh ? "View completed board" : "Close"}</button>
        <button type="button" class="secondary" id="bdfbrowse">Browse levels</button>
        ${tier === "nova" ? `<button type="button" class="secondary" id="bdfequip">Equip Supernova Sovereign</button>` : ""}
        <button type="button" class="secondary" id="bdfcos">View cosmetics</button></div>`;
    finaleDlg.querySelector(".bd-champ span").textContent = F.badge;
    const face = C.SKINS.find(s => s.id === F.face) || C.SKINS[0];
    finaleDlg.querySelector(".bd-fface").append(C.preview(face, tier === "nova" ? 104 : 92));
    finaleDlg._back = back || null;
    const close = () => { stopFinale(); finaleDlg.close(); };
    const $f = id => finaleDlg.querySelector("#" + id);
    $f("bdfskip").onclick = () => { stopFinale(); ($f("bdfcontinue") || $f("bdfview")).focus(); };
    $f("bdfview").onclick = close;
    $f("bdfbrowse").onclick = () => { close(); (onBrowse || (() => {}))(); };
    $f("bdfcos").onclick = () => { close(); (onCollection || (() => {}))(); };
    if (cont) $f("bdfcontinue").onclick = () => { finaleDlg._back = null; close(); onContinue(); };
    const eq = $f("bdfequip");
    if (eq) {
      const sync = () => { const on = C.prefs.skin === "nova" && !C.prefs.random; eq.textContent = on ? "Equipped ✓ (tap to unequip)" : "Equip Supernova Sovereign"; eq.setAttribute("aria-pressed", on ? "true" : "false"); };
      eq.onclick = () => { const on = C.prefs.skin === "nova" && !C.prefs.random; C.set(on ? { skin: "original" } : { skin: "nova", random: false }); sync(); dressAll(); A.play(on ? "pop" : "unlock"); };
      sync();
    }
    document.querySelectorAll("dialog[open]").forEach(x => { if (x !== finaleDlg) x.close(); });
    finaleDlg.classList.toggle("bd-playing", on());
    $f("bdfskip").hidden = !on();
    finaleDlg.showModal();
    ($f("bdfcontinue") || $f("bdfview")).focus({ preventScroll: true });
    if (fresh) markSeen(tier === "nova" ? ["nova", ...C.earned(C.SKINS, S.last).map(x => x.id)] : ["champion", ...C.earned(C.SKINS, S.last).map(x => x.id), ...C.earned(C.BACKDROPS, S.last).map(x => x.id)]);
    if (fresh && S.LAST > 600) C.set({ announced1000: true });     // the finale already shows the way on
    fxc.mount();
    fxc.rain(F.colors, F.rain, tier === "nova" ? ["star", "star", "rect", "circle"] : ["rect", "star", "rect", "circle"]);
    if (on()) {
      const shots = full() ? F.rockets : 2;
      const sets = tier === "nova" ? [F.colors, ["#b388ff", "#7df9ff", "#fff"], ["#ffd84a", "#ff9ae8", "#fff"], ["#7df9ff", "#ffd84a"]] : [F.colors, ["#ff3d6e", "#ffd84a", "#fff"], ["#7df9ff", "#b388ff", "#fff"]];
      for (let k = 0; k < shots; k++) finaleTimers.push(setTimeout(() => fxc.rocket(rnd(0.12, 0.88) * innerWidth, pick(sets)), 250 + k * (tier === "nova" ? 430 : 520)));
      if (tier === "nova" && full()) for (let k = 0; k < 3; k++) finaleTimers.push(setTimeout(() => fxc.rain(F.colors, 70, ["star"]), 2600 + k * 1800));
      finaleTimers.push(setTimeout(() => finaleDlg.classList.remove("bd-playing"), full() ? F.ms : 1500));
    }
    A.play(F.sound);
  }

  // ---------- "THE ADVENTURE CONTINUES!" (shown once to players who'd already reached 600) ----------
  let annDlg = null;
  function announce({ onContinue, nextLevel = 601 } = {}) {
    if (!annDlg) {
      annDlg = document.createElement("dialog");
      annDlg.id = "bd-announce"; annDlg.className = "win bd-announce";
      annDlg.setAttribute("aria-labelledby", "bdah"); annDlg.setAttribute("aria-describedby", "bdad");
      document.body.append(annDlg);
      annDlg.addEventListener("keydown", e => {
        if (e.key !== "Tab") return;
        const f = [...annDlg.querySelectorAll("button")]; const i = f.indexOf(document.activeElement); e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      });
    }
    annDlg.innerHTML = `<h2 id="bdah" class="bd-goldtxt">THE ADVENTURE CONTINUES!</h2>
      <div id="bdad"><p class="bd-fsub">400 NEW PUZZLES</p><p class="bd-fsub">${C.SKINS.filter(x => x.level > 600).length} NEW LEGENDARY REWARDS</p><p class="bd-fdesc">CAN YOU REACH LEVEL 1,000?</p></div>
      <div class="bd-annfaces" aria-hidden="true"></div>
      <p class="bd-annnote">Your progress, Champion badge and every reward you've earned are exactly where you left them.</p>
      <div class="btns"><button type="button" class="primary" id="bdacont">Continue to Level ${nextLevel}</button><button type="button" class="secondary" id="bdalater">Not now</button></div>`;
    const faces = annDlg.querySelector(".bd-annfaces");
    C.SKINS.filter(x => x.level > 600).forEach((x, k) => { const p = C.preview(x, 44, !C.isEarned(x, S.last)); p.style.animationDelay = k * 70 + "ms"; p.title = x.name + " · Level " + x.level; faces.append(p); });
    annDlg.querySelector("#bdacont").onclick = () => { annDlg.close(); (onContinue || (() => {}))(); };
    annDlg.querySelector("#bdalater").onclick = () => annDlg.close();
    C.set({ announced1000: true });
    document.querySelectorAll("dialog[open]").forEach(x => x.close());
    annDlg.showModal(); annDlg.querySelector("#bdacont").focus({ preventScroll: true });
    fxc.mount(); fxc.rain(["#ffd84a", "#b388ff", "#7df9ff", "#fff"], 90, ["star", "rect"]);
    A.play("unlock");
  }
  function stopFinale() { finaleTimers.forEach(clearTimeout); finaleTimers = []; fxc.clear(); if (finaleDlg) finaleDlg.classList.remove("bd-playing"); }

  // ---------- seen cosmetics (no duplicate reveals) ----------
  function markSeen(ids) { const s = new Set(C.prefs.seen); let ch = false; ids.forEach(id => { if (!s.has(id)) { s.add(id); ch = true; } }); if (ch) C.set({ seen: [...s] }); }

  // ---------- event router ----------
  const handlers = {
    boot(d) { S.LAST = d.LAST || 1000; S.last = d.last | 0; applyMode(); startIdle(); },
    progress(d) { const prev = S.last; S.last = d.last | 0; S.LAST = d.LAST || S.LAST; if (S.last !== prev) ambient.update(); if (window.BoucheUI) BoucheUI.progress(d); },
    view(d) { S.view = d.view; if (d.view !== "game" && finaleDlg && finaleDlg.open) finaleDlg.close(); if (window.BoucheUI && BoucheUI.view) BoucheUI.view(d); },
    board(d) {
      Object.assign(S, { level: d.level, theme: d.theme, n: d.n, g: d.g, buttons: d.buttons, grid: d.grid, done: d.done, combo: 0 });
      pending = []; cheerPending = false;
      document.querySelectorAll(".bd-combo").forEach(e => e.remove());
      decorateBoard(); ambient.update();
      if (window.BoucheUI) BoucheUI.board(d);
    },
    pointer(d) { ripple(d.e); },
    correct(d) { pending.push(["pop", d.i]); onCorrect(d.i, !!d.final); },
    mark(d) { pending.push(["mark", d.i]); if (!d.drag) A.play("mark"); },
    wrong(d) { S.combo = 0; pending.push(["flinch"]); heartBreak(d.lives); surprised(d.i); A.play("wrong"); },
    lose() { pending.push(["droop"]); A.play("lose"); },
    restart() { S.combo = 0; heartsRefill(); },
    paint(d) {
      S.done = d.done;
      dressAll();
      heartsState(d.lives);
      for (const [kind, i] of pending.splice(0)) {
        if (kind === "pop") animFace(S.buttons[i], "bd-pop", 520);
        else if (kind === "mark") { const svg = S.buttons[i] && S.buttons[i].querySelector(".mark-icon"); if (svg && on()) svg.classList.add("bd-draw"); }
        else if (kind === "flinch") S.buttons.forEach(b => animFace(b, "bd-flinch", 520));
        else if (kind === "droop") S.buttons.forEach(b => animFace(b, "bd-droop", 1400));
      }
      if (cheerPending) {
        cheerPending = false;
        S.buttons.forEach((b, i) => {
          if (!b.querySelector(":scope > .bd-face")) return;
          animFace(b, "bd-cheer", 1300, ((i % S.n) + ((i / S.n) | 0)) * 45);
          if (full()) { const [x, y] = center(i); later(() => fxc.burst(x, y, { count: 8, colors: ["#ffd84a", "#fff"], speed: 150, life: 0.6, size: 3 }), ((i % S.n) + ((i / S.n) | 0)) * 45); }   // cancelled if the popup closes
        });
      }
    },
    win(d) { S.done = true; S.combo = 0; if (d.finale) cheerPending = true; else decorateWin(d); if (window.BoucheUI) BoucheUI.afterWin(d); },
    dialog() { fxc.mount(); }
  };
  function emit(type, d = {}) { const h = handlers[type]; if (h) h(d); }

  C.onChange(() => { applyMode(); dressAll(); });
  if (RM.addEventListener) RM.addEventListener("change", applyMode);
  // Hidden tab: clear particles and freeze every ambient animation until it's visible again.
  const syncHidden = () => { document.documentElement.classList.toggle("bd-hidden", document.hidden); if (document.hidden) fxc.clear(); };
  document.addEventListener("visibilitychange", syncHidden); syncHidden();

  window.BoucheFX = { particles: () => fxc.count(), emit, finale, finaleTier, announce, stopFinale, state: S, scene: () => ambient.current(), burst: fxc.burst, rain: fxc.rain, mode, applyMode, markSeen, currentSkin, TIERS, trophySVG, dressAll };
})();
