// Tests schema.sql against a LOCAL Postgres loaded with local-shim.sql,
// schema.sql, campaign-seed.sql and nickname-required.sql. Calls every function as the real
// anon/authenticated roles with fake JWT claims, the way Supabase does.
// Usage: PGURL=postgres://postgres@localhost:5433/bd node supabase/tests/sql-test.cjs
// Needs the `pg` npm package.
"use strict";
const { Pool } = require("pg");
const path = require("path");
const eng = require(path.join(__dirname, "../../tools/engine.cjs"));
const camp = require(path.join(__dirname, "../../campaign-v1.json"));
const pool = new Pool({ connectionString: process.env.PGURL, max: 6 });

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  [" + extra + "]" : "")); };
const sol = lv => { const L = camp.levels[lv - 1]; return eng.solve(L.regions.flat(), L.size, 1)[0]; };

// Run one SQL call as a role with JWT claims, in its own transaction.
async function as(who, sql, params = [], claims) {
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)",
      [JSON.stringify(claims || (who ? { sub: who, role: "authenticated" } : { role: "anon" }))]);
    await c.query("set local role " + (who || (claims && claims.role === "authenticated") ? "authenticated" : "anon"));
    const r = await c.query(sql, params);
    await c.query("commit");
    return { rows: r.rows };
  } catch (e) {
    await c.query("rollback").catch(() => {});
    return { err: e.message };
  } finally { c.release(); }
}
const submit = (who, lv, cells) => as(who, "select public.bd_submit($1, $2::int[]) r", [lv, cells]).then(x => x.err ? x : { r: x.rows[0].r });
const me = who => as(who, "select public.bd_me() r").then(x => x.err ? x : x.rows[0].r);
const board = who => as(who, "select public.bd_leaderboard(50) r").then(x => x.rows[0].r);
const rawLevel = async id => (await pool.query("select last_level from bd_private.players where id=$1", [id])).rows[0]?.last_level;
const rowCount = async () => Number((await pool.query("select count(*) from bd_private.players")).rows[0].count);

