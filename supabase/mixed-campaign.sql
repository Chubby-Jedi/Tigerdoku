-- BoucheDoku: mixed-size campaign + one hint per board (add-on to schema.sql)
--
-- Run this whole file once in the Supabase SQL editor AFTER schema.sql and
-- campaign-seed.sql. Safe to re-run. It does not change or remove anything
-- the original page uses: bd_leaderboard, bd_me, bd_set_name, bd_submit and
-- bd_delete_me keep working exactly as before, and the original order's
-- progress stays in players.last_level.
--
-- Campaigns ("runs"), each with its own progress and leaderboard:
--   classic-v1  the original order (level N = board N). Stored where it
--               always was; the new functions route to the original ones.
--   mixed-v2    the mixed-size order from campaign-mixed-v2.json. Level N
--               plays board campaign_order.source_level.
-- A board is identified by its original catalog number (campaign.level),
-- the same in every campaign. Hints are stored per board, not per level.
-- Stored for hints: account ID, board number, the revealed cell. No dates.

begin;

create table if not exists bd_private.campaign_order (
  campaign     text not null check (campaign in ('mixed-v2')),
  level        int  not null check (level between 1 and 100),
  source_level int  not null references bd_private.campaign (level),
  size         int  not null,                 -- expected size, checked below
  primary key (campaign, level),
  unique (campaign, source_level)
);

create table if not exists bd_private.progress (
  player_id  uuid not null references bd_private.players (id) on delete cascade,
  campaign   text not null check (campaign in ('mixed-v2')),
  last_level int  not null default 0 check (last_level between 0 and 100),
  primary key (player_id, campaign)
);
create index if not exists progress_rank_idx on bd_private.progress (campaign, last_level desc);

create table if not exists bd_private.hints (
  player_id uuid not null references bd_private.players (id) on delete cascade,
  board     int  not null references bd_private.campaign (level),
  cell      int  not null check (cell between 0 and 143),
  primary key (player_id, board)
);

alter table bd_private.campaign_order enable row level security;
alter table bd_private.progress       enable row level security;
alter table bd_private.hints          enable row level security;
revoke all on all tables in schema bd_private from public;

-- The fixed mixed order (generated from campaign-mixed-v2.json).
insert into bd_private.campaign_order (campaign, level, source_level, size) values
  ('mixed-v2', 1, 1, 5),
  ('mixed-v2', 2, 95, 12),
  ('mixed-v2', 3, 27, 7),
  ('mixed-v2', 4, 81, 10),
  ('mixed-v2', 5, 97, 12),
  ('mixed-v2', 6, 36, 8),
  ('mixed-v2', 7, 85, 11),
  ('mixed-v2', 8, 23, 7),
  ('mixed-v2', 9, 94, 11),
  ('mixed-v2', 10, 74, 10),
  ('mixed-v2', 11, 14, 6),
  ('mixed-v2', 12, 29, 7),
  ('mixed-v2', 13, 66, 10),
  ('mixed-v2', 14, 62, 9),
  ('mixed-v2', 15, 11, 6),
  ('mixed-v2', 16, 86, 11),
  ('mixed-v2', 17, 72, 10),
  ('mixed-v2', 18, 35, 7),
  ('mixed-v2', 19, 91, 11),
  ('mixed-v2', 20, 67, 10),
  ('mixed-v2', 21, 92, 11),
  ('mixed-v2', 22, 7, 5),
  ('mixed-v2', 23, 56, 9),
  ('mixed-v2', 24, 37, 8),
  ('mixed-v2', 25, 21, 7),
  ('mixed-v2', 26, 17, 6),
  ('mixed-v2', 27, 41, 8),
  ('mixed-v2', 28, 15, 6),
  ('mixed-v2', 29, 31, 7),
  ('mixed-v2', 30, 50, 8),
  ('mixed-v2', 31, 53, 9),
  ('mixed-v2', 32, 34, 7),
  ('mixed-v2', 33, 9, 6),
  ('mixed-v2', 34, 96, 12),
  ('mixed-v2', 35, 57, 9),
  ('mixed-v2', 36, 78, 10),
  ('mixed-v2', 37, 10, 6),
  ('mixed-v2', 38, 52, 9),
  ('mixed-v2', 39, 40, 8),
  ('mixed-v2', 40, 79, 10),
  ('mixed-v2', 41, 89, 11),
  ('mixed-v2', 42, 42, 8),
  ('mixed-v2', 43, 12, 6),
  ('mixed-v2', 44, 47, 8),
  ('mixed-v2', 45, 55, 9),
  ('mixed-v2', 46, 25, 7),
  ('mixed-v2', 47, 16, 6),
  ('mixed-v2', 48, 32, 7),
  ('mixed-v2', 49, 68, 10),
  ('mixed-v2', 50, 19, 6),
  ('mixed-v2', 51, 22, 7),
  ('mixed-v2', 52, 73, 10),
  ('mixed-v2', 53, 98, 12),
  ('mixed-v2', 54, 33, 7),
  ('mixed-v2', 55, 38, 8),
  ('mixed-v2', 56, 18, 6),
  ('mixed-v2', 57, 61, 9),
  ('mixed-v2', 58, 26, 7),
  ('mixed-v2', 59, 83, 10),
  ('mixed-v2', 60, 59, 9),
  ('mixed-v2', 61, 90, 11),
  ('mixed-v2', 62, 24, 7),
  ('mixed-v2', 63, 49, 8),
  ('mixed-v2', 64, 82, 10),
  ('mixed-v2', 65, 64, 9),
  ('mixed-v2', 66, 88, 11),
  ('mixed-v2', 67, 63, 9),
  ('mixed-v2', 68, 28, 7),
  ('mixed-v2', 69, 80, 10),
  ('mixed-v2', 70, 20, 6),
  ('mixed-v2', 71, 44, 8),
  ('mixed-v2', 72, 99, 12),
  ('mixed-v2', 73, 54, 9),
  ('mixed-v2', 74, 43, 8),
  ('mixed-v2', 75, 69, 10),
  ('mixed-v2', 76, 13, 6),
  ('mixed-v2', 77, 45, 8),
  ('mixed-v2', 78, 5, 5),
  ('mixed-v2', 79, 48, 8),
  ('mixed-v2', 80, 84, 11),
  ('mixed-v2', 81, 39, 8),
  ('mixed-v2', 82, 3, 5),
  ('mixed-v2', 83, 58, 9),
  ('mixed-v2', 84, 93, 11),
  ('mixed-v2', 85, 75, 10),
  ('mixed-v2', 86, 8, 5),
  ('mixed-v2', 87, 60, 9),
  ('mixed-v2', 88, 77, 10),
  ('mixed-v2', 89, 4, 5),
  ('mixed-v2', 90, 65, 9),
  ('mixed-v2', 91, 46, 8),
  ('mixed-v2', 92, 6, 5),
  ('mixed-v2', 93, 70, 10),
  ('mixed-v2', 94, 2, 5),
  ('mixed-v2', 95, 51, 8),
  ('mixed-v2', 96, 30, 7),
  ('mixed-v2', 97, 100, 12),
  ('mixed-v2', 98, 76, 10),
  ('mixed-v2', 99, 87, 11),
  ('mixed-v2', 100, 71, 10)
