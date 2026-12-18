// BoucheDoku sounds: original, synthesized live with Web Audio (no sound files, nothing licensed).
// Nothing plays until the player has interacted with the page (browser autoplay rules).
// Settings come from BoucheCosmetics.prefs.sound: muted, volume, sfx (game sounds), music (celebrations).
(() => {
  "use strict";
  let ctx = null, master = null, unlocked = false, noiseBuf = null;
  const prefs = () => (window.BoucheCosmetics ? BoucheCosmetics.prefs.sound : { muted: true });

  function init() {
    if (ctx || !(window.AudioContext || window.webkitAudioContext)) return;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.connect(ctx.destination); applyVolume();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ctx = null; }
  }
  function applyVolume() { if (master) master.gain.value = prefs().muted ? 0 : 0.35 * prefs().volume; }
  // Unlock on the first real gesture.
  const gesture = () => { unlocked = true; init(); if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {}); };
  for (const ev of ["pointerdown", "keydown"]) window.addEventListener(ev, gesture, { capture: true, passive: true });
  if (window.BoucheCosmetics) BoucheCosmetics.onChange(applyVolume);

  function tone(f, t, dur, { type = "sine", gain = 0.5, to = null, attack = 0.005, release = null } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, at);
    if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + (release || dur));
    o.connect(g); g.connect(master); o.start(at); o.stop(at + (release || dur) + 0.05);
  }
  function noise(t, dur, { gain = 0.2, freq = 2000, q = 1 } = {}) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), at = ctx.currentTime + t;
    s.buffer = noiseBuf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(gain, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(at); s.stop(at + dur + 0.02);
  }
  const N = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
  const arp = (notes, step, opts) => notes.forEach((f, k) => tone(f, k * step, opts.dur || 0.18, opts));

  const SOUNDS = {
    // game sounds
    correct: (k = 0) => { const b = N[Math.min(7, k)]; tone(b, 0, 0.12, { type: "triangle", gain: 0.45 }); tone(b * 1.5, 0.06, 0.16, { type: "sine", gain: 0.3 }); },
    wrong: () => { tone(220, 0, 0.22, { type: "square", gain: 0.16, to: 120 }); tone(150, 0.02, 0.25, { type: "sine", gain: 0.3, to: 80 }); },
    mark: () => { noise(0, 0.05, { gain: 0.12, freq: 3200, q: 2 }); tone(1200, 0, 0.04, { type: "sine", gain: 0.06 }); },
    combo: (k = 2) => arp(N.slice(4 + Math.min(k, 6) - 2, 4 + Math.min(k, 6) + 1), 0.055, { type: "triangle", gain: 0.3, dur: 0.14 }),
    lose: () => arp([392, 349.23, 311.13, 261.63], 0.14, { type: "triangle", gain: 0.3, dur: 0.3 }),
    // celebrations
    win: (v = 0) => {
      const sets = [[0, 2, 4, 7], [4, 2, 4, 7], [0, 4, 7, 9], [2, 4, 7, 11]];
      arp(sets[v % sets.length].map(i => N[i] || N[7]), 0.09, { type: "triangle", gain: 0.32, dur: 0.22 });
      tone(N[7] * 2, 0.4, 0.5, { type: "sine", gain: 0.12 }); noise(0.36, 0.25, { gain: 0.05, freq: 6000, q: 0.7 });
    },
    // Exclusive Aurora unlock: slow, soft, shimmering (no fanfare).
    aurora: () => { arp([N[4], N[7], N[9], N[11], N[14]], 0.22, { type: "sine", gain: 0.16, dur: 1.1, attack: 0.08 }); tone(N[7] / 2, 0, 2.2, { type: "sine", gain: 0.08, attack: 0.3 }); noise(0.4, 1.6, { gain: 0.02, freq: 9000, q: 0.4 }); },
    unlock: () => { arp([N[7], N[9], N[11], N[14]], 0.07, { type: "sine", gain: 0.25, dur: 0.3 }); noise(0.25, 0.4, { gain: 0.04, freq: 8000, q: 0.5 }); },
    milestone: (tier = 0) => {
      const root = [N[0], N[1], N[2], N[3]][tier % 4];
      arp([1, 1.25, 1.5, 2].map(x => root * x), 0.12, { type: "sawtooth", gain: 0.12, dur: 0.3 });
      arp([1, 1.25, 1.5, 2].map(x => root * x * 2), 0.12, { type: "triangle", gain: 0.2, dur: 0.35 });
      tone(root * 2, 0.55, 0.9, { type: "triangle", gain: 0.25 }); tone(root * 3, 0.55, 0.9, { type: "sine", gain: 0.15 });
      noise(0.5, 0.6, { gain: 0.06, freq: 5000, q: 0.6 });
    },
    finale: () => {
      const seq = [[N[0], 0], [N[2], 0.16], [N[4], 0.32], [N[7], 0.48], [N[4], 0.72], [N[7], 0.88], [N[9] * 1, 1.04]];
      seq.forEach(([f, t]) => { tone(f, t, 0.35, { type: "sawtooth", gain: 0.1 }); tone(f * 2, t, 0.35, { type: "triangle", gain: 0.2 }); });
      [N[7], N[9], N[11]].forEach(f => tone(f, 1.3, 1.6, { type: "triangle", gain: 0.16 }));
      for (let k = 0; k < 5; k++) noise(1.3 + k * 0.32, 0.3, { gain: 0.08, freq: 1500 + k * 700, q: 0.8 });
    },
    // Level 1000: a rising cosmic shimmer into a bigger, brighter fanfare than Level 600's.
    nova: () => {
      for (let k = 0; k < 12; k++) tone(N[7 + (k % 8)] * (k % 2 ? 2 : 1), k * 0.06, 0.5, { type: "sine", gain: 0.06 });
      const seq = [[N[0], 0.8], [N[4], 0.96], [N[7], 1.12], [N[9], 1.28], [N[7], 1.52], [N[9], 1.68], [N[11], 1.84], [N[14], 2.06]];
      seq.forEach(([f, t]) => { tone(f, t, 0.4, { type: "sawtooth", gain: 0.09 }); tone(f * 2, t, 0.42, { type: "triangle", gain: 0.2 }); });
      [N[7], N[11], N[14]].forEach(f => tone(f, 2.35, 2.2, { type: "triangle", gain: 0.15 }));
      tone(N[0] / 2, 2.35, 2.2, { type: "sine", gain: 0.25 });
      for (let k = 0; k < 7; k++) noise(2.3 + k * 0.28, 0.35, { gain: 0.07, freq: 1200 + k * 900, q: 0.7 });
    },
    pop: () => noise(0, 0.08, { gain: 0.08, freq: 1800, q: 1.5 })
  };
  const CELEBRATION = new Set(["win", "unlock", "aurora", "milestone", "finale", "nova", "pop"]);

  function play(name, arg) {
    const p = prefs();
    if (!unlocked || p.muted || !SOUNDS[name]) return;
    if (CELEBRATION.has(name) ? !p.music : !p.sfx) return;
    init(); if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    try { SOUNDS[name](arg); } catch {}
  }
  window.BoucheAudio = { play, get ready() { return unlocked && !!ctx; } };
})();
