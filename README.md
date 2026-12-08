[index.html](https://github.com/user-attachments/files/36063166/index.html)

<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tigerdoku</title>
<style>
  :root {
    --bg: #14100a;
    --panel: #221a10;
    --orange: #f28c1b;
    --cream: #fff1dc;
    --muted: #a8977f;
    --bad: #ff5a4d;
    --good: #5fd38d;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--cream);
    font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
    display: flex; flex-direction: column; align-items: center;
    padding: 16px 12px 40px;
  }
  h1 { margin: 0; color: var(--orange); letter-spacing: 2px; font-size: 2rem; }
  .sub { color: var(--muted); font-size: .9rem; margin: 2px 0 12px; }
  .levels { display: flex; gap: 6px; margin-bottom: 10px; }
  .levels button, .pad button, .btn {
    background: var(--panel); color: var(--cream); border: 2px solid #3a2c1a;
    border-radius: 8px; font-size: 1rem; cursor: pointer; padding: 8px 12px;
  }
  .levels button.active { background: var(--orange); color: #1a1209; border-color: var(--orange); font-weight: 700; }
  .btn:hover, .pad button:hover { border-color: var(--orange); }
  .timer { font-size: 1.4rem; font-variant-numeric: tabular-nums; margin-bottom: 8px; }

  #grid {
    display: grid; grid-template-columns: repeat(6, 1fr);
    width: min(92vw, 400px); aspect-ratio: 1;
    border: 4px solid var(--orange); border-radius: 6px; background: var(--panel);
  }
  .cell {
    display: flex; align-items: center; justify-content: center;
    font-size: clamp(1.4rem, 7vw, 2.2rem); cursor: pointer; user-select: none;
    border: 1px solid #3a2c1a;
  }
  .cell.rb { border-right: 3px solid var(--orange); }
  .cell.bb { border-bottom: 3px solid var(--orange); }
  .cell.given { font-weight: 800; color: var(--cream); background: #2c2113; }
  .cell.user { color: #ffc46b; }
  .cell.peer { background: #33260f; }
  .cell.sel { background: #5a3a0c; outline: 2px solid var(--orange); outline-offset: -2px; }
  .cell.conflict { color: var(--bad); }

  .pad { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; width: min(92vw, 400px); margin-top: 12px; }
  .pad button { padding: 10px 0; font-size: 1.2rem; }

  .panel {
    width: min(92vw, 400px); margin-top: 16px; background: var(--panel);
    border: 2px solid #3a2c1a; border-radius: 10px; padding: 14px;
  }
  .panel h2 { margin: 0 0 8px; font-size: 1.1rem; color: var(--orange); }
  .hidden { display: none; }
  #name { width: 100%; padding: 10px; border-radius: 8px; border: 2px solid #3a2c1a; background: #120d07; color: var(--cream); font-size: 1rem; margin: 8px 0; }
  .row { display: flex; gap: 8px; }
  .row .btn { flex: 1; }
  #msg { color: var(--muted); font-size: .9rem; min-height: 1.2em; margin-top: 6px; }
  ol { margin: 0; padding-left: 1.4rem; }
  li { padding: 3px 0; display: list-item; }
  li span.t { float: right; font-variant-numeric: tabular-nums; color: var(--muted); }
  .win { color: var(--good); font-weight: 700; }
</style>
</head>
<body>

<h1>TIGERDOKU</h1>
<div class="sub" id="dateLabel"></div>

<div class="levels" id="levels"></div>
<div class="timer" id="timer">0:00</div>
<div id="grid"></div>
<div class="pad" id="pad"></div>

<div class="panel hidden" id="winPanel">
  <h2 class="win">Solved!</h2>
  <div id="winTime"></div>
  <input id="name" maxlength="12" placeholder="Your name (max 12)">
  <div class="row">
    <button class="btn" id="submitBtn">Submit score</button>
    <button class="btn" id="nextBtn">Next level</button>
  </div>
  <div id="msg"></div>
</div>

<div class="panel">
  <h2>Today's leaderboard (<span id="lbLevel"></span>)</h2>
  <ol id="board"><li>Loading...</li></ol>
</div>

<script>
// ===== CONFIG =====
// Paste your Apps Script web app URL here (the one ending in /exec).
// Leave it empty to play without a leaderboard.
const API_URL = "";

// ===== BOARD CONSTANTS (6x6, boxes are 2 rows x 3 columns) =====
const N = 6, BOX_R = 2, BOX_C = 3, SIZE = N * N;
const MAX_LEVEL = 5;
const CLUES_BY_LEVEL = [0, 22, 19, 16, 14, 12]; // index = level

// ===== SEEDED RANDOM =====
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ===== PEERS (cells that share a row, column, or box) =====
function boxOf(i) {
  const r = Math.floor(i / N), c = i % N;
  return Math.floor(r / BOX_R) * (N / BOX_C) + Math.floor(c / BOX_C);
}
const PEERS = [];
for (let i = 0; i < SIZE; i++) {
  const list = [];
  for (let j = 0; j < SIZE; j++) {
    if (j === i) continue;
    if (Math.floor(j / N) === Math.floor(i / N) || j % N === i % N || boxOf(j) === boxOf(i)) list.push(j);
  }
  PEERS.push(list);
}
function canPlace(g, i, v) {
  for (const p of PEERS[i]) if (g[p] === v) return false;
  return true;
}

// ===== GENERATOR =====
function fillGrid(g, rng) {
  const idx = g.indexOf(0);
  if (idx < 0) return true;
  for (const v of shuffle([1, 2, 3, 4, 5, 6], rng)) {
    if (canPlace(g, idx, v)) {
      g[idx] = v;
      if (fillGrid(g, rng)) return true;
      g[idx] = 0;
    }
  }
  return false;
}
function countSolutions(g, limit) {
  const idx = g.indexOf(0);
  if (idx < 0) return 1;
  let n = 0;
  for (let v = 1; v <= N; v++) {
    if (canPlace(g, idx, v)) {
      g[idx] = v;
      n += countSolutions(g, limit - n);
      g[idx] = 0;
      if (n >= limit) return n;
    }
  }
  return n;
}
function generate(dateStr, level) {
  const rng = mulberry32(hashStr(dateStr + "#" + level));
  const solution = new Array(SIZE).fill(0);
  fillGrid(solution, rng);
  const puzzle = solution.slice();
  const order = shuffle([...Array(SIZE).keys()], rng);
  let clues = SIZE;
  const target = CLUES_BY_LEVEL[level];
  for (const i of order) {
    if (clues <= target) break;
    const keep = puzzle[i];
    puzzle[i] = 0;
    if (countSolutions(puzzle.slice(), 2) !== 1) puzzle[i] = keep; // removal broke uniqueness, undo
    else clues--;
  }
  return { puzzle, solution };
}

// ===== STATE =====
const today = (() => {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
})();

let level = 1, puzzle, solution, vals, selected = -1;
let startTime = 0, elapsed = 0, timerId = null, done = false, submitted = false;

// ===== DOM =====
const $ = id => document.getElementById(id);
const gridEl = $("grid"), cells = [];

for (let i = 0; i < SIZE; i++) {
  const c = document.createElement("div");
  c.className = "cell";
  const r = Math.floor(i / N), col = i % N;
  if (col % BOX_C === BOX_C - 1 && col !== N - 1) c.classList.add("rb");
  if (r % BOX_R === BOX_R - 1 && r !== N - 1) c.classList.add("bb");
  c.addEventListener("click", () => { selected = i; paint(); });
  gridEl.appendChild(c);
  cells.push(c);
}

const padEl = $("pad");
for (let v = 1; v <= N; v++) {
  const b = document.createElement("button");
  b.textContent = v;
  b.addEventListener("click", () => enter(v));
  padEl.appendChild(b);
}
const eraseBtn = document.createElement("button");
eraseBtn.textContent = "X";
eraseBtn.title = "Erase";
eraseBtn.addEventListener("click", () => enter(0));
padEl.appendChild(eraseBtn);

const levelsEl = $("levels");
for (let l = 1; l <= MAX_LEVEL; l++) {
  const b = document.createElement("button");
  b.textContent = l;
  b.addEventListener("click", () => startLevel(l));
  levelsEl.appendChild(b);
}

$("dateLabel").textContent = "Daily puzzle: " + today;

// ===== GAMEPLAY =====
function startLevel(l) {
  level = l;
  const g = generate(today, level);
  puzzle = g.puzzle; solution = g.solution;
  vals = puzzle.slice();
  selected = -1; done = false; submitted = false;
  elapsed = 0; startTime = Date.now();
  clearInterval(timerId);
  timerId = setInterval(tick, 250);
  $("winPanel").classList.add("hidden");
  $("msg").textContent = "";
  $("submitBtn").disabled = false;
  [...levelsEl.children].forEach((b, i) => b.classList.toggle("active", i + 1 === level));
  $("lbLevel").textContent = "Level " + level;
  paint();
  loadBoard();
}

function enter(v) {
  if (done || selected < 0 || puzzle[selected] !== 0) return;
  vals[selected] = v;
  paint();
  if (vals.every((x, i) => x === solution[i])) win();
}

function conflicts() {
  const bad = new Set();
  for (let i = 0; i < SIZE; i++) {
    if (!vals[i]) continue;
    for (const p of PEERS[i]) if (vals[p] === vals[i]) { bad.add(i); break; }
  }
  return bad;
}

function paint() {
  const bad = conflicts();
  const peerSet = selected >= 0 ? new Set(PEERS[selected]) : new Set();
  for (let i = 0; i < SIZE; i++) {
    const c = cells[i];
    c.textContent = vals[i] || "";
    c.classList.toggle("given", puzzle[i] !== 0);
    c.classList.toggle("user", puzzle[i] === 0 && vals[i] !== 0);
    c.classList.toggle("sel", i === selected);
    c.classList.toggle("peer", peerSet.has(i));
    c.classList.toggle("conflict", bad.has(i));
  }
}

function fmt(s) {
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
function tick() {
  if (done) return;
  elapsed = Math.floor((Date.now() - startTime) / 1000);
  $("timer").textContent = fmt(elapsed);
}

function win() {
  done = true;
  clearInterval(timerId);
  elapsed = Math.floor((Date.now() - startTime) / 1000);
  $("timer").textContent = fmt(elapsed);
  $("winTime").textContent = "Level " + level + " cleared in " + fmt(elapsed) + ".";
  try { $("name").value = localStorage.getItem("tigerdoku_name") || ""; } catch (e) {}
  $("nextBtn").style.display = level < MAX_LEVEL ? "" : "none";
  $("winPanel").classList.remove("hidden");
  if (!API_URL) {
    $("msg").textContent = "Leaderboard not connected yet (set API_URL).";
    $("submitBtn").disabled = true;
  }
}

// ===== LEADERBOARD =====
async function submitScore() {
  if (!API_URL || submitted) return;
  const name = $("name").value.trim();
  if (!name) { $("msg").textContent = "Enter a name first."; return; }
  try { localStorage.setItem("tigerdoku_name", name); } catch (e) {}
  $("submitBtn").disabled = true;
  $("msg").textContent = "Submitting...";
  try {
    // text/plain avoids the CORS preflight that Apps Script can't answer
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ name, date: today, level, seconds: elapsed, solution: vals.join("") })
    });
    const data = await res.json();
    if (data.ok) { submitted = true; $("msg").textContent = "Score saved."; loadBoard(); }
    else { $("msg").textContent = "Rejected: " + (data.error || "unknown"); $("submitBtn").disabled = false; }
  } catch (e) {
    $("msg").textContent = "Couldn't reach the leaderboard. Try again.";
    $("submitBtn").disabled = false;
  }
}

async function loadBoard() {
  const list = $("board");
  if (!API_URL) { list.innerHTML = "<li>Leaderboard not connected yet.</li>"; return; }
  list.innerHTML = "<li>Loading...</li>";
  try {
    const res = await fetch(API_URL + "?date=" + today + "&level=" + level);
    const data = await res.json();
    list.innerHTML = "";
    if (!data.scores || !data.scores.length) { list.innerHTML = "<li>No scores yet. Be first.</li>"; return; }
    for (const s of data.scores) {
      const li = document.createElement("li");
      li.textContent = s.name;
      const t = document.createElement("span");
      t.className = "t";
      t.textContent = fmt(s.seconds);
      li.appendChild(t);
      list.appendChild(li);
    }
  } catch (e) {
    list.innerHTML = "<li>Couldn't load scores.</li>";
  }
}

$("submitBtn").addEventListener("click", submitScore);
$("nextBtn").addEventListener("click", () => startLevel(level + 1));

// ===== KEYBOARD =====
document.addEventListener("keydown", e => {
  if (e.target.tagName === "INPUT") return;
  if (e.key >= "1" && e.key <= "6") enter(Number(e.key));
  else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") enter(0);
  else if (e.key.startsWith("Arrow")) {
    e.preventDefault();
    if (selected < 0) selected = 0;
    else {
      const r = Math.floor(selected / N), c = selected % N;
      if (e.key === "ArrowUp" && r > 0) selected -= N;
      if (e.key === "ArrowDown" && r < N - 1) selected += N;
      if (e.key === "ArrowLeft" && c > 0) selected -= 1;
      if (e.key === "ArrowRight" && c < N - 1) selected += 1;
    }
    paint();
  }
});

startLevel(1);
</script>
</body>
</html>
