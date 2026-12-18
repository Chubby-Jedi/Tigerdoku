// BoucheDoku cosmetic UI: header tools, Collection, Settings, Level map, progress milestones,
// champion badge, finale replay and unlock notices. Changes only cosmetic preferences.
// Level changes go through the game's own level picker (#levelpick), so the game's unlock
// rules apply unchanged.
(() => {
  "use strict";
  const C = window.BoucheCosmetics, FX = window.BoucheFX, A = window.BoucheAudio || { play() {} };
  const $ = id => document.getElementById(id);
  const S = FX.state;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ICON = {
    coll: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3a9 9 0 1 0 0 18c1 0 1.6-.8 1.6-1.7 0-.5-.2-.8-.4-1.1-.3-.3-.4-.6-.4-1 0-.9.7-1.6 1.6-1.6H16a5 5 0 0 0 5-5C21 6.4 17 3 12 3Z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="7.5" cy="11" r="1.4" fill="currentColor"/><circle cx="10" cy="7" r="1.4" fill="currentColor"/><circle cx="14.5" cy="7" r="1.4" fill="currentColor"/></svg>',
    gear: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    sound: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4Z" fill="currentColor"/><path class="w" d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.6 7.6 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path class="x" d="M16 9.5l5 5m0-5-5 5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
    map: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="4" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.4" fill="none" stroke="currentColor" stroke-width="1.9"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.4" fill="currentColor"/></svg>',
    trophy: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 4h10v4a5 5 0 0 1-10 0Z" fill="currentColor"/><path d="M7 5H4c0 3 1.4 4.4 3.4 4.6M17 5h3c0 3-1.4 4.4-3.4 4.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M10.5 13h3v3h-3zM8 17h8v3H8z" fill="currentColor"/></svg>'
  };

  // ---------- toast ----------
  let toastEl = null, toastT = 0;
  function toast(text, action) {
    if (!toastEl) { toastEl = el("div", "bd-toast"); toastEl.setAttribute("role", "status"); toastEl.setAttribute("aria-live", "polite"); document.body.append(toastEl); }
    toastEl.replaceChildren(el("span", null, text));
    if (action) { const b = el("button", null, action.label); b.type = "button"; b.onclick = () => { hide(); action.run(); }; toastEl.append(b); }
    toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(hide, 6500);
    function hide() { toastEl.classList.remove("show"); }
    // Never in the way: the first touch on the board dismisses it.
    const g = document.getElementById("grid"); if (g) g.addEventListener("pointerdown", hide, { once: true });
  }

  // ---------- dialogs ----------
  function dialog(id, title) {
    const d = el("dialog", "bd-panel"); d.id = id; d.setAttribute("aria-labelledby", id + "-h");
    const head = el("div", "bd-phead"); const h = el("h2", null, title); h.id = id + "-h";
    const x = el("button", "bd-close"); x.type = "button"; x.setAttribute("aria-label", "Close " + title); x.textContent = "✕"; x.onclick = () => d.close();
    head.append(h, x); const body = el("div", "bd-pbody"); d.append(head, body);
    d.addEventListener("click", e => { if (e.target === d) d.close(); });       // click outside the panel
    document.body.append(d);
    return { d, body };
  }
  function openDlg(d, focus) { document.querySelectorAll("dialog[open]").forEach(x => { if (x !== d) x.close(); }); d.showModal(); FX.emit("dialog"); (focus || d.querySelector("button, input, select")).focus({ preventScroll: true }); }

  // ---------- Collection ----------
  // Faces that existed before the every-25-levels artwork pack: anything earned among these
  // counts as already seen, so only genuinely new faces get a NEW badge.
  const LEGACY = ["original", "shades", "cowboy", "pirate", "gold", "astronaut", "viking", "wizard", "hero", "neon", "robot", "royal",
                  "diamond", "legend", "champion", "racer", "reef", "kitsune", "lunar", "bloom", "stormlord", "phoenix", "nova"];
  function viewedSet() {
    if (!Array.isArray(C.prefs.viewed)) C.set({ viewed: C.earned(C.SKINS, S.last).map(x => x.id).filter(id => LEGACY.includes(id)) });
    return new Set(C.prefs.viewed);
  }
  const equippedId = () => { const P = C.prefs; return P.random ? null : (C.isEarned(C.skinById(P.skin), S.last) ? C.skinById(P.skin).id : "original"); };
  let coll = null, pick = null;
  function renderCollection(focusId) {
    if (!coll) {
      coll = dialog("bd-coll", "Collection");
      coll.d.addEventListener("close", () => { C.set({ viewed: [...new Set([...viewedSet(), ...C.earned(C.SKINS, S.last).map(x => x.id)])] }); if (window.BoucheUI) renderProgress(); });
    }
    const { body } = coll, last = S.last, P = C.prefs, seen = viewedSet();
    const have = C.earned(C.SKINS, last).length, eq = equippedId();
    if (!pick || !C.SKINS.some(x => x.id === pick)) pick = eq || "original";
    body.replaceChildren();
    // Summary: count, meter, next reward.
    const top = el("div", "bd-collsum");
    const cnt = el("p", "bd-collcount"); cnt.innerHTML = `<strong>${have}</strong> of ${C.SKINS.length} faces unlocked`;
    const bar = el("span", "bd-collbar"); bar.setAttribute("aria-hidden", "true"); const fill = el("i"); fill.style.width = (100 * have / C.SKINS.length) + "%"; bar.append(fill);
    const next = C.SKINS.find(x => x.level > last);
    const nx = el("p", "bd-collnext");
    if (next) { nx.append(C.preview(next, 30, true), el("span", null, `Next: ${next.name} at Level ${next.level} · ${next.level - last} level${next.level - last === 1 ? "" : "s"} to go`)); }
    else nx.append(el("span", null, "Every face collected. Legendary."));
    top.append(cnt, bar, nx);
    body.append(top);
    // Big preview of the picked face, with the Equip button.
    const sk = C.skinById(pick), got = C.isEarned(sk, last), isEq = eq === sk.id;
    const det = el("div", "bd-detail" + (got ? "" : " locked")); det.setAttribute("aria-live", "polite");
    const info = el("div", "bd-detinfo");
    info.append(el("p", "bd-detlv", sk.level ? "Level " + sk.level + " reward" : "Starter face"), el("h3", null, sk.name),
                el("p", "bd-detblurb", got ? sk.blurb : `Clear Level ${sk.level} to unlock · ${sk.level - last} level${sk.level - last === 1 ? "" : "s"} to go`));
    const eb = el("button", "bd-equipbtn" + (isEq ? " on" : "")); eb.type = "button"; eb.id = "bd-equipbtn";
    eb.textContent = !got ? "🔒 Locked" : isEq ? "✓ Equipped" : "Equip " + sk.name.replace(/ Bouche$/, "");
    eb.disabled = !got || isEq;
    eb.onclick = () => { C.set({ skin: sk.id, random: false }); A.play("unlock"); renderCollection(sk.id); };
    info.append(eb);
    det.append(C.preview(sk, 132, !got), info);
    // Each section holds its own sticky preview, so the faces preview never covers the backdrops.
    const fsec = el("section", "bd-sec bd-facesec"); fsec.setAttribute("aria-label", "Faces");
    fsec.append(det); body.append(fsec);
    // Grid of every face, in unlock order.
    const grid = el("div", "bd-cards bd-faces"); grid.setAttribute("role", "group"); grid.setAttribute("aria-label", "Faces");
    for (const f of C.SKINS) {
      const g2 = C.isEarned(f, last), e2 = eq === f.id, isNew = g2 && !seen.has(f.id);
      const b = el("button", "bd-card" + (g2 ? "" : " locked") + (e2 ? " sel" : "") + (f.id === pick ? " cur" : "") + (isNew ? " new" : "")); b.type = "button";
      b.dataset.id = f.id;
      b.setAttribute("aria-pressed", f.id === pick ? "true" : "false");
      b.setAttribute("aria-label", f.name + (g2 ? "" : ", locked, unlocks at Level " + f.level) + (e2 ? ", equipped" : "") + (isNew ? ", new" : ""));
      if (!g2) b.setAttribute("aria-disabled", "true");
      b.append(C.preview(f, 76, !g2), el("strong", null, f.name), el("small", null, g2 ? (f.level ? "Level " + f.level : "Starter") : "🔒 Level " + f.level));
      if (isNew) b.append(el("span", "bd-newtag", "NEW"));
      b.onclick = () => { pick = f.id; A.play(g2 ? "pop" : "wrong"); renderCollection(f.id); };
      b.ondblclick = () => { if (g2) { C.set({ skin: f.id, random: false }); renderCollection(f.id); } };
      grid.append(b);
    }
    fsec.append(grid);
    const rl = el("label", "bd-check"); const rc = el("input"); rc.type = "checkbox"; rc.checked = !!P.random;
    rc.onchange = () => { C.set({ random: rc.checked }); renderCollection(); coll.body.querySelector(".bd-check input").focus(); };
    rl.append(rc, el("span", null, "Random unlocked face each level"));
    fsec.append(rl);
    const bsec = el("section", "bd-sec bd-bgsec"); bsec.setAttribute("aria-label", "Backdrops");
    bsec.append(el("h3", "bd-sub", "Backdrops"));
    renderBackdrops(bsec, last, P);
    body.append(bsec);
    body.append(el("p", "bd-pnote", "Cosmetics are just for looks. They never change puzzles, lives, hints, scores or the leaderboard."));
    if (focusId) { const c = body.querySelector(`.bd-faces .bd-card[data-id="${focusId}"]`); if (c) c.focus({ preventScroll: false }); }
    if (focusBg) { const c = body.querySelector(`.bd-bgs .bd-card[data-id="${focusBg}"]`) || body.querySelector(focusBg); focusBg = null; if (c && c.focus) c.focus({ preventScroll: true }); }
  }

  // ---------- Backdrops (inside the Collection) ----------
  // Unlock order, with the exclusive login reward last. Picking a card previews it; Equip (or a
  // double-click) uses it. Locked scenes can never be equipped, whatever the player's level.
  let bgPick = null, focusBg = null;
  const bdById = id => C.BACKDROPS.find(x => x.id === id);
  const bgOrder = () => C.BACKDROPS.filter(x => !x.exclusive).sort((a, b) => a.level - b.level).concat(C.BACKDROPS.filter(x => x.exclusive));
  const bgEquipped = (P, last) => P.bgRandom ? null : (bdById(P.backdrop) && C.isEarned(bdById(P.backdrop), last) ? P.backdrop : "auto");
  const bgLevelText = bd => bd.exclusive ? "Exclusive login reward" : bd.level ? "Level " + bd.level + " reward" : "Default";
  const bgLockText = bd => bd.lockText || "Clear Level " + bd.level + " to unlock";
  function renderBackdrops(body, last, P) {
    const eq = bgEquipped(P, last);
    if (!bgPick || !bdById(bgPick)) bgPick = eq || "auto";
    const bd = bdById(bgPick), got = C.isEarned(bd, last), isEq = eq === bd.id;
    // Big preview with Equip.
    const det = el("div", "bd-detail bd-bgdetail" + (got ? "" : " locked")); det.setAttribute("aria-live", "polite");
    const big = el("span", "bd-swatch bd-bgbig"); big.dataset.t = bd.id; big.setAttribute("aria-hidden", "true");
    if (!got) big.append(el("span", "bd-lock", "🔒"));
    const info = el("div", "bd-detinfo");
    const lv = el("p", "bd-detlv", bgLevelText(bd));
    if (bd.exclusive) lv.prepend(el("span", "bd-excl", "EXCLUSIVE"));
    info.append(lv, el("h3", null, bd.name), el("p", "bd-detblurb", got ? bd.blurb : bgLockText(bd)));
    const eb = el("button", "bd-equipbtn" + (isEq ? " on" : "")); eb.type = "button"; eb.id = "bd-bgequip";
    eb.textContent = !got ? "🔒 Locked" : isEq ? "✓ Equipped" : "Equip backdrop";
    eb.disabled = !got || isEq;
    eb.onclick = () => { if (!C.isEarned(bd, S.last)) return; C.set({ backdrop: bd.id, bgRandom: false }); A.play("unlock"); focusBg = "#bd-bgequip"; renderCollection(); };
    info.append(eb);
    det.append(big, info);
    body.append(det);
    // The Northern Lights streak, right where the exclusive reward lives.
    const tr = streakCard(); if (tr) body.append(tr);
    const grid = el("div", "bd-cards bd-bgs"); grid.setAttribute("role", "group"); grid.setAttribute("aria-label", "Backdrops");
    for (const b0 of bgOrder()) {
      const g3 = C.isEarned(b0, last), sel = eq === b0.id;
      const b = el("button", "bd-card" + (g3 ? "" : " locked") + (sel ? " sel" : "") + (b0.id === bgPick ? " cur" : "") + (b0.exclusive ? " excl" : "")); b.type = "button";
      b.dataset.id = b0.id;
      b.setAttribute("aria-pressed", b0.id === bgPick ? "true" : "false");
      b.setAttribute("aria-label", b0.name + (b0.exclusive ? ", exclusive" : "") + (g3 ? "" : ", locked: " + bgLockText(b0)) + (sel ? ", equipped" : ""));
      if (!g3) b.setAttribute("aria-disabled", "true");
      const sw = el("span", "bd-swatch"); sw.dataset.t = b0.id;
      b.append(sw, el("strong", null, b0.name), el("small", null, g3 ? (b0.exclusive ? "Exclusive" : b0.level ? "Level " + b0.level : "Default") : "🔒 " + (b0.exclusive ? bgLockText(b0) : "Level " + b0.level)));
      if (b0.exclusive) b.append(el("span", "bd-excl", "EXCLUSIVE"));
      b.onclick = () => { bgPick = b0.id; A.play(g3 ? "pop" : "wrong"); focusBg = b0.id; renderCollection(); };
      b.ondblclick = () => { if (C.isEarned(b0, S.last)) { C.set({ backdrop: b0.id, bgRandom: false }); focusBg = b0.id; renderCollection(); } };
      grid.append(b);
    }
    body.append(grid);
    const rl = el("label", "bd-check bd-bgrandom"); const rc = el("input"); rc.type = "checkbox"; rc.checked = !!P.bgRandom;
    rc.onchange = () => { C.set({ bgRandom: rc.checked }); focusBg = ".bd-bgrandom input"; renderCollection(); };
    rl.append(rc, el("span", null, "Random unlocked backdrop each puzzle"));
    body.append(rl);
  }

  // ---------- Northern Lights streak tracker (welcome screen + Collection) ----------
  const STREAK_MSG = ["Sign in to begin your Northern Lights streak.", "One day down! Two more to go.",
                      "You're almost there! Come back tomorrow.", "The Northern Lights are yours!"];
  function streakCard() {
    const AU = window.BoucheAurora; if (!AU) return null;
    const cfg = window.BOUCHEDOKU_CONFIG || {};                              // no sign-in on this copy of the game: no streak
    if (!(cfg.supabaseUrl && cfg.supabaseAnonKey)) return null;
    const st = AU.state();
    const box = el("div", "bd-streak" + (st.earned ? " done" : ""));
    if (st.earned) {                                                         // collapsed once it's earned
      const sw = el("span", "bd-swatch"); sw.dataset.t = "borealis"; sw.setAttribute("aria-hidden", "true");
      box.append(sw, el("span", "bd-streak-done", "Northern Lights earned · Aurora Borealis is in your Collection"));
      return box;
    }
    const head = el("p", "bd-streak-h"); head.append(el("strong", null, "NORTHERN LIGHTS"), el("span", null, "Exclusive Login Reward"));
    const days = el("ol", "bd-streak-days"); days.setAttribute("aria-label", "Streak: " + st.count + " of 3 days");
    for (let k = 1; k <= 3; k++) { const li = el("li", k <= st.count ? "on" : "", "Day " + k); if (k <= st.count) li.prepend(el("i", null, "✓")); days.append(li); }
    const msg = !st.signedIn ? STREAK_MSG[0] : st.unavailable ? "This browser can't save your streak (storage is blocked)." : STREAK_MSG[Math.min(3, st.count)] || STREAK_MSG[1];
    box.append(head, days, el("p", "bd-streak-m", msg));
    return box;
  }
  let streakHost = null;
  function renderStreak() {
    if (!streakHost) return;
    const c = streakCard();
    streakHost.replaceChildren(...(c ? [c] : []));
    streakHost.hidden = !c;
  }

  // ---------- one-time Aurora celebration ----------
  // Shown once per account, when nothing else is open and no puzzle is in progress. It never
  // equips anything by itself: Equip now does, Continue (or Esc) just closes it.
  let cele = null, celeT = 0;
  function maybeCelebrate(delay = 600) {
    clearTimeout(celeT);
    celeT = setTimeout(() => {
      const AU = window.BoucheAurora; if (!AU || !AU.state().celebrate) return;
      if (document.querySelector("dialog[open]") || document.hidden) return;   // tried again when they close / come back
      if (S.view === "game" && !S.done) return;                                 // tried again after the board or back on the welcome screen
      showCelebration();
    }, delay);
  }
  function showCelebration() {
    const AU = window.BoucheAurora;
    if (!cele) {
      cele = el("dialog", "bd-aurora-cele"); cele.setAttribute("aria-labelledby", "bd-ac-h"); cele.setAttribute("aria-describedby", "bd-ac-t");
      cele.innerHTML = '<div class="bd-ac-sky" aria-hidden="true"><i></i><i></i><i></i></div>' +
        '<p class="bd-ac-k">EXCLUSIVE BACKDROP UNLOCKED!</p><h2 id="bd-ac-h" class="bd-ac-h">AURORA BOREALIS</h2>' +
        '<span class="bd-swatch bd-ac-prev" data-t="borealis" aria-hidden="true"></span>' +
        '<p id="bd-ac-t" class="bd-ac-t">Three days in a row. The Northern Lights are yours!</p>' +
        '<div class="bd-ac-btns"><button type="button" class="bd-ac-eq">Equip now</button><button type="button" class="bd-ac-go">Continue</button></div>';
      cele.querySelector(".bd-ac-eq").onclick = () => { C.set({ backdrop: "borealis", bgRandom: false }); A.play("pop"); cele.close(); };
      cele.querySelector(".bd-ac-go").onclick = () => cele.close();
      cele.addEventListener("click", e => { if (e.target === cele) cele.close(); });
      document.body.append(cele);
    }
    AU.markCelebrated();                       // once, even if they close the tab right away
    cele.showModal();
    A.play("aurora");
    cele.querySelector(".bd-ac-eq").focus({ preventScroll: true });
  }
  window.addEventListener("bd-aurora-change", () => {
    renderStreak();
    if (coll && coll.d.open) renderCollection();
    maybeCelebrate();
  });
  document.addEventListener("close", e => { if (e.target && e.target.tagName === "DIALOG" && e.target !== cele) maybeCelebrate(500); }, true);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) maybeCelebrate(); });
  // Sticky previews stop just under the panel's own sticky header, never beneath it.
  function headPad() { if (coll && coll.d.open) coll.d.style.setProperty("--bd-phead-h", coll.d.querySelector(".bd-phead").offsetHeight + "px"); }
  function openCollection() { pick = null; bgPick = null; renderCollection(); openDlg(coll.d, coll.body.querySelector(".bd-faces .bd-card.cur") || null); headPad(); }
  window.addEventListener("resize", headPad);

  // ---------- Settings ----------
  let sett = null;
  function renderSettings() {
    if (!sett) sett = dialog("bd-sett", "Settings");
    const { body } = sett, P = C.prefs;
    body.replaceChildren();
    const fs = el("fieldset", "bd-field"); fs.append(el("legend", null, "Visual effects"));
    for (const [v, label, note] of [["full", "Full", "Everything: particles, backgrounds, animated faces."], ["reduced", "Reduced", "Calmer: no moving background, fewer particles."], ["off", "Off", "Plain board, no effects."]]) {
      const l = el("label", "bd-radio"); const r = el("input"); r.type = "radio"; r.name = "bdfx"; r.value = v; r.checked = FX.mode() === v;
      r.onchange = () => C.set({ fx: v });
      l.append(r, el("span", null, label), el("small", null, note)); fs.append(l);
    }
    if (!P.fx) fs.append(el("small", "bd-pnote", "Following your device's reduced-motion setting until you pick one."));
    body.append(fs);
    const acc = el("fieldset", "bd-field"); acc.append(el("legend", null, "Accessibility"));
    const pl = el("label", "bd-check"); const pc = el("input"); pc.type = "checkbox"; pc.checked = !!P.patterns; pc.onchange = () => C.set({ patterns: pc.checked });
    pl.append(pc, el("span", null, "Region patterns (colorblind-friendly)")); acc.append(pl);
    body.append(acc);
    const snd = el("fieldset", "bd-field"); snd.append(el("legend", null, "Sound"));
    const mk = (label, checked, fn) => { const l = el("label", "bd-check"); const c = el("input"); c.type = "checkbox"; c.checked = checked; c.onchange = () => fn(c.checked); l.append(c, el("span", null, label)); return l; };
    snd.append(mk("Sound on (master)", !P.sound.muted, v => { C.set({ sound: { muted: !v } }); syncTools(); }));
    const vl = el("label", "bd-range"); vl.append(el("span", null, "Volume"));
    const vr = el("input"); vr.type = "range"; vr.min = 0; vr.max = 100; vr.value = Math.round(P.sound.volume * 100); vr.setAttribute("aria-label", "Volume");
    vr.onchange = () => { C.set({ sound: { volume: vr.value / 100 } }); A.play("correct", 2); };
    vl.append(vr); snd.append(vl);
    snd.append(mk("Game sounds (placing, marking, combos)", P.sound.sfx, v => C.set({ sound: { sfx: v } })));
    snd.append(mk("Celebration sounds (wins, unlocks, milestones)", P.sound.music, v => C.set({ sound: { music: v } })));
    const tb = el("button", "bd-btn", "Test sound"); tb.type = "button"; tb.onclick = () => A.play("win", 0); snd.append(tb);
    body.append(snd);
  }
  function openSettings() { renderSettings(); openDlg(sett.d); }

  // ---------- Level map ----------
  let map = null, block = 0;
  function playable(l) { return l >= 1 && l <= Math.min(S.last + 1, S.LAST); }
  function choose(l) {
    const sel = $("levelpick"); if (!sel || !playable(l)) return;
    map.d.close();
    sel.value = String(l); sel.dispatchEvent(new Event("change", { bubbles: true }));
  }
  const unlockAt = new Map([...C.SKINS, ...C.BACKDROPS].filter(x => x.level && Number.isFinite(x.level)).map(x => [x.level, x]));
  function renderMap() {
    if (!map) map = dialog("bd-map", "Level map");
    const { body } = map; body.replaceChildren();
    const tabs = el("div", "bd-tabs"); tabs.setAttribute("role", "tablist"); tabs.setAttribute("aria-label", "Level groups");
    for (let k = 0; k < Math.ceil(S.LAST / 50); k++) {
      const a = k * 50 + 1, z = Math.min(S.LAST, a + 49);
      const t = el("button", "bd-tab" + (k === block ? " on" : "") + (S.last >= z ? " done" : ""), a + "–" + z); t.type = "button";
      t.setAttribute("role", "tab"); t.setAttribute("aria-selected", k === block ? "true" : "false");
      t.onclick = () => { block = k; renderMap(); map.body.querySelector(".bd-tab.on").focus(); };
      tabs.append(t);
    }
    body.append(tabs);
    const g = el("div", "bd-levels"); g.setAttribute("role", "tabpanel");
    for (let l = block * 50 + 1; l <= Math.min(S.LAST, block * 50 + 50); l++) {
      const cleared = l <= S.last, cur = l === S.level, next = l === S.last + 1, ok = playable(l);
      const b = el("button", "bd-lvl" + (cleared ? " cleared" : "") + (cur ? " cur" : "") + (next ? " next" : "") + (l % 50 === 0 ? " ms" : "") + (unlockAt.has(l) ? " gift" : ""), String(l));
      b.type = "button"; b.disabled = !ok;
      b.setAttribute("aria-label", "Level " + l + (cleared ? ", cleared" : next ? ", next to play" : ok ? "" : ", locked") + (cur ? ", current" : "") + (unlockAt.has(l) ? ", unlocks " + unlockAt.get(l).name : "") + (l % 50 === 0 ? ", milestone" : ""));
      if (unlockAt.has(l)) b.title = "Unlocks " + unlockAt.get(l).name;
      b.onclick = () => choose(l);
      g.append(b);
    }
    body.append(g);
    body.append(el("p", "bd-pnote", "★ every 50 levels is a milestone celebration. 🎁 levels unlock a face or backdrop."));
  }
  function openMap() { block = Math.floor((Math.max(1, S.level) - 1) / 50); renderMap(); openDlg(map.d, map.body.querySelector(".bd-lvl.cur") || map.body.querySelector(".bd-tab.on")); }

  // ---------- header tools ----------
  let tools = null;
  function buildTools() {
    const right = document.querySelector(".barright"); if (!right || tools) return;
    tools = el("span", "bd-tools");
    const mk = (id, icon, label, fn) => { const b = el("button", "bd-tool"); b.type = "button"; b.id = id; b.innerHTML = icon; b.setAttribute("aria-label", label); b.title = label; b.onclick = fn; tools.append(b); return b; };
    mk("bd-tcoll", ICON.coll, "Collection: faces and backdrops", openCollection);
    mk("bd-tsett", ICON.gear, "Settings: effects, accessibility and sound", openSettings);
    mk("bd-tsound", ICON.sound, "Sound", () => { C.set({ sound: { muted: !C.prefs.sound.muted } }); syncTools(); if (!C.prefs.sound.muted) A.play("correct", 3); });
    right.insertBefore(tools, $("badge"));
    syncTools();
  }
  function syncTools() {
    const s = $("bd-tsound"); if (!s) return;
    const muted = !!C.prefs.sound.muted;
    s.classList.toggle("muted", muted); s.setAttribute("aria-pressed", muted ? "false" : "true");
    s.setAttribute("aria-label", muted ? "Sound is off. Turn sound on" : "Sound is on. Turn sound off"); s.title = muted ? "Sound off" : "Sound on";
  }

  // ---------- progress milestones, champion/sovereign, finale replays, lobby strip ----------
  // Level 600 stays a milestone forever: the Champion badge, crown and its finale belong to anyone
  // who has cleared 600, however long the campaign grows. Level 1000 adds the Sovereign badge.
  const CHAMP = 600, NOVA = 1000;
  let ticks = null, champ = null, watch = null, watchNova = null, mapBtn = null, lobbyStrip = null, ticksFor = 0;
  function buildProgress() {
    const track = document.querySelector(".route .track");
    if (track && ticksFor !== S.LAST) {
      if (ticks) ticks.remove();
      ticks = el("span", "bd-ticks"); ticks.setAttribute("aria-hidden", "true");
      for (let l = 50; l <= S.LAST; l += 50) { const t = el("i"); t.style.left = (100 * l / S.LAST) + "%"; t.dataset.l = l; t.title = "Level " + l; if (l === CHAMP) t.className = "champ"; ticks.append(t); }
      track.append(ticks); ticksFor = S.LAST;
    }
    const jump = document.querySelector(".route .jump");
    if (jump && !mapBtn) {
      mapBtn = el("button", "bd-mapbtn"); mapBtn.type = "button"; mapBtn.innerHTML = ICON.map + "<span>Level map</span>"; mapBtn.onclick = openMap;
      jump.after(mapBtn);
      watch = el("button", "bd-watch"); watch.type = "button"; watch.innerHTML = ICON.trophy + "<span>Watch the Level 600 finale</span>"; watch.hidden = true;
      watch.onclick = () => playFinale(watch, "champion");
      mapBtn.after(watch);
      watchNova = el("button", "bd-watch nova"); watchNova.type = "button"; watchNova.innerHTML = ICON.trophy + "<span>Watch the Level 1,000 finale</span>"; watchNova.hidden = true;
      watchNova.onclick = () => playFinale(watchNova, "nova");
      watch.after(watchNova);
    }
    const big = document.querySelector(".route .big");
    if (big && !champ) { champ = el("span", "bd-champpill", "👑 Champion"); champ.hidden = true; big.append(champ); }
    const camp = document.querySelector(".camp-text");
    if (camp && !lobbyStrip) {
      lobbyStrip = el("div", "bd-strip");
      camp.append(lobbyStrip);
      streakHost = el("div", "bd-streakhost"); streakHost.hidden = true;
      camp.append(streakHost);
    }
  }
  // Go to a level through the game's own picker (its unlock rules apply), then into the game.
  function goTo(level) {
    const sel = $("levelpick"); if (!sel || ![...sel.options].some(o => +o.value === level)) return;
    sel.value = String(level); sel.dispatchEvent(new Event("change", { bubbles: true }));
    if (document.body.dataset.view === "welcome") { const cta = $("cta"); if (cta && !cta.disabled) cta.click(); }
  }
  const nextOpen = () => Math.min(S.last + 1, S.LAST);
  function playFinale(back, tier = "champion") {
    const nl = nextOpen(), more = S.last < S.LAST;
    FX.finale({ tier, fresh: false, back, onBrowse: openMap, onCollection: openCollection,
      nextLevel: more ? nl : 0, onContinue: more ? () => goTo(nl) : null });
  }
  function renderProgress() {
    buildProgress();
    const last = S.last;
    if (ticks) [...ticks.children].forEach(t => t.classList.toggle("hit", last >= +t.dataset.l));
    const isChamp = last >= Math.min(CHAMP, S.LAST), isNova = S.LAST >= NOVA && last >= NOVA;
    document.documentElement.classList.toggle("bd-champion", isChamp);
    document.documentElement.classList.toggle("bd-sovereign", isNova);
    if (champ) { champ.hidden = !isChamp; champ.textContent = isNova ? "👑 Champion · ✦ Sovereign" : "👑 Champion"; champ.classList.toggle("nova", isNova); }
    if (watch) watch.hidden = !isChamp;
    if (watchNova) watchNova.hidden = !isNova;
    if (lobbyStrip) {
      lobbyStrip.replaceChildren();
      const have = C.earned(C.SKINS, last).length;
      const face = C.preview(C.skinFor(S.level, last), 34); face.classList.add("bd-wave");
      const b = el("button", "bd-linkbtn", `Collection · ${have}/${C.SKINS.length} faces`); b.type = "button"; b.onclick = openCollection;
      lobbyStrip.append(face, b);
      if (isChamp) { const w = el("button", "bd-linkbtn gold", "👑 Watch the 600 finale"); w.type = "button"; w.onclick = () => playFinale(w, "champion"); lobbyStrip.append(w); }
      if (isNova) { const w = el("button", "bd-linkbtn gold nova", "✦ Watch the 1,000 finale"); w.type = "button"; w.onclick = () => playFinale(w, "nova"); lobbyStrip.append(w); }
    }
    renderStreak();
  }
  // One-time "THE ADVENTURE CONTINUES!" for players who had already cleared 600 when 601+ arrived.
  let annT = 0;
  function checkAnnounce() {
    clearTimeout(annT);
    annT = setTimeout(() => {
      // Only for players sitting at exactly 600 (where the old campaign ended). Anyone who clears 600
      // from now on gets the Champion finale with its Continue button instead; anyone past 600 already knows.
      if (C.prefs.announced1000 || S.LAST <= CHAMP || S.last !== CHAMP) return;
      if (document.querySelector("dialog[open]")) { checkAnnounce(); return; }      // wait for any popup to close
      const nl = nextOpen();
      FX.announce({ nextLevel: nl, onContinue: () => goTo(nl) });
    }, 1400);
  }

  // ---------- unlock notices (welcome back / synced progress) ----------
  let greetT = 0;
  function checkUnseen() {
    clearTimeout(greetT);
    greetT = setTimeout(() => {
      const all = [...C.SKINS, ...C.BACKDROPS].filter(x => x.level > 0);
      const earnedNow = all.filter(x => C.isEarned(x, S.last));
      const seen = new Set(C.prefs.seen);
      const unseen = earnedNow.filter(x => !seen.has(x.id));
      if (!C.prefs.greeted) {
        C.set({ greeted: true, seen: [...new Set([...seen, ...earnedNow.map(x => x.id)])] });
        if (unseen.length) toast(`Welcome back! Your ${S.last} cleared levels already unlocked ${unseen.length} cosmetic${unseen.length === 1 ? "" : "s"}.`, { label: "Open collection", run: openCollection });
      } else if (unseen.length && !document.querySelector("dialog[open]")) {
        FX.markSeen(unseen.map(x => x.id));
        const faces = unseen.filter(x => C.SKINS.includes(x)), scenes = unseen.length - faces.length;
        toast(faces.length > 1 ? `${faces.length} new faces unlocked from levels you've already cleared!`
            : scenes > 1 && !faces.length ? `${scenes} new backdrops unlocked from levels you've already cleared!`
            : `Unlocked: ${unseen.map(x => x.name).join(", ")}`, { label: "Open collection", run: openCollection });
      }
    }, 700);
  }

  window.BoucheUI = {
    progress(d) { buildTools(); renderProgress(); checkUnseen(); checkAnnounce(); maybeCelebrate(); },
    view() { maybeCelebrate(); },
    board() { renderProgress(); },
    afterWin() { renderProgress(); },
    openCollection, openSettings, openMap, playFinale, toast, goTo
  };
  C.onChange(() => { syncTools(); renderProgress(); });
  buildTools();
})();
