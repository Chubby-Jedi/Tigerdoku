-- BoucheDoku: undo expansion-1000.sql (Levels 601-1000) ONLY while nobody has used them.
--
-- Use this only if the 1000-level migration was applied but the new page was never released
-- (or was pulled before anyone played past 600). It refuses, and changes nothing, if any player
-- has progress above 600 or a hint recorded on a board above 600: rolling the cap back then
-- would cut their progress. In that case roll back the page only (see docs/expansion-1000.md)
-- and keep the database at 1000.
-- Never touches players, nicknames, progress or hints.
--
-- ONE statement (a single DO block): all-or-nothing however the SQL editor runs it.

do $rollback$
begin
  if exists (select 1 from bd_private.progress where last_level > 600) then
    raise exception 'Players already have progress past Level 600; not rolling back (it would cut their progress). Nothing changed';
  end if;
  if exists (select 1 from bd_private.hints where board > 600) then
    raise exception 'Hints are recorded on boards past 600; not rolling back. Nothing changed';
  end if;
  if (select count(*) from bd_private.campaign where level between 1 and 600) <> 600 then
    raise exception 'Levels 1-600 are not all present; not rolling back. Nothing changed';
  end if;

  delete from bd_private.campaign_order where campaign = 'mixed-v2' and level > 600;
  delete from bd_private.campaign where level > 600;

  alter table bd_private.campaign drop constraint if exists campaign_level_check;
  alter table bd_private.campaign add constraint campaign_level_check check (level between 1 and 600);
  alter table bd_private.campaign_order drop constraint if exists campaign_order_level_check;
  alter table bd_private.campaign_order add constraint campaign_order_level_check check (level between 1 and 600);
  alter table bd_private.progress drop constraint if exists progress_last_level_check;
  alter table bd_private.progress add constraint progress_last_level_check check (last_level between 0 and 600);
  raise notice 'BoucheDoku expansion rolled back to 600 levels.';
end
$rollback$;
