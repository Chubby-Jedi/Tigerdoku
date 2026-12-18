// Tests supabase/leaderboard-fix.sql and rollback-leaderboard-fix.sql on a FRESH, disposable local
// database shaped like production (schema → seed → mixed → 600 → nickname rule → 1000 expansion),
// with a reproduced per-account hide filter like the one found live. LOCAL ONLY: it drops and
// recreates the database named below. Never point it at Supabase.
// Usage: PGADMIN=postgres://postgres@localhost:5433/postgres node supabase/tests/leaderboard-fix-test.cjs
"use strict";
const { Pool } = require("pg");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "../..");
// SHAPE=live: shaped like the live database as inspected on 2026-12-18: the nickname rule
// (nickname-required.sql) was never applied there, so bd_private.is_placeholder_name doesn't
// exist, and the hide block doesn't use quoted uuid literals. Default: the repo's own chain.
const LIVE = process.env.SHAPE === "live";
const DB = LIVE ? "bd_lbfix_live" : "bd_lbfix_test";
const ADMIN = process.env.PGADMIN || "postgres://postgres@localhost:5433/postgres";
const URL = ADMIN.replace(/\/[^/]*$/, "/" + DB);
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? "PASS " : "FAIL ") + name + (extra !== undefined ? "  [" + extra + "]" : "")); };
const psqlFile = f => execFileSync("psql", [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", path.join(ROOT, f)], { stdio: ["ignore", "pipe", "pipe"] });
// The Supabase editor runs each top-level statement on its own; these files are one statement each.
const psqlEditor = f => {
  try { return { out: execFileSync("psql", [URL, "-v", "ON_ERROR_STOP=1", "-f", "-"], { input: fs.readFileSync(path.join(ROOT, f), "utf8"), stdio: ["pipe", "pipe", "pipe"] }).toString() }; }
  catch (e) { return { err: String(e.stderr || e.message) }; }
};
const U = k => "00000000-0000-4000-8000-00000000f" + String(k).padStart(3, "0");

(async () => {
  const admin = new Pool({ connectionString: ADMIN, max: 1 });
  await admin.query(`drop database if exists ${DB}`); await admin.query(`create database ${DB}`); await admin.end();
  for (const f of ["supabase/tests/local-shim.sql", "supabase/schema.sql", "supabase/campaign-seed.sql", "supabase/mixed-campaign.sql",
                   "supabase/expansion-600.sql", ...(LIVE ? [] : ["supabase/nickname-required.sql"])]) psqlFile(f);
  if (LIVE) ok("live shape: no is_placeholder_name before the fix", (await (async () => { const c = new Pool({ connectionString: URL, max: 1 }); const r = (await c.query("select to_regprocedure('bd_private.is_placeholder_name(text)') f")).rows[0].f; await c.end(); return r; })()) === null);
  ok("1000-level expansion applies first", !psqlEditor("supabase/expansion-1000.sql").err);
  const pool = new Pool({ connectionString: URL, max: 4 });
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
  const board = who => as(who, "select public.bd_leaderboard_run('mixed-v2', 200) r").then(x => x.r);
  const me = who => as(who, "select public.bd_me_run('mixed-v2') r").then(x => x.r);

  // Players: real names (including the ones the old filter hid), ties, and every flavour of placeholder.
  const P = [
    [1, "ChubbyJedi", 1000], [2, "Tester", 412], [3, "sandbug", 120], [4, "Bigbootyjudy", 120],
    [5, "Rando", 60], [6, "New player", 900], [7, "  nEw   PLAYER ", 800], [8, "New\u00a0player", 700],
    [9, " ", 650], [10, "\u200b", 640], [11, "New player 2", 30], [12, "Unranked", 0]
  ];
  for (const [k, name, lv] of P) {
    await q("insert into auth.users(id) values ($1)", [U(k)]);
    await q("insert into bd_private.players values ($1, $2, 0)", [U(k), name]);
    await q("insert into bd_private.progress values ($1, 'mixed-v2', $2)", [U(k), lv]);
  }
  const data0 = JSON.stringify([await q("select * from bd_private.players order by id"), await q("select * from bd_private.progress order by player_id"), await q("select count(*) from bd_private.campaign")]);

  // Reproduce the live problem: an account-specific exclusion between markers.
  const def = (await q("select pg_get_functiondef('public.bd_leaderboard_run(text,integer)'::regprocedure) d"))[0].d;
  const hidden = [U(2), U(3), U(4), U(5), U(6), U(7)];
  const hacked = LIVE
    ? def.replace("where g.campaign = p_campaign and g.last_level > 0",
        "where g.campaign = p_campaign and g.last_level > 0 and lower(btrim(p.display_name)) <> 'new player'\n        /*bd_hide_dec18*/ and md5(p.id::text) <> all (array[" + hidden.map(h => "'" + require("crypto").createHash("md5").update(h).digest("hex") + "'").join(", ") + "]) /*bd_end_hide*/")
    : def.replace("and not bd_private.is_placeholder_name(p.display_name)",
        "and not bd_private.is_placeholder_name(p.display_name)\n        /*bd_hide_dec18*/ and p.id not in (" + hidden.map(h => "'" + h + "'::uuid").join(", ") + ") /*bd_end_hide*/");
  if (hacked === def) throw new Error("hide filter not injected");
  await q(hacked);
  const b0 = await board(null);
  ok("reproduced bug: Tester, sandbug and Bigbootyjudy are hidden", !b0.some(r => ["Tester", "sandbug", "Bigbootyjudy"].includes(r.name)), b0.map(r => r.name).join(","));
  const preDefs = await q("select p.oid::regprocedure::text s, pg_get_functiondef(p.oid) d from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','bd_private') and p.proname in ('bd_leaderboard','bd_leaderboard_run','bd_me_run','is_placeholder_name') order by 1");
  const grants0 = await grantsNow();
  // Permissions of every function that existed before. (In the live shape the fix ADDS
  // is_placeholder_name; it's checked separately below.)
  async function grantsNow() { return JSON.stringify((await q("select p.oid::regprocedure::text s, p.proacl::text a from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','bd_private') order by 1")).filter(r => !(LIVE && r.s === "bd_private.is_placeholder_name(text)"))); }
  const submit0 = (await q("select md5(pg_get_functiondef('public.bd_submit_run(text,integer,integer[])'::regprocedure)) m"))[0].m;

  // ---------- apply ----------
  const a1 = psqlEditor("supabase/leaderboard-fix.sql");
  ok("migration applies as one editor statement", !a1.err, a1.err);
  const b1 = await board(null);
  const names = b1.map(r => r.name);
  ok("board: exactly the 6 named players with levels", JSON.stringify(names) === JSON.stringify(["ChubbyJedi", "Tester", "Bigbootyjudy", "sandbug", "Rando", "New player 2"]), names.join(","));
  ok("board: no placeholder or blank names", !b1.some(r => /^\s*$|^new\s*player$/i.test(r.name.replace(/[\u00a0\u200b]/g, " ").trim())));
  ok("board: ranks among eligible only, ties share (1,2,3,3,5,6)", JSON.stringify(b1.map(r => r.rank)) === "[1,2,3,3,5,6]", JSON.stringify(b1.map(r => r.rank)));
  ok("board: count = 6 rows", b1.length === 6);
  ok("board: level 0 player not shown", !names.includes("Unranked"));
  for (const k of [1, 2, 3, 4, 5, 11]) {
    const m = await me(U(k)), row = b1.find(r => r.name === P[k - 1][1]);
    ok("personal rank matches board for " + P[k - 1][1], m.rank === row.rank, m.rank + " vs " + row.rank);
  }
  const mine = await as(U(2), "select public.bd_leaderboard_run('mixed-v2', 200) r");
  ok("board marks the signed-in player as me", mine.r.find(r => r.me).name === "Tester");
  for (const k of [6, 7, 8, 9, 10]) ok("placeholder account " + k + " gets no personal rank", (await me(U(k))).rank === null);
  ok("limit still caps at the requested size", (await as(null, "select public.bd_leaderboard_run('mixed-v2', 2) r")).r.length === 2);
  ok("classic board works", Array.isArray((await as(null, "select public.bd_leaderboard_run('classic-v1', 50) r")).r));

  // nickname rule for renames
  if (!LIVE) ok("bd_set_name refuses 'New\\u00a0player'", /reserved_name/.test((await as(U(5), "select public.bd_set_name($1) r", ["New\u00a0player"])).err || ""));
  if (!LIVE) ok("bd_set_name refuses zero-width-only name", /reserved_name|bad_name/.test((await as(U(5), "select public.bd_set_name($1) r", ["\u200b\u200b"])).err || ""));
  ok("bd_set_name accepts a real name", (await as(U(5), "select public.bd_set_name($1) r", ["Rando"])).r?.name === "Rando");
  // a placeholder picking a real name appears immediately
  await as(U(6), "select public.bd_set_name($1) r", ["Fresh Name"]);
  const b2 = await board(null);
  ok("renamed placeholder appears at the top-correct rank", b2.find(r => r.name === "Fresh Name")?.rank === 2 && b2.find(r => r.name === "Tester").rank === 3);
  await q("update bd_private.players set display_name = 'New player' where id = $1", [U(6)]);   // restore fixture

  // safety
  ok("no data rows changed", JSON.stringify([await q("select * from bd_private.players order by id"), await q("select * from bd_private.progress order by player_id"), await q("select count(*) from bd_private.campaign")]) === data0);
  ok("permissions identical to before", await grantsNow() === grants0);
  ok("is_placeholder_name: not callable by anon or signed-in users", await q("select has_function_privilege('anon','bd_private.is_placeholder_name(text)','execute') a, has_function_privilege('authenticated','bd_private.is_placeholder_name(text)','execute') b").then(r => r[0].a === false && r[0].b === false));
  ok("bd_submit_run untouched", (await q("select md5(pg_get_functiondef('public.bd_submit_run(text,integer,integer[])'::regprocedure)) m"))[0].m === submit0);
  ok("1000 boards still there", (await q("select count(*)::int n from bd_private.campaign"))[0].n === 1000);
  ok("anon can't read the backup table", /permission denied/.test((await as(null, "select count(*) r from bd_private.function_backups")).err || ""));
  ok("anon can't call bd_me_run", /permission denied/.test((await as(null, "select public.bd_me_run('mixed-v2') r")).err || ""));
  const bk = await q("select signature, definition from bd_private.function_backups where label='leaderboard-fix-v1' order by signature");
  ok("backup holds every pre-fix definition verbatim (" + preDefs.length + ")", JSON.stringify(bk.map(r => [r.signature, r.definition])) === JSON.stringify(preDefs.map(r => [r.s, r.d])));
  ok("backup kept the hide block (proves it saved the live text)", bk.some(r => r.definition.includes("bd_hide_dec18")));

  // re-run: idempotent and the backup is not overwritten
  const a2 = psqlEditor("supabase/leaderboard-fix.sql");
  ok("re-run succeeds", !a2.err, a2.err);
  ok("re-run keeps the original backup", (await q("select count(*)::int n from bd_private.function_backups where definition like '%bd_hide_dec18%'"))[0].n === 1);
  ok("re-run board unchanged", JSON.stringify(await board(null)) === JSON.stringify(b1));

  // ---------- rollback ----------
  const r1 = psqlEditor("supabase/rollback-leaderboard-fix.sql");
  ok("rollback applies", !r1.err, r1.err);
  ok("rollback restores the exact old text (hide filter back)", (await q("select pg_get_functiondef('public.bd_leaderboard_run(text,integer)'::regprocedure) d"))[0].d.includes("bd_hide_dec18"));
  ok("rollback: grants still identical", await grantsNow() === grants0);
  // atomicity: a check failing at the very end leaves everything as it was
  const broken = fs.readFileSync(path.join(ROOT, "supabase/leaderboard-fix.sql"), "utf8").replace("raise notice 'leaderboard-fix: OK.", "raise exception 'forced failure'; raise notice 'leaderboard-fix: OK.");
  let brokeErr = ""; try { execFileSync("psql", [URL, "-v", "ON_ERROR_STOP=1", "-f", "-"], { input: broken, stdio: ["pipe", "pipe", "pipe"] }); } catch (e) { brokeErr = String(e.stderr); }
  ok("a failed run reports the error", /forced failure/.test(brokeErr));
  ok("a failed run changes nothing (hide filter still there)", (await q("select pg_get_functiondef('public.bd_leaderboard_run(text,integer)'::regprocedure) d"))[0].d.includes("bd_hide_dec18"));
  const a3 = psqlEditor("supabase/leaderboard-fix.sql");
  ok("fix re-applies after rollback", !a3.err && (await board(null)).length === 6);

  await pool.end();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
