// BoucheDoku: Northern Lights login streak → the exclusive Aurora Borealis backdrop.
// Load after bd-cosmetics.js, before bd-fx.js / bd-ui.js. index.html calls setUser() when the
// signed-in account changes. Cosmetic only: never touches campaign saves, scores or the server.
//
// Rules
//   * One credit per LOCAL calendar day, only while signed in and while the page is visible
//     (a fresh load, coming back to the tab, or the first tap/key after midnight). An existing
//     session counts. Refreshes and extra tabs on the same day add nothing; a hidden tab never
//     earns anything, so a tab left in the background overnight doesn't either.
//   * Days are counted as calendar dates (year/month/day turned into a day number), so month
//     and year ends and daylight-saving changes can't skip or double a day.
//   * A missed day restarts an unfinished streak at Day 1. Day 3 earns the backdrop for good.
//   * Kept per account in this browser (key bd-aurora-v1:<account id>), separate from the
//     campaign save. Clearing site data removes it; there is no server copy and no protection
//     against someone changing their device clock.
(() => {
  "use strict";
  if (window.BoucheAurora) return;
  const C = window.BoucheCosmetics;
  const item = C && C.BACKDROPS.find(x => x.id === "borealis");
  if (!item) return;
  const KEY = "bd-aurora-v1:";
  let user = null, st = null, unavailable = false;

  const dayNumber = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  function read(id) {
    let v = null;
    try { v = JSON.parse(localStorage.getItem(KEY + id)); }
    catch (e) { if (!(e instanceof SyntaxError)) throw e; }
    if (!v || !Number.isInteger(v.day) || ![1, 2, 3].includes(v.count)) return null;
    return { day: v.day, count: v.count, celebrated: v.celebrated !== false };
  }
  const write = (id, v) => localStorage.setItem(KEY + id, JSON.stringify(v));

  // Earned → level 0 (everyone's "last" is ≥ 0); otherwise Infinity, so no level can unlock it.
  Object.defineProperty(item, "level", { configurable: true, get: () => (st && st.count === 3 ? 0 : Infinity) });
  Object.defineProperty(item, "lockText", { configurable: true, get: () => {
    if (!user) return "Sign in 3 days in a row to unlock";
    if (unavailable) return "Browser storage is unavailable here";
    const n = st ? st.count : 0;
    return n + "/3 days · come back tomorrow";
  } });

  function notify() {
    try { window.BoucheFX && BoucheFX.applyMode(); } catch (e) { console.warn(e); }
    window.dispatchEvent(new Event("bd-aurora-change"));
  }
  // Give today's credit if it's due. Safe to call often.
  function credit() {
    if (!user || document.visibilityState !== "visible") return;
    const before = JSON.stringify(st), wasUnavailable = unavailable;
    try {
      const today = dayNumber();
      let s = read(user);
      unavailable = false;
      if (!(s && (s.count === 3 || today <= s.day))) {              // earned for good, or already counted today (or the clock went back)
        const count = s && today === s.day + 1 ? s.count + 1 : 1;     // consecutive day, else start over
        s = { day: today, count, celebrated: count === 3 ? false : true };
        write(user, s);
      }
      st = s;
    } catch { unavailable = true; }
    if (JSON.stringify(st) !== before || unavailable !== wasUnavailable) notify();
  }
  function setUser(id) {
    const next = id || null;
    if (next === user) { credit(); return; }
    user = next; st = null; unavailable = false;
    if (user) { try { st = read(user); } catch { unavailable = true; } }
    credit();
    notify();
  }
  const state = () => ({
    signedIn: !!user, unavailable, count: st ? st.count : 0, earned: !!(st && st.count === 3),
    countedToday: !!(st && st.day === dayNumber()), celebrate: !!(user && st && st.count === 3 && !st.celebrated)
  });
  // The one-time celebration has been shown (or skipped).
  function markCelebrated() {
    if (!user || !st || st.celebrated) return;
    st = { ...st, celebrated: true };
    try { write(user, st); } catch {}
  }

  window.BoucheAurora = { setUser, state, markCelebrated, dayNumber, _credit: credit };
  document.addEventListener("visibilitychange", credit);
  window.addEventListener("focus", credit);
  window.addEventListener("pageshow", credit);
  // A page left open past midnight earns the new day only when someone actually uses it.
  let checked = "";
  const touch = () => { const d = String(dayNumber()); if (d !== checked) { checked = d; credit(); } };
  document.addEventListener("pointerdown", touch, { passive: true, capture: true });
  document.addEventListener("keydown", touch, { capture: true });
  // Another tab gave the credit or showed the celebration: pick it up here too.
  window.addEventListener("storage", e => {
    if (!user || e.key !== KEY + user) return;
    try { const s = read(user); if (JSON.stringify(s) !== JSON.stringify(st)) { st = s; notify(); } } catch {}
  });
})();
