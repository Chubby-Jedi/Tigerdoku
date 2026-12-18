-- BoucheDoku: leaderboard eligibility fix (nickname rule only, no account filters).
--
-- WHAT IT DOES
--   * Saves the CURRENT live text of the leaderboard functions into
--     bd_private.function_backups (label 'leaderboard-fix-v1') before touching anything.
--     A re-run keeps the first backup; it never overwrites it with already-fixed text.
--   * Re-creates bd_leaderboard, bd_leaderboard_run and bd_me_run so the ONLY players left off
--     the board are those still named "New player" (any capitalisation or spacing) or with a
--     blank name. Any hard-coded per-account exclusion (the /*bd_hide_...*/ block) is gone.
--   * Ranks are counted among eligible players only: no gaps where hidden players were.
--     Ties keep the existing rule (two players on the same level share a rank; the next rank
--     skips, like 1, 1, 3). bd_me_run's rank uses the same rule, so it matches the board.
--   * bd_private.is_placeholder_name is created (the live database didn't have it: inspection
--     on 2026-12-18) or updated. It also treats unusual spaces (non-breaking, zero-width) as
--     spaces, so "New player" typed with odd spacing, or an invisible-only name, still counts as
--     no nickname. Private: no one but the database owner can call it directly.
--
-- WHAT IT DOES NOT TOUCH
--   Tables, rows, progress, levels, hints, names, the 1000-level campaign, bd_submit_run (proof
--   checking), bd_use_hint, bd_set_name, bd_delete_me, RLS, or who may call what. The checks
--   at the end fail the whole thing if the campaign or bd_submit_run changed.
--
-- HOW TO RUN
--   Paste the whole file into the Supabase SQL editor and click Run once. It is one statement:
--   it either all applies or nothing does. Safe to re-run.
--   Undo: supabase/rollback-leaderboard-fix.sql (restores the saved text exactly).

do $leaderboard$
declare
  v_boards_before int;  v_boards_after int;
  v_submit_before text; v_submit_after text;
  v_eligible int; v_rows int; v_bad int; v_board json;
  v_fn text;
begin
  -- ---------- 0. preconditions ----------
  if to_regprocedure('public.bd_leaderboard_run(text,integer)') is null
     or to_regprocedure('public.bd_me_run(text)') is null
     or to_regprocedure('bd_private.clean_name(text)') is null then
    raise exception 'leaderboard-fix: expected functions are missing; nothing changed';
  end if;
  select count(*) into v_boards_before from bd_private.campaign;
  select md5(pg_get_functiondef(to_regprocedure('public.bd_submit_run(text,integer,integer[])'))) into v_submit_before;

  -- ---------- 1. back up the current definitions ----------
  create table if not exists bd_private.function_backups (
    id bigserial primary key,
    label text not null,
    signature text not null,
    definition text not null,
    taken_at timestamptz not null default now()
  );
  alter table bd_private.function_backups enable row level security;
  revoke all on table bd_private.function_backups from public, anon, authenticated;
  if not exists (select 1 from bd_private.function_backups where label = 'leaderboard-fix-v1') then
    insert into bd_private.function_backups (label, signature, definition)
    select 'leaderboard-fix-v1', p.oid::regprocedure::text, pg_get_functiondef(p.oid)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname in ('bd_leaderboard', 'bd_leaderboard_run', 'bd_me_run'))
       or (n.nspname = 'bd_private' and p.proname = 'is_placeholder_name');
  end if;

  -- ---------- 2. the one eligibility rule ----------
  execute $sql$
create or replace function bd_private.is_placeholder_name(p_name text)
returns boolean language sql immutable set search_path = '' as $body$
  select coalesce(lower(bd_private.clean_name(
           regexp_replace(
             regexp_replace(coalesce(p_name, ''), '[\u200B-\u200D\u2060\uFEFF\u00AD]', '', 'g'),
             '[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]', ' ', 'g'))), '') in ('', 'new player')
$body$ $sql$;

  -- ---------- 3. the boards ----------
  execute $sql$
create or replace function public.bd_leaderboard(p_limit int default 50)
returns json language sql stable security definer set search_path = '' as $body$
  select coalesce(json_agg(json_build_object(
           'rank', r.rank, 'name', r.display_name, 'level', r.last_level, 'me', r.me)
           order by r.rank, r.display_name), '[]'::json)
  from (
    select rank() over (order by p.last_level desc) as rank,
           p.display_name, p.last_level,
           (p.id = auth.uid()) as me
    from bd_private.players p
    where p.last_level > 0 and not bd_private.is_placeholder_name(p.display_name)
    order by p.last_level desc, p.display_name
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) r
$body$ $sql$;

  execute $sql$
create or replace function public.bd_leaderboard_run(p_campaign text, p_limit int default 50)
returns json language plpgsql stable security definer set search_path = '' as $body$
begin
  if bd_private.require_campaign(p_campaign) = 'classic-v1' then
    return public.bd_leaderboard(p_limit);
  end if;
  return (
    select coalesce(json_agg(json_build_object(
             'rank', r.rank, 'name', r.display_name, 'level', r.last_level, 'me', r.me)
             order by r.rank, r.display_name), '[]'::json)
    from (
      select rank() over (order by g.last_level desc) as rank,
             p.display_name, g.last_level, (p.id = auth.uid()) as me
      from bd_private.progress g join bd_private.players p on p.id = g.player_id
      where g.campaign = p_campaign and g.last_level > 0
        and not bd_private.is_placeholder_name(p.display_name)
      order by g.last_level desc, p.display_name
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) r);
end $body$ $sql$;

  execute $sql$