on conflict (campaign, level) do update
  set source_level = excluded.source_level, size = excluded.size;

-- Stop (and roll back) if the order doesn't match the board catalog.
do $$
declare bad int;
begin
  select count(*) into bad from bd_private.campaign_order o
    left join bd_private.campaign c on c.level = o.source_level
   where o.campaign = 'mixed-v2' and (c.level is null or c.size <> o.size);
  -- Levels 1-100 only, so this still passes after expansion-600.sql adds 101-600.
  if bad > 0 or (select count(*) from bd_private.campaign_order where campaign = 'mixed-v2' and level <= 100) <> 100
     or (select count(distinct source_level) from bd_private.campaign_order where campaign = 'mixed-v2' and level <= 100) <> 100
     or (select count(*) from bd_private.campaign where level <= 100) <> 100 then
    raise exception 'mixed-v2 order does not match the board catalog; nothing changed';
  end if;
end $$;

-- ---------------------------------------------------------------- helpers

-- Raises a rule error unless p_cells solves board p_board. Same checks as
-- bd_submit (kept separate so the original function stays untouched).
create or replace function bd_private.check_solution(p_board int, p_cells int[])
returns void language plpgsql stable set search_path = '' as $$
declare
  n int;
  g smallint[];
  c int;
begin
  select size, regions into n, g from bd_private.campaign where level = p_board;
  if not found then
    raise exception 'no_such_level' using errcode = '22023';
  end if;
  if p_cells is null or cardinality(p_cells) <> n or array_ndims(p_cells) <> 1 then
    raise exception 'wrong_count' using errcode = '22023';
  end if;
  foreach c in array p_cells loop
    if c is null or c < 0 or c >= n * n then
      raise exception 'bad_cell' using errcode = '22023';
    end if;
  end loop;
  if (select count(distinct x / n) from unnest(p_cells) x) <> n then
    raise exception 'rule_row' using errcode = '22023';
  end if;
  if (select count(distinct x % n) from unnest(p_cells) x) <> n then
    raise exception 'rule_column' using errcode = '22023';
  end if;
  if (select count(distinct g[x + 1]) from unnest(p_cells) x) <> n then
    raise exception 'rule_region' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_cells) with ordinality a(x, i)
    join unnest(p_cells) with ordinality b(y, j) on i < j
    where abs(x / n - y / n) <= 1 and abs(x % n - y % n) <= 1
  ) then
    raise exception 'rule_touch' using errcode = '22023';
  end if;
