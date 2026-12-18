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
  const S = { level: 1, last: 0, LAST: 600, theme: "", n: 0, g: [], buttons: [], grid: null, done: false, view: "welcome", combo: 0, perfectRun: true };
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
      el.innerHTML = '<div class="bd-glow a"></div><div class="bd-glow b"></div><div class="bd-floor"></div>';
      for (let k = 0; k < 22; k++) {
        const p = document.createElement("i");
        p.style.cssText = `--x:${rnd(0, 100).toFixed(1)}%;--y:${rnd(0, 100).toFixed(1)}%;--d:${rnd(9, 22).toFixed(1)}s;--dl:-${rnd(0, 22).toFixed(1)}s;--s:${rnd(0.5, 1.5).toFixed(2)};--sw:${rnd(-30, 30).toFixed(0)}px`;
        el.append(p);
      }
      document.body.prepend(el);
    }
    function update() {
      if (!el) build();
      const bd = C.prefs.backdrop;
      const want = bd && bd !== "auto" && C.isEarned(C.BACKDROPS.find(x => x.id === bd) || { level: 1e9 }, S.last) ? bd : (THEMES[S.theme] || "peach");
      if (want === cur) return;
      // Crossfade: the outgoing glow fades while the new one comes in.
      const [a, b] = el.querySelectorAll(".bd-glow");
      const showB = a.classList.contains("on");
      (showB ? b : a).dataset.t = want;
      (showB ? b : a).classList.add("on"); (showB ? a : b).classList.remove("on");
      el.dataset.t = want; cur = want;
    }
    return { update };
  })();

  // ---------- board decorations ----------
  let layer = null, regionSvg = null, regionPaths = [], pending = [], cheerPending = false;
  function decorateBoard() {
    const { grid, n, g } = S;
    if (!grid) return;
    // Region boundaries: a dark line with a soft light halo wherever two regions meet.
    let seg = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const i = r * n + c;
      if (c < n - 1 && g[i] !== g[i + 1]) seg += `M${c + 1} ${r}V${r + 1}`;
      if (r < n - 1 && g[i] !== g[i + n]) seg += `M${c} ${r + 1}H${c + 1}`;
    }
    regionPaths = [];
    g.forEach((reg, i) => { regionPaths[reg] = (regionPaths[reg] || "") + `M${i % n} ${(i / n) | 0}h1v1h-1z`; });
    regionSvg = document.createElementNS(NS, "svg");
    regionSvg.setAttribute("class", "bd-regions"); regionSvg.setAttribute("aria-hidden", "true");
    regionSvg.setAttribute("viewBox", `0 0 ${n} ${n}`); regionSvg.setAttribute("preserveAspectRatio", "none");
    regionSvg.innerHTML = `<path class="halo" d="${seg}"/><path class="line" d="${seg}"/>`;
    layer = document.createElement("div"); layer.className = "bd-layer"; layer.setAttribute("aria-hidden", "true");
    grid.append(regionSvg, layer);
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
    if (!on() || !regionSvg || !regionPaths[reg]) return;
    const p = document.createElementNS(NS, "path");
    p.setAttribute("class", "pulse"); p.setAttribute("d", regionPaths[reg]);
    regionSvg.insertBefore(p, regionSvg.firstChild);
    setTimeout(() => p.remove(), 1000);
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
  const COMBOS = { 2: "NICE!", 3: "ON FIRE!", 4: "UNSTOPPABLE!", 5: "BOUCHE MODE!" };
  function comboText(text, tier, cls = "") {
    if (!on()) return;
    const fr = $("frame"); if (!fr) return;
    fr.querySelectorAll(".bd-combo").forEach(e => e.remove());
    const el = document.createElement("div"); el.className = "bd-combo t" + tier + " " + cls; el.setAttribute("aria-hidden", "true");
    el.textContent = text; fr.append(el);
    setTimeout(() => el.remove(), 1150);
  }
  function onCorrect(i) {
    S.combo++;
    const k = S.combo, [x, y] = center(i);
    const hot = ["#ffd84a", "#fff3b0", "#ffffff", "#ffb347"];
    fxc.burst(x, y, { count: 10 + Math.min(k, 6) * 5, colors: k >= 4 ? ["#ff6b3d", "#ffd84a", "#ff3df2", "#fff"] : hot, speed: 200 + k * 25, life: 0.7, size: 3.4, g: 380 });
    pulseRegion(S.g[i]);
    if (k >= 2) {
      const tier = Math.min(k, 5);
      comboText(COMBOS[tier] + (k > 5 ? " ×" + k : ""), tier);
      A.play("combo", tier);
      if (tier >= 4) fxc.burst(x, y, { count: 26, colors: ["#ff3d6e", "#ffd84a", "#7df9ff"], speed: 420, life: 0.9, shape: "star", size: 5 });
    } else A.play("correct", 0);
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
  function decorateWin(d) {
    const dlg = $("win"); if (!dlg) return;
    // Remove last time's extras.
    dlg.querySelectorAll(".bd-x").forEach(e => e.remove());
    dlg.classList.remove("bd-milestone", "bd-flawless"); dlg.className = dlg.className.replace(/\bt-\S+/g, "").trim();
    const img = dlg.querySelector("img");
    const tier = d.fresh ? TIERS[d.level] : null;
    winVariant = (winVariant + 1 + ((Math.random() * 3) | 0)) % 4;
    if (img) { img.hidden = !!tier; img.className = on() ? "bd-tro-" + winVariant : ""; }
    const head = $("winh");
    if (tier) {
      dlg.classList.add("bd-milestone", "t-" + tier.id);
      head.insertAdjacentHTML("beforebegin", `<div class="bd-x bd-tierwrap">${trophySVG(tier, String(d.level))}<p class="bd-tier">${tier.name} celebration</p></div>`);
    }
    const flair = document.createElement("p"); flair.className = "bd-x bd-flair";
    flair.textContent = tier ? pick(tier.msg) : pick(FLAIR);
    $("wintext").after(flair);
    if (d.flawless) {
      dlg.classList.add("bd-flawless");
      flair.insertAdjacentHTML("beforebegin", '<p class="bd-x bd-flaw" aria-label="Flawless: no mistakes on this board">FLAWLESS!</p>');
    }
    // Face parade: a few Bouches dancing in the popup.
    const parade = document.createElement("div"); parade.className = "bd-x bd-parade"; parade.setAttribute("aria-hidden", "true");
    const sk = currentSkin();
    for (let k = 0; k < Math.min(5, Math.max(3, S.n >> 1)); k++) { const p = C.preview(sk, 34); p.style.animationDelay = k * 90 + "ms"; parade.append(p); }
    flair.after(parade);
    // Cosmetic unlock reveal: only for items unlocked by THIS fresh clear.
    const newly = d.fresh ? [...C.SKINS, ...C.BACKDROPS].filter(x => x.level > d.prevLast && x.level <= d.last && x.level > 0) : [];
    if (newly.length) {
      const box = document.createElement("div"); box.className = "bd-x bd-unlock";
      const sk2 = newly.find(x => C.SKINS.includes(x));
      if (sk2) box.append(C.preview(sk2, 58));
      const t = document.createElement("div");
      t.innerHTML = '<p class="bd-ul-h">Unlocked!</p>';
      const names = document.createElement("p"); names.className = "bd-ul-n"; names.textContent = newly.map(x => x.name).join(" + ");
      t.append(names); box.append(t);
      if (sk2) {
        const eq = document.createElement("button"); eq.type = "button"; eq.className = "bd-equip"; eq.textContent = "Wear it";
        eq.onclick = () => { C.set({ skin: sk2.id, random: false }); eq.textContent = "Wearing it ✓"; eq.disabled = true; dressAll(); };
        box.append(eq);
      }
      parade.after(box);
      markSeen(newly.map(x => x.id));
      setTimeout(() => A.play("unlock"), tier ? 900 : 450);
    }
    // Confetti + sound.
    fxc.mount();
    const cols = tier ? tier.c.concat(["#ffffff"]) : ["#ffd84a", "#7df9ff", "#ff7ab6", "#b6ff7a", "#ffffff", "#ffb347"];
    if (tier) {
      fxc.rain(cols, 150, tier.id === "diamond" || tier.id === "electric" ? ["star", "star", "rect"] : ["rect", "rect", "circle", "star"]);
      if (full()) [0.25, 0.5, 0.75].forEach((f, k) => setTimeout(() => fxc.rocket(innerWidth * f, cols), 300 + k * 350));
      A.play("milestone", Object.keys(TIERS).indexOf(String(d.level)));
    } else {
      fxc.rain(cols, d.flawless ? 90 : 55);
      A.play("win", winVariant);
    }
    cheerPending = true;
  }

  // ---------- finale ----------
  let finaleDlg = null, finaleTimers = [];
  function finale({ fresh = true, onBrowse, onCollection, back } = {}) {
    if (!finaleDlg) {
      finaleDlg = document.createElement("dialog");
      finaleDlg.id = "bd-finale"; finaleDlg.className = "win bd-finale";
      finaleDlg.setAttribute("aria-labelledby", "bdfh"); finaleDlg.setAttribute("aria-describedby", "bdfd");
      const tier = { id: "ultimate", c: ["#ffd84a", "#a87412", "#fff6c4"] };
      finaleDlg.innerHTML = `<button type="button" class="bd-skip" id="bdfskip">Skip animation</button>
        <div class="bd-fstage" aria-hidden="true">${trophySVG(tier, "600")}<span class="bd-fface"></span></div>
        <h2 id="bdfh" class="bd-goldtxt">YOU DID IT!</h2>
        <p class="bd-fsub">600 LEVELS. ONE LEGEND.</p>
        <p id="bdfd" class="bd-fdesc">YOU ARE THE ULTIMATE BOUCHEDOKU CHAMPION!</p>
        <div class="bd-champ"><svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 3l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2Z" fill="#ffd84a" stroke="#a87412" stroke-width="2"/></svg><span>Champion badge earned · Ultimate Champion Bouche unlocked</span></div>
        <div class="btns"><button type="button" class="primary" id="bdfview">View completed board</button>
        <button type="button" class="secondary" id="bdfbrowse">Browse levels</button>
        <button type="button" class="secondary" id="bdfcos">View cosmetics</button></div>`;
      document.body.append(finaleDlg);
      const champ = C.SKINS.find(s => s.id === "champion");
      finaleDlg.querySelector(".bd-fface").append(C.preview(champ, 92));
      const close = () => { stopFinale(); finaleDlg.close(); };
      finaleDlg.querySelector("#bdfskip").onclick = () => { stopFinale(); finaleDlg.querySelector("#bdfview").focus(); };
      finaleDlg.querySelector("#bdfview").onclick = close;
      finaleDlg.querySelector("#bdfbrowse").onclick = () => { close(); (finaleDlg._browse || (() => {}))(); };
      finaleDlg.querySelector("#bdfcos").onclick = () => { close(); (finaleDlg._coll || (() => {}))(); };
      finaleDlg.addEventListener("cancel", e => { e.preventDefault(); close(); });
      finaleDlg.addEventListener("close", () => { stopFinale(); const to = finaleDlg._back; if (to && to.isConnected) to.focus({ preventScroll: true }); });
      finaleDlg.addEventListener("keydown", e => {
        if (e.key !== "Tab") return;
        const f = [...finaleDlg.querySelectorAll("button")].filter(x => !x.hidden && !x.disabled);
        const i = f.indexOf(document.activeElement); e.preventDefault();
        f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus();
      });
    }
    finaleDlg._browse = onBrowse; finaleDlg._coll = onCollection; finaleDlg._back = back || null;
    document.querySelectorAll("dialog[open]").forEach(x => x.close());
    finaleDlg.classList.toggle("bd-playing", on());
    finaleDlg.querySelector("#bdfskip").hidden = !on();
    finaleDlg.showModal();
    finaleDlg.querySelector("#bdfview").focus({ preventScroll: true });
    if (fresh) markSeen(["champion", ...C.SKINS.map(s => s.id), ...C.BACKDROPS.map(b => b.id)]);
    fxc.mount();
    const gold = ["#ffd84a", "#fff6c4", "#ffb000", "#ffffff", "#ff7ab6", "#7df9ff"];
    fxc.rain(gold, 170, ["rect", "star", "rect", "circle"]);
    if (on()) {
      const shots = full() ? 9 : 2;
      for (let k = 0; k < shots; k++) finaleTimers.push(setTimeout(() => fxc.rocket(rnd(0.15, 0.85) * innerWidth, pick([gold, ["#ff3d6e", "#ffd84a", "#fff"], ["#7df9ff", "#b388ff", "#fff"]])), 250 + k * 520));
      finaleTimers.push(setTimeout(() => finaleDlg.classList.remove("bd-playing"), full() ? 6200 : 1500));
    }
    A.play("finale");
  }
  function stopFinale() { finaleTimers.forEach(clearTimeout); finaleTimers = []; fxc.clear(); if (finaleDlg) finaleDlg.classList.remove("bd-playing"); }

  // ---------- seen cosmetics (no duplicate reveals) ----------
  function markSeen(ids) { const s = new Set(C.prefs.seen); let ch = false; ids.forEach(id => { if (!s.has(id)) { s.add(id); ch = true; } }); if (ch) C.set({ seen: [...s] }); }

  // ---------- event router ----------
  const handlers = {
    boot(d) { S.LAST = d.LAST || 600; S.last = d.last | 0; applyMode(); startIdle(); },
    progress(d) { const prev = S.last; S.last = d.last | 0; S.LAST = d.LAST || S.LAST; if (S.last !== prev) ambient.update(); if (window.BoucheUI) BoucheUI.progress(d); },
    view(d) { S.view = d.view; if (d.view !== "game" && finaleDlg && finaleDlg.open) finaleDlg.close(); },
    board(d) {
      Object.assign(S, { level: d.level, theme: d.theme, n: d.n, g: d.g, buttons: d.buttons, grid: d.grid, done: d.done, combo: 0 });
      pending = []; cheerPending = false;
      document.querySelectorAll(".bd-combo").forEach(e => e.remove());
      decorateBoard(); ambient.update();
      if (window.BoucheUI) BoucheUI.board(d);
    },
    pointer(d) { ripple(d.e); },
    correct(d) { pending.push(["pop", d.i]); S.combo = S.combo; onCorrect(d.i); },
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
          if (full()) { const [x, y] = center(i); setTimeout(() => fxc.burst(x, y, { count: 8, colors: ["#ffd84a", "#fff"], speed: 150, life: 0.6, size: 3 }), ((i % S.n) + ((i / S.n) | 0)) * 45); }
        });
      }
    },
    win(d) { S.done = true; S.combo = 0; if (d.finale) cheerPending = true; else decorateWin(d); if (window.BoucheUI) BoucheUI.afterWin(d); },
    dialog() { fxc.mount(); }
  };
  function emit(type, d = {}) { const h = handlers[type]; if (h) h(d); }

  C.onChange(() => { applyMode(); dressAll(); });
  if (RM.addEventListener) RM.addEventListener("change", applyMode);
  document.addEventListener("visibilitychange", () => { if (document.hidden) fxc.clear(); });

  window.BoucheFX = { particles: () => fxc.count(), emit, finale, stopFinale, state: S, burst: fxc.burst, rain: fxc.rain, mode, applyMode, markSeen, currentSkin, TIERS, trophySVG, dressAll };
})();