create or replace function public.bd_me_run(p_campaign text)
returns json language plpgsql stable security definer set search_path = '' as $body$
declare
  uid uuid := bd_private.require_user();
  camp text := bd_private.require_campaign(p_campaign);
  nm text;
  lvl int := 0;
begin
  select display_name, last_level into nm, lvl from bd_private.players where id = uid;
  lvl := coalesce(lvl, 0);
  if camp = 'mixed-v2' then
    select coalesce(max(last_level), 0) into lvl from bd_private.progress
     where player_id = uid and campaign = camp;
  end if;
  return json_build_object(
    'campaign', camp,
    'name', nm,
    'level', lvl,
    'rank', case when lvl > 0 and not bd_private.is_placeholder_name(nm) then (
      case when camp = 'classic-v1'
        then (select count(*) + 1 from bd_private.players q
               where q.last_level > lvl and not bd_private.is_placeholder_name(q.display_name))
        else (select count(*) + 1 from bd_private.progress q join bd_private.players qp on qp.id = q.player_id
               where q.campaign = camp and q.last_level > lvl and not bd_private.is_placeholder_name(qp.display_name))
      end) end,
    'hints', (select coalesce(json_agg(json_build_object('board', h.board, 'cell', h.cell) order by h.board), '[]'::json)
                from bd_private.hints h where h.player_id = uid));
end $body$ $sql$;

  -- ---------- 4. permissions: exactly as before ----------
  revoke all on function bd_private.is_placeholder_name(text) from public, anon, authenticated;
  revoke all on function public.bd_leaderboard(int)           from public, anon, authenticated;
  revoke all on function public.bd_leaderboard_run(text, int) from public, anon, authenticated;
  revoke all on function public.bd_me_run(text)               from public, anon, authenticated;
  grant execute on function public.bd_leaderboard(int)           to anon, authenticated;
  grant execute on function public.bd_leaderboard_run(text, int) to anon, authenticated;
  grant execute on function public.bd_me_run(text)               to authenticated;

  -- ---------- 5. verify (any failure undoes everything above) ----------
  foreach v_fn in array array['public.bd_leaderboard(integer)', 'public.bd_leaderboard_run(text,integer)',
                              'public.bd_me_run(text)', 'bd_private.is_placeholder_name(text)'] loop
    if pg_get_functiondef(v_fn::regprocedure) ilike '%bd_hide%'
       or pg_get_functiondef(v_fn::regprocedure) ~* '''[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}''' then
      raise exception 'leaderboard-fix: % still has an account filter', v_fn;
    end if;
  end loop;

  if not bd_private.is_placeholder_name('New player') or not bd_private.is_placeholder_name('  nEw   PLAYER ')
     or not bd_private.is_placeholder_name('New' || chr(160) || 'player') or not bd_private.is_placeholder_name(null)
     or not bd_private.is_placeholder_name('   ') or not bd_private.is_placeholder_name(chr(8203))
     or bd_private.is_placeholder_name('Tester') or bd_private.is_placeholder_name('New player 2')
     or bd_private.is_placeholder_name('ChubbyJedi') then
    raise exception 'leaderboard-fix: placeholder rule check failed';
  end if;

  select count(*) into v_eligible
  from bd_private.progress g join bd_private.players p on p.id = g.player_id
  where g.campaign = 'mixed-v2' and g.last_level > 0 and not bd_private.is_placeholder_name(p.display_name);
  v_board := public.bd_leaderboard_run('mixed-v2', 200);
  v_rows := json_array_length(v_board);
  if v_rows <> least(v_eligible, 200) then
    raise exception 'leaderboard-fix: board shows % players, expected %', v_rows, least(v_eligible, 200);
  end if;
  -- every rank = 1 + eligible players strictly above; no placeholder names on the board
  select count(*) into v_bad
  from json_array_elements(v_board) r
  where bd_private.is_placeholder_name(r->>'name')
     or (r->>'rank')::int <> 1 + (select count(*) from bd_private.progress g join bd_private.players p on p.id = g.player_id
                                   where g.campaign = 'mixed-v2' and not bd_private.is_placeholder_name(p.display_name)
                                     and g.last_level > (r->>'level')::int);
  if v_bad > 0 then raise exception 'leaderboard-fix: % board rows have a wrong rank or a placeholder name', v_bad; end if;

  if not has_function_privilege('anon', 'public.bd_leaderboard_run(text,integer)', 'execute')
     or has_function_privilege('anon', 'public.bd_me_run(text)', 'execute')
     or not has_function_privilege('authenticated', 'public.bd_me_run(text)', 'execute') then
    raise exception 'leaderboard-fix: permissions are not as expected';
  end if;

  select count(*) into v_boards_after from bd_private.campaign;
  select md5(pg_get_functiondef(to_regprocedure('public.bd_submit_run(text,integer,integer[])'))) into v_submit_after;
  if v_boards_after <> v_boards_before or v_submit_after is distinct from v_submit_before then
    raise exception 'leaderboard-fix: campaign or bd_submit_run changed unexpectedly';
  end if;

  raise notice 'leaderboard-fix: OK. % eligible players on mixed-v2, % shown, % boards untouched.', v_eligible, v_rows, v_boards_after;
end $leaderboard$;
