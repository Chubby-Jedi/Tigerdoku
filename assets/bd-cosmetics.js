// BoucheDoku cosmetics: face skins, backdrops, and cosmetic/sound/effects preferences.
// Purely visual. Unlocks are DERIVED from the campaign's last completed level, which this
// file only ever reads; it never writes the campaign save. Its own data lives under one
// separate key, PREF_KEY, so clearing it can never touch progress.
(() => {
  "use strict";
  const PREF_KEY = "bouchedoku-cosmetics-v1";
  const FACE = document.documentElement.classList.contains("bd-redesign") ? "assets/bouche-face-v2.webp" : "assets/bouche-face.webp";
  const NS = "http://www.w3.org/2000/svg";

  // ---------- face skins ----------
  // Overlays are drawn in the face image's own 320x320 coordinates. `fit` shrinks face +
  // accessory together so tall hats stay inside the tile (nothing spills onto neighbors).
  const SKINS = [
    { id: "original", name: "Original Bouche", level: 0, blurb: "The one and only." },
    { id: "shades", name: "Sunglasses Bouche", level: 25, blurb: "Too cool for row conflicts.",
      front: `<rect x="80" y="128" width="77" height="46" rx="19" fill="#0c0e14"/><rect x="164" y="128" width="77" height="46" rx="19" fill="#0c0e14"/><path d="M74 132h172" stroke="#0c0e14" stroke-width="9"/><path d="M80 134 62 146M240 134l18 12" stroke="#0c0e14" stroke-width="8" stroke-linecap="round"/><path d="M95 142l24-7M179 142l24-7" stroke="#9fdcff" stroke-width="6" stroke-linecap="round" opacity=".75"/>` },
    { id: "cowboy", name: "Cowboy Bouche", level: 50, blurb: "This grid ain't big enough for two of us.", fit: [.84, 7],
      front: `<path d="M96 56C94 8 112-28 160-20c48-8 66 28 64 76Z" fill="#8a5a2b"/><path d="M98 38h124v14H98z" fill="#3a2312"/><ellipse cx="160" cy="60" rx="150" ry="24" fill="#a46b35"/><path d="M12 60c50 26 246 26 296 0-50 12-246 12-296 0Z" fill="#6c431f"/><path d="M146-20q14 12 28 0" stroke="#6c431f" stroke-width="7" fill="none"/><path d="M152 39l8-10 8 10-8 10Z" fill="#f2c94c"/>` },
    { id: "pirate", name: "Pirate Bouche", level: 75, blurb: "Arr. X marks every spot.", fit: [.92, 4],
      front: `<path d="M68 66C86-4 234-4 254 66 200 46 120 46 68 66Z" fill="#c8262f"/><circle cx="112" cy="34" r="7" fill="#fff"/><circle cx="160" cy="22" r="7" fill="#fff"/><circle cx="208" cy="34" r="7" fill="#fff"/><path d="M250 60l40 20-12 12ZM250 60l34-8-2 16Z" fill="#9c1b23"/><path d="M62 118 254 92" stroke="#111" stroke-width="6"/><ellipse cx="118" cy="152" rx="31" ry="25" fill="#111"/><path d="M104 146h28" stroke="#333" stroke-width="3"/>` },
    { id: "gold", name: "Golden Bouche", level: 100, blurb: "Solid gold. Probably not edible.", img: "skin-gold",
      front: `<path d="M272 36l7 17 17 7-17 7-7 17-7-17-17-7 17-7Z" fill="#fff6c4"/><path d="M44 230l5 11 11 5-11 5-5 11-5-11-11-5 11-5Z" fill="#ffe27a"/>` },
    { id: "astronaut", name: "Astronaut Bouche", level: 150, blurb: "One small step for Bouche.", fit: [.8, 0],
      back: `<circle cx="160" cy="164" r="166" fill="#bfe6ff" fill-opacity=".2"/>`,
      front: `<circle cx="160" cy="164" r="166" fill="none" stroke="#eef6ff" stroke-width="15"/><path d="M58 78A130 130 0 0 1 148 20" stroke="#fff" stroke-width="13" fill="none" stroke-linecap="round" opacity=".85"/><rect x="74" y="306" width="172" height="34" rx="12" fill="#e8edf3" stroke="#93a1b2" stroke-width="5"/><circle cx="112" cy="323" r="6" fill="#e5443b"/><circle cx="132" cy="323" r="6" fill="#3fbf6f"/><path d="M196 316h30" stroke="#93a1b2" stroke-width="6"/>` },
    { id: "viking", name: "Viking Bouche", level: 200, blurb: "Raids columns. Pillages regions.", fit: [.8, 9],
      front: `<path d="M84 50C44 40 22 2 30-34c18 30 40 50 70 58Z" fill="#f4ecd8" stroke="#b6a37c" stroke-width="5"/><path d="M236 50c40-10 62-48 54-84-18 30-40 50-70 58Z" fill="#f4ecd8" stroke="#b6a37c" stroke-width="5"/><path d="M76 74C78-10 242-10 244 74Z" fill="#9ba4ae" stroke="#5a626b" stroke-width="6"/><path d="M160-4v76" stroke="#5a626b" stroke-width="9"/><path d="M70 66h180v18H70z" fill="#7a5230"/><circle cx="96" cy="75" r="5" fill="#e0cb8e"/><circle cx="128" cy="75" r="5" fill="#e0cb8e"/><circle cx="192" cy="75" r="5" fill="#e0cb8e"/><circle cx="224" cy="75" r="5" fill="#e0cb8e"/>` },
    { id: "wizard", name: "Wizard Bouche", level: 250, blurb: "Casts Region Detect. It's a level 1 spell.", fit: [.72, 15],
      front: `<path d="M92 58 170-96 230 58Z" fill="#5b3aa8"/><path d="M170-96q36 6 48-18" stroke="#5b3aa8" stroke-width="12" fill="none" stroke-linecap="round"/><ellipse cx="160" cy="60" rx="118" ry="20" fill="#43268a"/><path d="M156-6l6 14 15 1-11 9 4 15-14-9-13 9 4-15-11-9 15-1Z" fill="#ffd95e"/><circle cx="196" cy="24" r="6" fill="#ffd95e"/><circle cx="132" cy="36" r="5" fill="#bfe3ff"/><circle cx="176" cy="-40" r="5" fill="#bfe3ff"/>` },
    { id: "hero", name: "Superhero Bouche", level: 300, blurb: "Faster than a speeding Undo.",
      back: `<path d="M40 250C20 300 30 340 60 344h200c30-4 40-44 20-94Z" fill="#c21f39"/>`,
      front: `<path fill="#d7263d" fill-rule="evenodd" d="M66 142c10-26 74-30 94-6 20-24 84-20 94 6 6 30-34 42-62 30-14-6-22-14-32-14s-18 8-32 14c-28 12-68 0-62-30ZM100 150a19 12 0 1 0 38 0a19 12 0 1 0-38 0ZM182 150a19 12 0 1 0 38 0a19 12 0 1 0-38 0Z"/><path d="M66 144 40 132M254 144l26-12" stroke="#d7263d" stroke-width="9" stroke-linecap="round"/>` },
    { id: "neon", name: "Neon Bouche", level: 350, blurb: "Visible from space. Possibly from Level 1.", img: "skin-neon" },
    { id: "robot", name: "Robot Bouche", level: 400, blurb: "BEEP. ONE PER ROW. BOOP.", img: "skin-robot", fit: [.88, 6],
      front: `<path d="M160 6V-26" stroke="#9aa4ad" stroke-width="8"/><circle cx="160" cy="-30" r="12" fill="#ff4b4b"/><rect x="76" y="132" width="168" height="34" rx="10" fill="#102a33" stroke="#7fe7ff" stroke-width="5"/><path d="M92 149h136" stroke="#7fe7ff" stroke-width="6" stroke-linecap="round" opacity=".9"/><rect x="50" y="150" width="22" height="44" rx="6" fill="#9aa4ad"/><rect x="248" y="150" width="22" height="44" rx="6" fill="#9aa4ad"/>` },
    { id: "royal", name: "Royal Bouche", level: 450, blurb: "Rules every region personally.", fit: [.84, 9],
      front: `<path d="M82 66 70-6l48 34 42-58 42 58 48-34-12 72Z" fill="#f2c230" stroke="#b5841b" stroke-width="5" stroke-linejoin="round"/><path d="M82 52h156v18H82z" fill="#d9a520"/><circle cx="160" cy="34" r="10" fill="#d22f5a"/><circle cx="112" cy="44" r="7" fill="#3d8bd8"/><circle cx="208" cy="44" r="7" fill="#2fae6b"/><circle cx="70" cy="-6" r="7" fill="#fff3b0"/><circle cx="160" cy="-30" r="7" fill="#fff3b0"/><circle cx="250" cy="-6" r="7" fill="#fff3b0"/>` },
    { id: "diamond", name: "Diamond Bouche", level: 500, blurb: "Under pressure? Never.", img: "skin-diamond",
      front: `<path d="M268 44l9 21 21 9-21 9-9 21-9-21-21-9 21-9Z" fill="#fff"/><path d="M42 96l6 14 14 6-14 6-6 14-6-14-14-6 14-6Z" fill="#dff6ff"/><path d="M250 250l5 11 11 5-11 5-5 11-5-11-11-5 11-5Z" fill="#c9f1ff"/>` },
    { id: "legend", name: "Legendary Bouche", level: 550, blurb: "Songs will be sung of this beard.", img: "skin-legend", fit: [.86, 4],
      back: `<path d="M160-20c30 40 4 50 30 70 14-30 50-30 40-70 40 30 60 80 40 130 30-10 40-40 40-40 20 80-20 150-60 170H70C30 420-10 350 10 270c0 0 10 30 40 40-20-50 0-100 40-130-10 40 26 40 40 70 26-20 0-30 30-70Z" fill="#ff8a1f" opacity=".85"/>`,
      front: `<path d="M86 70c-10-30 0-50 20-60M234 70c10-30 0-50-20-60" stroke="#3f9b4a" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M92 60l-16-6M88 40l-16-2M98 22l-12-8M228 60l16-6M232 40l16-2M222 22l12-8" stroke="#56b862" stroke-width="9" stroke-linecap="round"/>` },
    { id: "champion", name: "Ultimate Champion Bouche", level: 600, blurb: "600 levels. One legend.", img: "skin-gold skin-champion", fit: [.8, 12],
      back: `<circle cx="160" cy="170" r="160" fill="url(#bdChampGlow)"/>`,
      defs: `<radialGradient id="bdChampGlow"><stop offset="0" stop-color="#fff1a8" stop-opacity=".9"/><stop offset="1" stop-color="#ffcc33" stop-opacity="0"/></radialGradient>`,
      front: `<path d="M84 64 72-14l48 36 40-62 40 62 48-36-12 78Z" fill="#ffd84a" stroke="#a87412" stroke-width="5" stroke-linejoin="round"/><path d="M84 50h152v20H84z" fill="#e2a91f"/><text x="160" y="66" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="22" fill="#6b3f00">600</text><circle cx="160" cy="22" r="10" fill="#ff3d6e"/><path d="M60 300c-30-40-30-100 0-140M260 300c30-40 30-100 0-140" stroke="#e5b23a" stroke-width="10" fill="none" stroke-linecap="round"/>` }
  ];

  // ---------- Beyond 600: rewards for Levels 650-1000 (original artwork from the 1000-level expansion) ----------
  SKINS.push(...[
  {
    "id": "racer",
    "name": "Turbo Racer Bouche",
    "level": 650,
    "blurb": "Pole position. No speed limit.",
    "front": "<path d=\"M41 75Q46 -43 169 -33Q263 -27 274 67L145 58Z\" fill=\"#ff5381\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M124 -31 169 -34 190 55 145 57Z\" fill=\"#fff\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M38 63Q157 14 300 69L287 91Q157 63 56 90Z\" fill=\"#313151\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"88\" cy=\"63\" r=\"7\" fill=\"#81f7ff\"/><g transform=\"translate(320 0) scale(-1 1)\"><circle cx=\"88\" cy=\"63\" r=\"7\" fill=\"#81f7ff\"/></g>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "reef",
    "name": "Reef Diver Bouche",
    "level": 700,
    "blurb": "A pearl from the seventh sea.",
    "front": "<path d=\"M233 147Q289 149 287 83V-18H258V83Q258 113 229 107Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M52 99Q160 72 268 99L258 151Q228 189 172 146H148Q92 189 62 151Z\" fill=\"#145478cc\" stroke=\"#81f7ff\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M76 137 107 104M101 144 119 126\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M76 137 107 104M101 144 119 126\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><circle cx=\"40\" cy=\"56\" r=\"15\" fill=\"#81f7ff\"/><circle cx=\"19\" cy=\"15\" r=\"9\" fill=\"#fff\"/>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "kitsune",
    "name": "Ember Fox Bouche",
    "level": 750,
    "blurb": "Two ears. Nine lives in spirit.",
    "front": "<path d=\"M61 88 31 -56Q99 -39 137 38Z\" fill=\"#ff7136\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M69 48 51 -25 100 30Z\" fill=\"#fff0bd\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M61 88 31 -56Q99 -39 137 38Z\" fill=\"#ff7136\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M69 48 51 -25 100 30Z\" fill=\"#fff0bd\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><path d=\"M55 50Q160 12 265 50L255 82Q160 60 65 82Z\" fill=\"#b73145\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(160 53) scale(0.9333333333333333)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#ffd267\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "lunar",
    "name": "Moon Keeper Bouche",
    "level": 800,
    "blurb": "Keeper of the midnight orbit.",
    "front": "<path d=\"M56 70Q160 -8 264 70L242 87 160 53 78 87Z\" fill=\"#a481ff\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M184 -56A58 58 0 1 0 218 27Q132 43 184 -56Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(193 -9) scale(0.6333333333333333)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#81f7ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(62 21) scale(0.5)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#fff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(320 0) scale(-1 1)\"><g transform=\"translate(62 21) scale(0.5)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#fff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g></g>",
    "back": "<g transform=\"translate(37 178) scale(0.8)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#a481ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(320 0) scale(-1 1)\"><g transform=\"translate(37 178) scale(0.8)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#a481ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g></g>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "bloom",
    "name": "Lotus Sage Bouche",
    "level": 850,
    "blurb": "A rare bloom above the clouds.",
    "front": "<path d=\"M160 69Q62 97 17 8Q117 -4 160 69Z\" fill=\"#40cf9d\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M160 66Q72 60 73 -35Q165 -13 160 66Z\" fill=\"#ff5381\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M160 69Q62 97 17 8Q117 -4 160 69Z\" fill=\"#40cf9d\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M160 66Q72 60 73 -35Q165 -13 160 66Z\" fill=\"#ff5381\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><path d=\"M160 72Q97 10 160 -69Q223 10 160 72Z\" fill=\"#ffacd6\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"160\" cy=\"51\" r=\"20\" fill=\"#ffd267\"/><circle cx=\"153\" cy=\"44\" r=\"7\" fill=\"#fff\"/>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "stormlord",
    "name": "Storm Lord Bouche",
    "level": 900,
    "blurb": "Thunder in both ears.",
    "front": "<path d=\"M60 178 9 93 47 93 15 5 103 105 66 105 92 178Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"63\" cy=\"163\" r=\"33\" fill=\"#202354\"/><circle cx=\"63\" cy=\"163\" r=\"23\" fill=\"#81f7ff\"/><circle cx=\"63\" cy=\"163\" r=\"11\" fill=\"#2855bc\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M60 178 9 93 47 93 15 5 103 105 66 105 92 178Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"63\" cy=\"163\" r=\"33\" fill=\"#202354\"/><circle cx=\"63\" cy=\"163\" r=\"23\" fill=\"#81f7ff\"/><circle cx=\"63\" cy=\"163\" r=\"11\" fill=\"#2855bc\"/></g><path d=\"M58 103C52 -64 268 -64 262 103\" fill=\"none\" stroke=\"#6175fa\" stroke-width=\"22\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(160 2) scale(0.9333333333333333)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#81f7ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "phoenix",
    "name": "Solar Phoenix Bouche",
    "level": 950,
    "blurb": "Born again in a blaze of gold.",
    "front": "<path d=\"M160 61 62 68 12 -35 103 11 99 -49Z\" fill=\"#ff642f\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M134 52 75 47 45 0Z\" fill=\"#ffd267\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M160 61 62 68 12 -35 103 11 99 -49Z\" fill=\"#ff642f\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M134 52 75 47 45 0Z\" fill=\"#ffd267\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><path d=\"M160 85Q99 41 160 -70Q221 41 160 85Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(160 32) scale(1.0333333333333334)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#fff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>",
    "back": "<path d=\"M95 223Q9 205 1 78L88 147 32 133Q28 173 104 194Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M88 175 14 101 80 142Z\" fill=\"#fff8c6\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M95 223Q9 205 1 78L88 147 32 133Q28 173 104 194Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M88 175 14 101 80 142Z\" fill=\"#fff8c6\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g>",
    "fit": [
      0.77,
      11
    ]
  },
  {
    "id": "nova",
    "name": "Supernova Sovereign Bouche",
    "level": 1000,
    "blurb": "One thousand worlds. One crown.",
    "front": "<path d=\"M56 65 23 -33 115 7 160 -78 205 7 297 -33 264 65Z\" fill=\"#6435b1\" stroke=\"#ffd267\" stroke-width=\"12\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M58 46Q160 18 262 46L255 78Q160 55 65 78Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><circle cx=\"94\" cy=\"54\" r=\"10\" fill=\"#ff5381\"/><g transform=\"translate(32 -29) scale(0.6)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#fff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(320 0) scale(-1 1)\"><circle cx=\"94\" cy=\"54\" r=\"10\" fill=\"#ff5381\"/><g transform=\"translate(32 -29) scale(0.6)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#fff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g></g><g transform=\"translate(160 7) scale(1.6666666666666667)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#81f7ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><circle cx=\"160\" cy=\"8\" r=\"11\" fill=\"#fff\"/>",
    "back": "<path d=\"M95 223Q9 205 1 78L88 147 32 133Q28 173 104 194Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M88 175 14 101 80 142Z\" fill=\"#fff8c6\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><g transform=\"translate(320 0) scale(-1 1)\"><path d=\"M95 223Q9 205 1 78L88 147 32 133Q28 173 104 194Z\" fill=\"#ffd267\" stroke=\"#231c3b\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/><path d=\"M88 175 14 101 80 142Z\" fill=\"#fff8c6\" stroke=\"none\" stroke-width=\"6\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(16 230) scale(0.6)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#81f7ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g><g transform=\"translate(320 0) scale(-1 1)\"><g transform=\"translate(16 230) scale(0.6)\"><path d=\"M0 -33 8 -9 30 0 8 9 0 33 -8 9 -30 0 -8 -9Z\" fill=\"#81f7ff\" stroke=\"#fff7d8\" stroke-width=\"3\" stroke-linejoin=\"round\" stroke-linecap=\"round\"/></g></g>",
    "fit": [
      0.77,
      11
    ]
  }
]);

  // ---------- backdrops (cosmetic themes for the page background) ----------
  // Unlock order. All 16 regular scenes are earned by Level 98. Aurora Borealis is the exclusive
  // login reward (3 signed-in days in a row, bd-aurora.js): its level stays Infinity unless
  // earned, so no campaign level ever unlocks it and "Match the level" never picks it.
  const BACKDROPS = [
    { id: "auto", name: "Match the level", level: 0, blurb: "Each level's own theme." },
    { id: "sunset", name: "Sunset", level: 3, blurb: "Orange, pink and purple skies." },
    { id: "fireflies", name: "Firefly Hollow", level: 8, blurb: "Golden sparks between the pines." },
    { id: "ocean", name: "Ocean", level: 13, blurb: "Drifting bubbles and sunbeams." },
    { id: "metro", name: "Midnight Metro", level: 18, blurb: "Neon windows after the last train." },
    { id: "candy", name: "Candy", level: 23, blurb: "Sprinkles everywhere." },
    { id: "mesa", name: "Red Rock Run", level: 28, blurb: "Sandstone towers in copper light." },
    { id: "winter", name: "Winter", level: 33, blurb: "Gentle falling snow." },
    { id: "sakura", name: "Sakura Mirror", level: 38, blurb: "Petals over a moonlit lake." },
    { id: "volcano", name: "Volcano", level: 43, blurb: "Warm glowing embers." },
    { id: "prismcave", name: "Crystal Grotto", level: 48, blurb: "Amethyst spires in blue mist." },
    { id: "space", name: "Deep Space", level: 53, blurb: "Twinkling stars and far galaxies." },
    { id: "lanterns", name: "Lantern Festival", level: 58, blurb: "Paper lights above the rooftops." },
    { id: "aurora", name: "Polar Lights", level: 68, blurb: "Emerald ribbons across the peaks." },
    { id: "jellies", name: "Jellyfish Drift", level: 78, blurb: "Luminous bells in midnight water." },
    { id: "balloons", name: "Cloud Parade", level: 88, blurb: "Striped balloons on a violet dawn." },
    { id: "clocktower", name: "Clockwork City", level: 98, blurb: "Brass clock faces under a starry sky." },
    { id: "borealis", name: "Aurora Borealis", level: Infinity, exclusive: true,
      blurb: "Three days in a row under the northern lights.", lockText: "Sign in 3 days in a row to unlock" }
  ];

  // ---------- preferences (separate key; never the campaign save) ----------
  const DEFAULTS = { v: 1, skin: "original", random: false, backdrop: "auto", bgRandom: false, fx: null, patterns: false,
                     sound: { muted: false, volume: 0.55, sfx: true, music: true }, seen: [], greeted: false };
  function load() {
    let raw = {};
    try { raw = JSON.parse(localStorage.getItem(PREF_KEY) || "{}") || {}; } catch { raw = {}; }
    const p = Object.assign({}, DEFAULTS, typeof raw === "object" && !Array.isArray(raw) ? raw : {});
    p.sound = Object.assign({}, DEFAULTS.sound, raw && typeof raw.sound === "object" ? raw.sound : {});
    if (!Array.isArray(p.seen)) p.seen = [];
    if (!["full", "reduced", "off", null].includes(p.fx)) p.fx = null;
    p.sound.volume = Math.min(1, Math.max(0, Number(p.sound.volume) || 0));
    return p;
  }
  let prefs = load();
  const listeners = new Set();
  function save() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {}
    listeners.forEach(f => { try { f(prefs); } catch (e) { console.warn(e); } });
  }
  function set(patch) {
    const next = { ...prefs, ...patch };
    if (patch.sound) next.sound = { ...prefs.sound, ...patch.sound };
    prefs = next;
    save();
  }

  // ---------- eligibility: derived from last completed level, read-only ----------
  const earned = (list, last) => list.filter(x => x.level <= (last | 0));
  const isEarned = (item, last) => item.level <= (last | 0);
  const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];
  // Skin for a level: the chosen one if earned, a stable random pick if random is on.
  function skinFor(level, last) {
    const have = earned(SKINS, last);
    if (prefs.random && have.length > 1) { const h = ((level | 0) * 2654435761) >>> 0; return have[h % have.length]; }
    const sk = skinById(prefs.skin);
    return isEarned(sk, last) ? sk : SKINS[0];
  }

  // ---------- rendering ----------
  function overlay(skin, part) {
    const body = skin[part]; if (!body) return null;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 320 320"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("focusable", "false");
    svg.setAttribute("class", "bd-skin bd-skin-" + part);
    svg.innerHTML = (skin.defs ? "<defs>" + skin.defs + "</defs>" : "") + body;    // static, trusted markup from this file
    return svg;
  }
  // Decorate one face <img> (already in a tile) with a skin. Safe to call repeatedly.
  function dress(img, skin) {
    const host = img.parentNode; if (!host) return;
    host.querySelectorAll(":scope > .bd-skin").forEach(e => e.remove());
    img.className = "bd-face" + (skin.img ? " " + skin.img : "");
    // Face and accessory share one fit transform (a CSS variable, so animations can build on it).
    const t = skin.fit ? "translateY(" + skin.fit[1] + "%) scale(" + skin.fit[0] + ")" : "translate(0, 0)";
    img.style.setProperty("--fit", t);
    const back = overlay(skin, "back"), front = overlay(skin, "front");
    if (back) { back.style.setProperty("--fit", t); host.insertBefore(back, img); }
    if (front) { front.style.setProperty("--fit", t); img.after(front); }
  }
  // A standalone preview (for the collection, win popup and finale).
  function preview(skin, size = 72, locked = false) {
    const box = document.createElement("span");
    box.className = "bd-preview" + (locked ? " locked" : "");
    box.style.setProperty("--s", size + "px");
    const img = new Image(); img.src = FACE; img.alt = ""; img.draggable = false;
    box.append(img); dress(img, skin);
    return box;
  }

  window.BoucheCosmetics = {
    PREF_KEY, SKINS, BACKDROPS, get prefs() { return prefs; }, set, onChange: f => listeners.add(f),
    earned, isEarned, skinById, skinFor, dress, preview, reload() { prefs = load(); }
  };
})();
