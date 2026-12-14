// Tests mixed-campaign.sql against a LOCAL Postgres loaded with local-shim.sql,
// schema.sql, campaign-seed.sql and mixed-campaign.sql. Run sql-test.cjs too:
// it checks the original functions, which this file must not change.
// Usage: PGURL=postgres://postgres@localhost:5433/bd node supabase/tests/mixed-test.cjs
"use strict";
const { Pool } = require("pg");
const path = require("path");
const eng = require(path.join(__dirname, "../../tools/engine.cjs"));
const camp = require(path.join(__dirname, "../../campaign-v1.json"));
const order = require(path.join(__dirname, "../../campaign-mixed-v2.json"));
const pool = new Pool({ connectionString: process.env.PGURL, max: 6 });

const A = "00000000-0000-4000-8000-0000000000a1";
const B = "00000000-0000-4000-8000-0000000000b1";
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  [" + extra + "]" : "")); };
const solB = board => { const L = camp.levels[board - 1]; return eng.solve(L.regions.flat(), L.size, 1)[0]; };
const srcOf = lv => order.levels[lv - 1].sourceLevel;

async function as(who, sql, params = []) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)",
      [JSON.stringify(who ? { sub: who, role: "authenticated" } : { role: "anon" })]);
    await c.query("set local role " + (who ? "authenticated" : "anon"));
    const r = await c.query(sql, params);
    await c.query("commit");
    return { r: r.rows[0] && r.rows[0].r };
  } catch (e) {
    await c.query("rollback").catch(() => {});
    return { err: e.message };
  } finally { c.release(); }
}
const submit = (who, run, lv, cells) => as(who, "select public.bd_submit_run($1, $2, $3::int[]) r", [run, lv, cells]);
const me = (who, run) => as(who, "select public.bd_me_run($1) r", [run]).then(x => x.r || x);
const board = (who, run) => as(who, "select public.bd_leaderboard_run($1, 50) r", [run]).then(x => x.r || x);
const hint = (who, b, c) => as(who, "select public.bd_use_hint($1, $2) r", [b, c]);

