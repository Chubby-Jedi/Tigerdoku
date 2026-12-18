-- BoucheDoku: undo supabase/leaderboard-fix.sql.
-- Restores the exact function text saved before the fix (label 'leaderboard-fix-v1'),
-- including any account filter that was there. Changes no tables or rows.
-- bd_private.is_placeholder_name stays if the fix created it: nothing restored uses it, and
-- no one but the database owner can call it. One statement:
-- paste the whole file into the Supabase SQL editor and click Run once.

do $rollback$
declare
  r record; n int := 0;
begin
  if to_regclass('bd_private.function_backups') is null then
    raise exception 'rollback: no backup table; leaderboard-fix.sql was never applied. Nothing changed.';
  end if;
  for r in select signature, definition from bd_private.function_backups
           where label = 'leaderboard-fix-v1' order by id loop
    execute r.definition;
    n := n + 1;
  end loop;
  if n = 0 then
    raise exception 'rollback: no saved definitions under leaderboard-fix-v1. Nothing changed.';
  end if;
  -- CREATE OR REPLACE keeps existing grants, so permissions are unchanged.
  raise notice 'rollback: restored % function definitions. The backup rows are kept.', n;
end $rollback$;