end $$;

create or replace function bd_private.require_campaign(p_campaign text)
returns text language plpgsql immutable set search_path = '' as $$
begin
  if p_campaign is null or p_campaign not in ('classic-v1', 'mixed-v2') then
    raise exception 'no_such_campaign' using errcode = '22023';
  end if;
  return p_campaign;
end $$;

-- ---------------------------------------------------------------- API

-- Leaderboard for one campaign: rank, name, last completed level in it.
create or replace function public.bd_leaderboard_run(p_campaign text, p_limit int default 50)
returns json language plpgsql stable security definer set search_path = '' as $$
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
      order by g.last_level desc, p.display_name
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) r);
end $$;

-- The caller's name, level and rank in one campaign, plus every hint they
-- have used (hints are per board and shared by all campaigns).
create or replace function public.bd_me_run(p_campaign text)
returns json language plpgsql stable security definer set search_path = '' as $$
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
    'rank', case when lvl > 0 then (
      case when camp = 'classic-v1'
        then (select count(*) + 1 from bd_private.players q where q.last_level > lvl)
        else (select count(*) + 1 from bd_private.progress q where q.campaign = camp and q.last_level > lvl)
      end) end,
    'hints', (select coalesce(json_agg(json_build_object('board', h.board, 'cell', h.cell) order by h.board), '[]'::json)
                from bd_private.hints h where h.player_id = uid));
end $$;

-- Record a solve in one campaign. Only the next level counts; earlier
-- levels are a safe no-op. p_cells are checked against the board that
-- level plays in that campaign.
create or replace function public.bd_submit_run(p_campaign text, p_level int, p_cells int[])
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
  camp text := bd_private.require_campaign(p_campaign);
  cur int;
  board int;
begin
  if camp = 'classic-v1' then
    return public.bd_submit(p_level, p_cells);
  end if;
  if p_level is null or p_cells is null then
    raise exception 'bad_request' using errcode = '22023';
  end if;

  insert into bd_private.players (id, display_name) values (uid, 'New player')
  on conflict (id) do nothing;
  insert into bd_private.progress (player_id, campaign) values (uid, camp)
  on conflict do nothing;
  select last_level into cur from bd_private.progress
   where player_id = uid and campaign = camp for update;

  if p_level <= cur then
    return json_build_object('recorded', false, 'level', cur);
  end if;
  if p_level <> cur + 1 then
    raise exception 'not_next_level' using errcode = '22023';
  end if;
  select source_level into board from bd_private.campaign_order
   where campaign = camp and level = p_level;
  if not found then
    raise exception 'no_such_level' using errcode = '22023';
  end if;

  perform bd_private.check_solution(board, p_cells);

  update bd_private.progress set last_level = p_level
   where player_id = uid and campaign = camp;
  return json_build_object('recorded', true, 'level', p_level);
end $$;

-- Spend the caller's one hint on a board. If it was already spent (another
-- device, another campaign), nothing changes and the original cell comes back.
create or replace function public.bd_use_hint(p_board int, p_cell int)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
  n int;
  got int;
  fresh boolean := false;
begin
  select size into n from bd_private.campaign where level = p_board;
  if not found then
    raise exception 'no_such_level' using errcode = '22023';
  end if;
  if p_cell is null or p_cell < 0 or p_cell >= n * n then
    raise exception 'bad_cell' using errcode = '22023';
  end if;
  insert into bd_private.players (id, display_name) values (uid, 'New player')
  on conflict (id) do nothing;
  insert into bd_private.hints (player_id, board, cell) values (uid, p_board, p_cell)
  on conflict (player_id, board) do nothing
  returning cell into got;
  fresh := got is not null;
  if not fresh then
    select cell into got from bd_private.hints where player_id = uid and board = p_board;
  end if;
  return json_build_object('board', p_board, 'cell', got, 'new', fresh);
end $$;

-- ---------------------------------------------------------------- grants
revoke all on function public.bd_leaderboard_run(text, int)      from public, anon, authenticated;
revoke all on function public.bd_me_run(text)                    from public, anon, authenticated;
revoke all on function public.bd_submit_run(text, int, int[])    from public, anon, authenticated;
revoke all on function public.bd_use_hint(int, int)              from public, anon, authenticated;
revoke all on function bd_private.check_solution(int, int[])     from public, anon, authenticated;
revoke all on function bd_private.require_campaign(text)         from public, anon, authenticated;

grant execute on function public.bd_leaderboard_run(text, int)   to anon, authenticated;
grant execute on function public.bd_me_run(text)                 to authenticated;
grant execute on function public.bd_submit_run(text, int, int[]) to authenticated;
grant execute on function public.bd_use_hint(int, int)           to authenticated;

commit;