(async () => {
  await pool.query("delete from bd_private.players; delete from auth.users");
  await pool.query("insert into auth.users(id) values ($1),($2),($3)", [A, B, C]);

  // --- access control
  ok("anon can read leaderboard", !(await as(null, "select public.bd_leaderboard()")).err);
  for (const f of ["bd_me()", "bd_set_name('x')", "bd_submit(1, '{0}')", "bd_delete_me()"])
    ok("anon cannot call " + f, /permission denied/.test((await as(null, "select public." + f)).err || ""));
  ok("anon cannot read players table", /permission denied/.test((await as(null, "select * from bd_private.players")).err || ""));
  ok("authenticated cannot read players table", /permission denied/.test((await as(A, "select * from bd_private.players")).err || ""));
  ok("authenticated cannot update players table", /permission denied/.test((await as(A, "update bd_private.players set last_level=100")).err || ""));
  ok("authenticated cannot call private helper", /permission denied/.test((await as(A, "select bd_private.require_user()")).err || ""));
  ok("signed-in role without user id rejected", /not_signed_in/.test((await submit(null, 1, sol(1)).then(() => as(null, "select public.bd_me()", [], { role: "authenticated" }))).err || ""));
  ok("anonymous Supabase user rejected", /anonymous_not_allowed/.test((await as(null, "select public.bd_submit(1, $1::int[])", [sol(1)], { sub: C, role: "authenticated", is_anonymous: true })).err || ""));

  // --- invalid submissions don't change anything
  const s1 = sol(1), n1 = 5, g1 = camp.levels[0].regions.flat();
  const bad = {
    "skip ahead (claim level 2)": [2, sol(2), /not_next_level/],
    "claim level 50": [50, sol(50), /not_next_level/],
    "too few faces": [1, s1.slice(1), /wrong_count/],
    "cell out of range": [1, [...s1.slice(1), 25], /bad_cell/],
    "negative cell": [1, [...s1.slice(1), -1], /bad_cell/],
    "null cell": [1, [...s1.slice(1), null], /bad_cell/],
    "same row": [1, [0, 2, 4, 11, 13].slice(0, 5), /rule_/],
    "duplicate cell": [1, [s1[0], s1[0], s1[2], s1[3], s1[4]], /rule_/],
    "nonexistent level 101": [101, sol(1), /not_next_level/],
    "level 0": [0, sol(1), null],
  };
  // same column / same region / touching built from level 1 geometry
  const pairs = [];
  for (let a = 0; a < 25; a++) for (let b = 0; b < 25; b++) pairs.push([a, b]);
  bad["same column only"] = [1, [0, 7, 14, 21, 3].map((x, i) => i === 4 ? 15 : x), /rule_/]; // col 0 twice (0 and 15)
  ok("baseline: A starts with no row", (await rawLevel(A)) === undefined);
  for (const [name, [lv, cells, re]] of Object.entries(bad)) {
    const r = await submit(A, lv, cells);
    if (re) ok("rejects " + name, r.err && re.test(r.err), r.err);
    else ok("level 0 is a no-op", r.r && r.r.recorded === false, JSON.stringify(r));
  }
  ok("after all invalid submits A is still level 0", (await rawLevel(A)) === 0);

  // targeted rule checks on level 1: build a full 5-cell set that breaks exactly one rule
  // by brute force over all 5-cell combos of distinct rows.
  const want = { rule_column: null, rule_region: null, rule_touch: null };
  const combos = (function* rec(row, acc) { if (row === n1) { yield acc; return; } for (let c = 0; c < n1; c++) yield* rec(row + 1, [...acc, row * n1 + c]); })(0, []);
  for (const cells of combos) {
    const cols = new Set(cells.map(x => x % n1)).size === n1;
    const regs = new Set(cells.map(x => g1[x])).size === n1;
    let touch = false; for (let i = 0; i < 5; i++) for (let j = i + 1; j < 5; j++) if (Math.abs((cells[i] / 5 | 0) - (cells[j] / 5 | 0)) <= 1 && Math.abs(cells[i] % 5 - cells[j] % 5) <= 1) touch = true;
    if (!cols && regs && !touch && !want.rule_column) want.rule_column = cells;
    if (cols && !regs && !touch && !want.rule_region) want.rule_region = cells;
    if (cols && regs && touch && !want.rule_touch) want.rule_touch = cells;
  }
  for (const [rule, cells] of Object.entries(want)) {
    if (!cells) { ok("found a test case for " + rule, false); continue; }
    const r = await submit(A, 1, cells);
    ok("rejects only-" + rule.slice(5) + " violation", r.err && r.err.includes(rule), r.err);
  }
  ok("still level 0", (await rawLevel(A)) === 0);
  ok("wrong board's answer rejected (level 2 cells for level 1)", !!(await submit(A, 1, sol(2).slice(0, 5))).err || (await rawLevel(A)) === 0);

  // --- valid progress, idempotency
  let r = await submit(A, 1, s1);
  ok("valid level 1 recorded", r.r && r.r.recorded === true && r.r.level === 1, JSON.stringify(r));
  r = await submit(A, 1, s1);
  ok("repeat of level 1 is a no-op", r.r && r.r.recorded === false && r.r.level === 1);
  r = await submit(A, 1, [0, 1, 2, 3, 4]);
  ok("garbage replay of earlier level doesn't lower or error", r.r && r.r.level === 1 && (await rawLevel(A)) === 1);
  ok("rows after repeats: 1", (await rowCount()) === 1);

  // --- names
  r = await as(A, "select public.bd_set_name($1) r", ["  Sam \n\t  the   Gnome  "]);
  ok("name trimmed and whitespace collapsed", r.rows && r.rows[0].r.name === "Sam the Gnome", JSON.stringify(r.rows?.[0]?.r));
  r = await as(A, "select public.bd_set_name($1) r", ["<img src=x onerror=alert(1)>"]);
  ok("HTML-looking name stored as plain text", r.rows && r.rows[0].r.name === "<img src=x onerror=alert(1)>");
  ok("rename keeps progress", (await rawLevel(A)) === 1);
  ok("empty name rejected", /bad_name/.test((await as(A, "select public.bd_set_name('   ')")).err || ""));
  r = await as(A, "select public.bd_set_name($1) r", ["x".repeat(60)]);
  ok("long name cut to 32", r.rows && r.rows[0].r.name.length === 32);
  await as(A, "select public.bd_set_name('Sam')");
  await as(B, "select public.bd_set_name('Sam')");
  ok("two players can share a display name", (await rowCount()) === 2);

  // --- A and B climb to 10, C to 3
  for (let lv = 2; lv <= 10; lv++) { const x = await submit(A, lv, sol(lv)); if (!x.r || !x.r.recorded) ok("A level " + lv, false, JSON.stringify(x)); }
  for (let lv = 1; lv <= 10; lv++) { const x = await submit(B, lv, sol(lv)); if (!x.r || !x.r.recorded) ok("B level " + lv, false, JSON.stringify(x)); }
  for (let lv = 1; lv <= 3; lv++) await submit(C, lv, sol(lv));
  ok("A at 10, B at 10, C at 3", (await rawLevel(A)) === 10 && (await rawLevel(B)) === 10 && (await rawLevel(C)) === 3);
  ok("C got a default name", (await me(C)).name === "New player");
  // nickname-required.sql: an account still on the placeholder stays off the board until it picks a name.
  const hidden = await board(null);
  ok("unnamed C is not on the board; ranks counted without it", hidden.length === 2 && hidden.map(x => x.rank).join(",") === "1,1" && !hidden.some(x => /new player/i.test(x.name)), JSON.stringify(hidden));
  ok("'New player' can't be chosen as a name (any case)", /reserved_name/.test((await as(C, "select public.bd_set_name($1)", [" nEw   PLAYER "])).err || ""));
  await as(C, "select public.bd_set_name('Cee')");

  // --- leaderboard: same for everyone, ties share a rank, 'me' flag per caller
  const ba = await board(A), bb = await board(B), bn = await board(null);
  const strip = b => b.map(({ me, ...x }) => x);
  ok("A, B and anon see the same table", JSON.stringify(strip(ba)) === JSON.stringify(strip(bb)) && JSON.stringify(strip(bb)) === JSON.stringify(strip(bn)), JSON.stringify(strip(bn)));
  ok("tie shares rank 1, next is rank 3", ba.map(x => x.rank).join(",") === "1,1,3", ba.map(x => x.rank).join(","));
  ok("two 'Sam' rows both listed", ba.filter(x => x.name === "Sam").length === 2);
  ok("'me' marks exactly the caller", ba.filter(x => x.me).length === 1 && bb.filter(x => x.me).length === 1 && bn.filter(x => x.me).length === 0);
  ok("public rows carry only rank, name, level, me", Object.keys(bn[0]).sort().join() === "level,me,name,rank");
  ok("bd_me rank for C is 3", (await me(C)).rank === 3);

  // --- concurrency: 6 parallel submits of A's level 11; exactly one records
  const par = await Promise.all(Array.from({ length: 6 }, () => submit(A, 11, sol(11))));
  ok("parallel duplicate submits: exactly one recorded", par.filter(x => x.r && x.r.recorded).length === 1 && par.every(x => x.r), JSON.stringify(par.map(x => x.r ? x.r.recorded : x.err)));
  ok("A at 11 after race", (await rawLevel(A)) === 11);

  // --- invalid submission doesn't change the table at all
  const snap = JSON.stringify((await pool.query("select * from bd_private.players order by id")).rows);
  await submit(B, 11, sol(12)); await submit(B, 12, sol(12)); await submit(B, 11, [0]); await submit(A, 11, sol(11));
  ok("invalid + repeated submissions leave table byte-identical", JSON.stringify((await pool.query("select * from bd_private.players order by id")).rows) === snap);

  // --- deletion
  await as(C, "select public.bd_delete_me()");
  ok("delete removes only C", (await rowCount()) === 2 && (await rawLevel(C)) === undefined);

  // --- full run: B goes 11..100 and can't go past
  for (let lv = 11; lv <= 100; lv++) { const x = await submit(B, lv, sol(lv)); if (!x.r || !x.r.recorded) { ok("B level " + lv, false, JSON.stringify(x)); break; } }
  ok("B finishes at 100", (await rawLevel(B)) === 100);
  // The original order is archived at 100: even a real solve of board 101
  // (added for the Mixed campaign) can't move it past 100.
  const exp = require(path.join(__dirname, "../../campaign-expansion-v1.json"));
  const sol101 = exp.levels[0] && eng.solve(exp.levels[0].regions.flat(), exp.levels[0].size, 1)[0];
  for (const cells of [sol(1), sol101].filter(Boolean)) ok("nothing after 100", !!(await submit(B, 101, cells)).err && (await rawLevel(B)) === 100);

  console.log(`\n${pass} passed, ${fail} failed`);
  await pool.end();
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
