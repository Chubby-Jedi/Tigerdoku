// Tests supabase/expansion-1000.sql on a FRESH, disposable local database built the way production
// is today (schema + seed + mixed campaign + 600-level expansion + nickname rule), with seeded test
// players. LOCAL ONLY: it drops and recreates the database named below. Never point it at Supabase.
// Usage: PGADMIN=postgres://postgres@localhost:5433/postgres node supabase/tests/expansion-1000-test.cjs
"use strict";
const { Pool } = require("pg");
const { execFileSync } = require("child_process");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
const eng = require(path.join(ROOT, "tools/engine.cjs"));
const exp = require(path.join(ROOT, "campaign-expansion-v1.json"));
const DB = "bd_exp1000_test";
const ADMIN = process.env.PGADMIN || "postgres://postgres@localhost:5433/postgres";
const URL = ADMIN.replace(/\/[^/]*$/, "/" + DB);
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  [" + extra + "]" : "")); };
const psqlFile = f => execFileSync("psql", [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(ROOT, f)], { stdio: ["ignore", "pipe", "pipe"] });
const psqlTry = f => { try { psqlFile(f); return ""; } catch (e) { return String(e.stderr || e.message); } };
// Like the Supabase SQL editor seemed to: every top-level statement runs on its own connection
// in autocommit, so nothing (transactions, temp tables) carries over between statements.
function splitSql(text) {
  const out = []; let cur = "", tag = null;
  for (let i = 0; i < text.length; i++) {
    if (!tag && text.startsWith("--", i)) { const j = text.indexOf("\n", i); i = j < 0 ? text.length : j; cur += "\n"; continue; }
    const m = text.slice(i).match(/^\$[A-Za-z_]*\$/);
    if (m) { if (!tag) tag = m[0]; else if (m[0] === tag) tag = null; cur += m[0]; i += m[0].length - 1; continue; }
    if (!tag && text[i] === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += text[i];
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function psqlEachStatement(f) {
  for (const st of splitSql(require("fs").readFileSync(path.join(ROOT, f), "utf8"))) {
    if (/^(begin|commit)$/i.test(st)) continue;                       // the editor's own handling of these
    try { execFileSync("psql", [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", "-"], { input: st + ";\n", stdio: ["pipe", "pipe", "pipe"], maxBuffer: 64e6 }); }
    catch (e) { return String(e.stderr || e.message); }
  }
  return "";
}
const sol = lv => { const L = exp.levels[lv - 101]; return eng.solve(L.regions.flat(), L.size, 1)[0]; };
const U = k => "00000000-0000-4000-8000-00000000e" + String(k).padStart(3, "0");

(async () => {
  // ---------- build a production-shaped database ----------
  const admin = new Pool({ connectionString: ADMIN, max: 1 });
  await admin.query(`drop database if exists ${DB}`); await admin.query(`create database ${DB}`); await admin.end();
  for (const f of ["supabase/tests/local-shim.sql", "supabase/schema.sql", "supabase/campaign-seed.sql", "supabase/mixed-campaign.sql", "supabase/expansion-600.sql", "supabase/nickname-required.sql"]) psqlFile(f);
  const pool = new Pool({ connectionString: URL, max: 6 });
  const q = async (s, a) => (await pool.query(s, a)).rows;
  async function as(who, sql, params = []) {
    const c = await pool.connect();
    try {
      await c.query("begin");
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(who ? { sub: who, role: "authenticated" } : { role: "anon" })]);
      await c.query("set local role " + (who ? "authenticated" : "anon"));
      const r = await c.query(sql, params); await c.query("commit");
      return { r: r.rows[0] && r.rows[0].r };
    } catch (e) { await c.query("rollback").catch(() => {}); return { err: e.message }; } finally { c.release(); }
  }
  const submit = (who, lv, cells) => as(who, "select public.bd_submit_run('mixed-v2', $1, $2::int[]) r", [lv, cells]);
  const me = who => as(who, "select public.bd_me_run('mixed-v2') r").then(x => x.r);

  ok("pre-expansion database has exactly 600 boards", (await q("select count(*)::int n from bd_private.campaign"))[0].n === 600);
  // Seed test players: champion at 600, 599, 202, a classic score, an unnamed account; hints too.
  const players = [[1, "Champ Tester", 600], [2, "Almost Tester", 599], [3, "Mid Tester", 202], [4, "New player", 37]];
  for (const [k, name, lv] of players) {
    await q("insert into auth.users(id) values ($1)", [U(k)]);
    await q("insert into bd_private.players values ($1, $2, $3)", [U(k), name, k === 3 ? 42 : 0]);
    await q("insert into bd_private.progress values ($1, 'mixed-v2', $2)", [U(k), lv]);
  }
  await q("insert into bd_private.hints values ($1, 5, 7), ($1, 600, 3), ($2, 599, 1)", [U(1), U(2)]);
  const snap = async () => JSON.stringify([await q("select * from bd_private.players order by id"), await q("select * from bd_private.progress order by player_id"), await q("select * from bd_private.hints order by player_id, board")]);
  const boardsSnap = async () => JSON.stringify(await q("select level, size, regions from bd_private.campaign where level <= 600 order by level")) + JSON.stringify(await q("select * from bd_private.campaign_order where level <= 600 order by level"));
  const before = await snap(), boards0 = await boardsSnap();
  const board0 = await as(null, "select public.bd_leaderboard_run('mixed-v2', 200) r");
  ok("before: Level 601 can't be submitted (cap is 600)", /no_such_level|check|violat/.test((await submit(U(1), 601, sol(601))).err || ""));

  // ---------- apply ----------
  const statements = splitSql(require("fs").readFileSync(path.join(ROOT, "supabase/expansion-1000.sql"), "utf8"));
  ok("expansion-1000.sql is a single statement (all-or-nothing in any editor)", statements.length === 1 && /^do \$migration\$/.test(statements[0]), statements.length);
  const e1 = psqlEachStatement("supabase/expansion-1000.sql");
  ok("expansion-1000.sql applies cleanly, run statement-by-statement like the Supabase editor", e1 === "", e1.slice(0, 300));
  // Guarded rollback: allowed now (nobody past 600 yet), then re-apply.
  const snapR = await snap();
  const r1 = psqlEachStatement("supabase/rollback-expansion-1000.sql");
  ok("rollback before anyone passes 600: back to 600 boards, player data unchanged", r1 === "" && (await q("select count(*)::int n from bd_private.campaign"))[0].n === 600 && (await snap()) === snapR, r1.slice(0, 200));
  const e1b = psqlEachStatement("supabase/expansion-1000.sql");
  ok("expansion re-applies after a rollback", e1b === "" && (await q("select count(*)::int n from bd_private.campaign"))[0].n === 1000, e1b.slice(0, 200));
  ok("after: 1000 boards and 1000 Mixed order entries", (await q("select count(*)::int n from bd_private.campaign"))[0].n === 1000 && (await q("select count(*)::int n from bd_private.campaign_order where campaign='mixed-v2'"))[0].n === 1000);
  ok("players, progress and hints byte-for-byte unchanged", (await snap()) === before);
  ok("Levels 1-600 boards and order unchanged", (await boardsSnap()) === boards0);
  ok("new boards 601-1000 match campaign-expansion-v1.json", JSON.stringify((await q("select level, size, regions from bd_private.campaign where level > 600 order by level")).map(r => [r.level, r.size, r.regions.join()])) === JSON.stringify(exp.levels.slice(500).map(L => [L.level, L.size, L.regions.flat().join()])));
  const board1 = await as(null, "select public.bd_leaderboard_run('mixed-v2', 200) r");
  ok("leaderboard identical before and after", JSON.stringify(board0.r) === JSON.stringify(board1.r), JSON.stringify(board1.r).slice(0, 200));
  ok("champion still 600 and rank 1; 599 and 202 unchanged", (await me(U(1))).level === 600 && (await me(U(1))).rank === 1 && (await me(U(2))).level === 599 && (await me(U(3))).level === 202);
  ok("champion's hints still recorded", (await me(U(1))).hints.length === 2);

  // ---------- play on through the server's own checks ----------
  ok("champion: wrong placement for 601 rejected", /rule_|wrong_count|bad_cell/.test((await submit(U(1), 601, sol(601).map((c, i) => i === 0 ? (c + 1) % exp.levels[500].size : c))).err || ""));
  ok("champion: can't skip to 650", /not_next_level/.test((await submit(U(1), 650, sol(650))).err || ""));
  const r601 = await submit(U(1), 601, sol(601));
  ok("champion: verified 601 accepted -> 601", r601.r && r601.r.recorded === true && r601.r.level === 601, JSON.stringify(r601));
  ok("599 player: 600 accepted, then 601", (await submit(U(2), 600, (() => { const L = exp.levels[499]; return eng.solve(L.regions.flat(), L.size, 1)[0]; })())).r?.level === 600 && (await submit(U(2), 601, sol(601))).r?.level === 601);
  let lvl = 601, bad = "";
  for (let lv = 602; lv <= 1000; lv++) { const r = await submit(U(1), lv, sol(lv)); if (!r.r || r.r.level !== lv) { bad = lv + " " + JSON.stringify(r); break; } lvl = lv; }
  ok("champion: every level 602-1000 accepted in order by the server's solution check", lvl === 1000 && !bad, bad);
  ok("1000 is final: replay is a no-op, 1001 doesn't exist", (await submit(U(1), 1000, sol(1000))).r?.recorded === false && /no_such_level|not_next_level|check|violat/.test((await submit(U(1), 1001, sol(1000))).err || ""));
  const lb = await as(null, "select public.bd_leaderboard_run('mixed-v2', 200) r");
  ok("leaderboard shows 1000 at rank 1, 601 next", lb.r[0].level === 1000 && lb.r[0].name === "Champ Tester" && lb.r[1].level === 601, JSON.stringify(lb.r.slice(0, 3)));
  ok("unnamed account still hidden from the board", !lb.r.some(r => /new player/i.test(r.name)));
  ok("hint on a new board works (board 750)", (await as(U(3), "select public.bd_use_hint(750, 4) r")).r?.cell === 4);

  // ---------- re-running is safe; the old file refuses ----------
  const snapMid = await snap();
  const e2 = psqlEachStatement("supabase/expansion-1000.sql");
  ok("re-running expansion-1000.sql: succeeds and changes no player data", e2 === "" && (await snap()) === snapMid, e2.slice(0, 200));
  const r2 = psqlEachStatement("supabase/rollback-expansion-1000.sql");
  ok("rollback refuses once anyone is past 600, nothing changed", /progress past Level 600/.test(r2) && (await snap()) === snapMid && (await q("select count(*)::int n from bd_private.campaign"))[0].n === 1000, r2.slice(0, 200));
  const e3 = psqlTry("supabase/expansion-600.sql");
  ok("old expansion-600.sql now refuses to run, nothing changed", /already has Levels 601-1000/.test(e3) && (await snap()) === snapMid && (await q("select count(*)::int n from bd_private.campaign"))[0].n === 1000);
  // ---------- refuses if the server's 101-600 differ from the file ----------
  await q("update bd_private.campaign set regions = regions[2:array_length(regions,1)] || regions[1:1] where level = 300");
  const e4 = psqlEachStatement("supabase/expansion-1000.sql");
  ok("a server whose Levels 101-600 differ is refused, nothing changed", /differ from campaign-expansion-v1.json/.test(e4) && (await snap()) === snapMid, e4.slice(0, 200));

  await pool.end();
  const admin2 = new Pool({ connectionString: ADMIN, max: 1 }); await admin2.query(`drop database if exists ${DB}`); await admin2.end();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
