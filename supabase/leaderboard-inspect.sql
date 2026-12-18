-- BoucheDoku: READ-ONLY look at the live leaderboard functions. Changes nothing.
-- Run in the Supabase SQL editor. Each SELECT is independent; run them one at a time
-- if the editor only shows the last result.

-- 1. Which leaderboard functions exist, and does any still carry an account filter?
--    has_hide_marker: the /*bd_hide_...*/ block.  has_uuid_literal: any hard-coded player id.
select p.oid::regprocedure                                   as function,
       pg_get_functiondef(p.oid) ilike '%bd_hide%'           as has_hide_marker,
       pg_get_functiondef(p.oid) ~* '''[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}''' as has_uuid_literal,
       md5(pg_get_functiondef(p.oid))                        as fingerprint
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname = 'public' and p.proname in ('bd_leaderboard', 'bd_leaderboard_run', 'bd_me_run', 'bd_set_name'))
   or (n.nspname = 'bd_private' and p.proname in ('is_placeholder_name', 'clean_name'))
order by 1;

-- 2. The full live text of the main board function (copy it somewhere if you want a personal copy).
select pg_get_functiondef('public.bd_leaderboard_run(text,integer)'::regprocedure) as live_definition;

-- 3. Every player with progress on the main campaign, by name only (no ids), and whether the
--    nickname rule treats them as a placeholder. Anyone with placeholder = false should be on the board.
select p.display_name, g.last_level, bd_private.is_placeholder_name(p.display_name) as placeholder
from bd_private.progress g join bd_private.players p on p.id = g.player_id
where g.campaign = 'mixed-v2' and g.last_level > 0
order by g.last_level desc, p.display_name;

-- 4. What the public board returns right now, for comparison with 3.
select r->>'rank' as rank, r->>'name' as name, r->>'level' as level
from json_array_elements(public.bd_leaderboard_run('mixed-v2', 200)) r;
