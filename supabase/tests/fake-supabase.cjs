// LOCAL TESTING ONLY. A tiny stand-in for the Supabase API so the real
// supabase-js client in index.html can be tested end to end. Each RPC call
// runs the real SQL function in a local Postgres, as the anon or
// authenticated role with the caller's JWT claims (like PostgREST does).
// It does NOT verify JWT signatures: never expose it to a network.
// Usage: PGURL=postgres://postgres@localhost:5433/bd PORT=8766 node supabase/tests/fake-supabase.cjs
"use strict";
const http = require("http");
const { Pool } = require("pg");
const pool = new Pool({ connectionString: process.env.PGURL, max: 8 });
const PORT = Number(process.env.PORT || 8766);

// Function signatures exposed by schema.sql and mixed-campaign.sql (name -> ordered [arg, type]).
const FNS = {
  bd_leaderboard: [["p_limit", "int"]],
  bd_me: [],
  bd_set_name: [["p_name", "text"]],
  bd_submit: [["p_level", "int"], ["p_cells", "int[]"]],
  bd_delete_me: [],
  bd_leaderboard_run: [["p_campaign", "text"], ["p_limit", "int"]],
  bd_me_run: [["p_campaign", "text"]],
  bd_submit_run: [["p_campaign", "text"], ["p_level", "int"], ["p_cells", "int[]"]],
  bd_use_hint: [["p_board", "int"], ["p_cell", "int"]]
};

function claimsFrom(req) {
  const h = req.headers.authorization || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7) : "";
  try { return JSON.parse(Buffer.from(tok.split(".")[1], "base64url").toString()); } catch { return { role: "anon" }; }
}

function send(res, code, body) {
  res.writeHead(code, {
    "content-type": "application/json",
    "access-control-allow-origin": "*",
    "access-control-allow-headers": "*",
    "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS"
  });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204);
  let raw = ""; for await (const ch of req) raw += ch;
  const url = new URL(req.url, "http://x");
  const claims = claimsFrom(req);

  if (url.pathname === "/auth/v1/user") {
    return claims.sub ? send(res, 200, { id: claims.sub, aud: "authenticated", role: "authenticated" }) : send(res, 401, { message: "no user" });
  }
  if (url.pathname === "/auth/v1/logout") return send(res, 204);

  const m = url.pathname.match(/^\/rest\/v1\/rpc\/(\w+)$/);
  if (!m || !FNS[m[1]]) return send(res, 404, { message: "not found" });
  const args = raw ? JSON.parse(raw) : {};
  const sig = FNS[m[1]].filter(([k]) => k in args);
  const sql = `select public.${m[1]}(${sig.map(([k, t], i) => `${k} => $${i + 1}::${t}`).join(", ")}) as r`;
  const role = claims.role === "authenticated" ? "authenticated" : "anon";
  const c = await pool.connect();
  try {
    await c.query("begin");
    await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
    await c.query("set local role " + role);
    const r = await c.query(sql, sig.map(([k]) => args[k]));
    await c.query("commit");
    send(res, 200, r.rows[0].r);
  } catch (e) {
    await c.query("rollback").catch(() => {});
    send(res, 400, { code: e.code, message: e.message, details: null, hint: null });
  } finally { c.release(); }
}).listen(PORT, "127.0.0.1", () => console.log("fake supabase on " + PORT));