(async () => {
  await pool.query("delete from bd_private.players; delete from auth.users");
  await pool.query("insert into auth.users(id) values ($1),($2)", [A, B]);

  // --- order on the server matches the file, every board once
  const rows = (await pool.query("select level, source_level, size from bd_private.campaign_order where campaign='mixed-v2' order by level")).rows;
  ok("server order = campaign-mixed-v2.json", JSON.stringify(rows.map(r => [r.level, r.source_level, r.size])) ===
     JSON.stringify(order.levels.map(e => [e.level, e.sourceLevel, e.size])));
  ok("all 100 boards once", new Set(rows.map(r => r.source_level)).size === 100);

  // --- access control
  ok("anon can read mixed leaderboard", !(await board(null, "mixed-v2")).err);
  for (const f of ["bd_me_run('mixed-v2')", "bd_submit_run('mixed-v2', 1, '{0}')", "bd_use_hint(1, 0)"])
    ok("anon cannot call " + f, /permission denied/.test((await as(null, "select public." + f)).err || ""));
  for (const tb of ["progress", "hints", "campaign_order"])
    ok("authenticated cannot read " + tb, /permission denied/.test((await as(A, "select * from bd_private." + tb)).err || ""));
  ok("private check_solution not callable", /permission denied/.test((await as(A, "select bd_private.check_solution(1, '{0}')")).err || ""));
  ok("unknown campaign rejected", /no_such_campaign/.test((await submit(A, "mixed-v3", 1, solB(1))).err || ""));

  // --- mixed level 2 is board 95 (12x12); the classic 5x5 level-2 answer is rejected
  ok("mixed L1 (board 1) accepted", (await submit(A, "mixed-v2", 1, solB(1))).r?.level === 1);
  ok("mixed L2 with classic board-2 answer rejected", /wrong_count/.test((await submit(A, "mixed-v2", 2, solB(2))).err || ""));
  ok("mixed L3 before L2 rejected", /not_next_level/.test((await submit(A, "mixed-v2", 3, solB(srcOf(3)))).err || ""));
  const bad95 = solB(95).slice(); bad95[0] = bad95[1] - 1;
  ok("mixed L2 broken answer rejected", /rule_|bad_cell/.test((await submit(A, "mixed-v2", 2, bad95)).err || ""));
  ok("mixed L2 board-95 answer accepted", (await submit(A, "mixed-v2", 2, solB(95))).r?.level === 2);
  ok("replaying mixed L1 is a no-op", (await submit(A, "mixed-v2", 1, solB(1))).r?.recorded === false);

  // --- every mixed level validates against its own board (fresh player B)
  let lv = 0, wrongBoardRejected = 0;
  for (const e of order.levels) {
    // the board the classic order plays at this level must not pass (unless same board)
    if (e.sourceLevel !== e.level) {
      const x = await submit(B, "mixed-v2", e.level, solB(e.level));
      if (x.err) wrongBoardRejected++;
    }
    const r = await submit(B, "mixed-v2", e.level, solB(e.sourceLevel));
    if (r.r?.level === e.level) lv = e.level; else break;
  }
  ok("all 100 mixed levels accepted with their own board", lv === 100, lv);
  ok("classic-position board rejected at every differing mixed level", wrongBoardRejected === order.levels.filter(e => e.sourceLevel !== e.level).length, wrongBoardRejected);

  // --- runs are separate; classic still lives in players.last_level
  ok("A classic level still 0", (await me(A, "classic-v1")).level === 0);
  ok("classic via new fn accepted", (await submit(A, "classic-v1", 1, solB(1))).r?.level === 1);
  ok("classic via old fn continues it", (await as(A, "select public.bd_submit(2, $1::int[]) r", [solB(2)])).r?.level === 2);
  ok("old bd_me agrees", (await as(A, "select public.bd_me() r")).r?.level === 2);
  ok("classic via new fn sees level 2", (await me(A, "classic-v1")).level === 2);
  ok("mixed unchanged by classic play", (await me(A, "mixed-v2")).level === 2);
  const mb = await board(null, "mixed-v2"), cb = await board(null, "classic-v1");
  ok("mixed leaderboard ranks B first", mb[0]?.level === 100 && mb[1]?.level === 2, JSON.stringify(mb.map(r => r.level)));
  ok("classic leaderboard only has A", cb.length === 1 && cb[0].level === 2, JSON.stringify(cb));
  ok("old leaderboard = classic run", JSON.stringify((await as(null, "select public.bd_leaderboard(50) r")).r) === JSON.stringify(cb));
  ok("rank in mixed for A is 2", (await me(A, "mixed-v2")).rank === 2);

  // --- hints: one per board, shared by runs and devices
  ok("hint on board 95 recorded", (await hint(A, 95, solB(95)[0])).r?.new === true);
  const again = (await hint(A, 95, solB(95)[3])).r;
  ok("second hint on board 95 returns the first cell", again?.new === false && again.cell === solB(95)[0]);
  ok("hint list has board 95", JSON.stringify((await me(A, "classic-v1")).hints) === JSON.stringify([{ board: 95, cell: solB(95)[0] }]));
  ok("hint list is the same from either run", JSON.stringify((await me(A, "mixed-v2")).hints) === JSON.stringify((await me(A, "classic-v1")).hints));
  ok("other board has its own hint", (await hint(A, 27, 3)).r?.new === true);
  ok("B's hints separate", (await me(B, "mixed-v2")).hints.length === 0);
  ok("hint off the board rejected", /bad_cell/.test((await hint(A, 1, 25)).err || ""));
  ok("hint on missing board rejected", /no_such_level/.test((await hint(A, 101, 0)).err || ""));
  ok("hint for a brand-new player creates them unranked", (await hint(B, 1, 0)).r?.new === true);

  // --- delete removes everything for that player
  ok("delete me", !(await as(A, "select public.bd_delete_me() r")).err);
  const left = (await pool.query("select (select count(*) from bd_private.progress where player_id=$1) p, (select count(*) from bd_private.hints where player_id=$1) h", [A])).rows[0];
  ok("progress and hints gone with the player", Number(left.p) === 0 && Number(left.h) === 0);

  await pool.end();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
