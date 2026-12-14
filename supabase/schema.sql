-- BoucheDoku shared leaderboard (Supabase / Postgres)
--
-- Run this whole file once in the Supabase SQL editor, then run
-- campaign-seed.sql. Safe to re-run.
--
-- Design:
--   * Tables live in a private schema the public API cannot reach.
--   * The browser can only call the four functions at the bottom.
--   * A player is identified by auth.uid() (stable account ID), never by name.
--   * bd_submit re-checks the placements against the fixed campaign and only
--     accepts the player's next level. Repeats and replays change nothing.
--   * Stored per player: account ID, display name, last completed level.
--     No email, no dates, no times.

create schema if not exists bd_private;
revoke all on schema bd_private from public;

create table if not exists bd_private.campaign (
  level   int primary key check (level between 1 and 100),
  size    int not null check (size between 4 and 12),
  regions smallint[] not null,               -- row-major, region ID per cell
  check (cardinality(regions) = size * size)
);

create table if not exists bd_private.players (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 32),
  last_level   int  not null default 0 check (last_level between 0 and 100)
);

-- Belt and braces: no direct table access even if someone grants the schema.
alter table bd_private.campaign enable row level security;
alter table bd_private.players  enable row level security;
revoke all on all tables in schema bd_private from public;

create index if not exists players_rank_idx on bd_private.players (last_level desc, display_name);

-- ---------------------------------------------------------------- helpers

create or replace function bd_private.clean_name(raw text)
returns text language sql immutable set search_path = '' as $$
  select nullif(
    left(btrim(regexp_replace(regexp_replace(coalesce(raw, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), 32),
    '')
$$;

-- Signed-in, non-anonymous user, or an error.
create or replace function bd_private.require_user()
returns uuid language plpgsql stable set search_path = '' as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'anonymous_not_allowed' using errcode = '28000';
  end if;
  return uid;
end $$;

-- ---------------------------------------------------------------- API

-- Public leaderboard: rank (ties share a rank), name, last completed level.
create or replace function public.bd_leaderboard(p_limit int default 50)
returns json language sql stable security definer set search_path = '' as $$
  select coalesce(json_agg(json_build_object(
           'rank', r.rank, 'name', r.display_name, 'level', r.last_level, 'me', r.me)
           order by r.rank, r.display_name), '[]'::json)
  from (
    select rank() over (order by p.last_level desc) as rank,
           p.display_name, p.last_level,
           (p.id = auth.uid()) as me
    from bd_private.players p
    where p.last_level > 0
    order by p.last_level desc, p.display_name
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) r
$$;

-- The caller's own row (or nulls if they have never saved anything).
create or replace function public.bd_me()
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
  p bd_private.players;
begin
  select * into p from bd_private.players where id = uid;
  if not found then
    return json_build_object('name', null, 'level', 0, 'rank', null);
  end if;
  return json_build_object(
    'name', p.display_name,
    'level', p.last_level,
    'rank', case when p.last_level > 0 then
              (select count(*) + 1 from bd_private.players q where q.last_level > p.last_level)
            end);
end $$;

create or replace function public.bd_set_name(p_name text)
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
  clean text := bd_private.clean_name(p_name);
  lvl int;
begin
  if clean is null then
    raise exception 'bad_name' using errcode = '22023';
  end if;
  insert into bd_private.players as p (id, display_name) values (uid, clean)
  on conflict (id) do update set display_name = excluded.display_name
  returning p.last_level into lvl;
  return json_build_object('name', clean, 'level', lvl);
end $$;

-- Record a solve. p_cells = the n cell indexes (row * size + col) holding faces.
create or replace function public.bd_submit(p_level int, p_cells int[])
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
  cur int;
  n int;
  g smallint[];
  c int;
begin
  if p_level is null or p_cells is null then
    raise exception 'bad_request' using errcode = '22023';
  end if;

  -- Lock (or create) the player's row so concurrent submits serialize.
  insert into bd_private.players (id, display_name) values (uid, 'New player')
  on conflict (id) do nothing;
  select last_level into cur from bd_private.players where id = uid for update;

  -- Already recorded (retry or replay of an earlier level): safe no-op.
  if p_level <= cur then
    return json_build_object('recorded', false, 'level', cur);
  end if;
  if p_level <> cur + 1 then
    raise exception 'not_next_level' using errcode = '22023';
  end if;

  select size, regions into n, g from bd_private.campaign where level = p_level;
  if not found then
    raise exception 'no_such_level' using errcode = '22023';
  end if;

  if cardinality(p_cells) <> n or array_ndims(p_cells) <> 1 then
    raise exception 'wrong_count' using errcode = '22023';
  end if;
  foreach c in array p_cells loop
    if c is null or c < 0 or c >= n * n then
      raise exception 'bad_cell' using errcode = '22023';
    end if;
  end loop;

  -- One per row, one per column, one per region (n cells, n distinct each).
  if (select count(distinct x / n) from unnest(p_cells) x) <> n then
    raise exception 'rule_row' using errcode = '22023';
  end if;
  if (select count(distinct x % n) from unnest(p_cells) x) <> n then
    raise exception 'rule_column' using errcode = '22023';
  end if;
  if (select count(distinct g[x + 1]) from unnest(p_cells) x) <> n then
    raise exception 'rule_region' using errcode = '22023';
  end if;
  -- No two faces touch, edge or corner (row and column distance).
  if exists (
    select 1 from unnest(p_cells) with ordinality a(x, i)
    join unnest(p_cells) with ordinality b(y, j) on i < j
    where abs(x / n - y / n) <= 1 and abs(x % n - y % n) <= 1
  ) then
    raise exception 'rule_touch' using errcode = '22023';
  end if;

  update bd_private.players set last_level = p_level where id = uid;
  return json_build_object('recorded', true, 'level', p_level);
end $$;

-- Remove the caller's leaderboard row. (The sign-in record itself is in
-- Supabase Auth; delete it from the dashboard if a player asks.)
create or replace function public.bd_delete_me()
returns json language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := bd_private.require_user();
begin
  delete from bd_private.players where id = uid;
  return json_build_object('deleted', true);
end $$;

-- ---------------------------------------------------------------- grants
-- Supabase grants EXECUTE on new public functions to anon/authenticated by
-- default, so revoke everything first, then grant exactly what's needed.
revoke all on function public.bd_leaderboard(int)   from public, anon, authenticated;
revoke all on function public.bd_me()               from public, anon, authenticated;
revoke all on function public.bd_set_name(text)     from public, anon, authenticated;
revoke all on function public.bd_submit(int, int[]) from public, anon, authenticated;
revoke all on function public.bd_delete_me()        from public, anon, authenticated;
revoke all on function bd_private.clean_name(text)  from public, anon, authenticated;
revoke all on function bd_private.require_user()    from public, anon, authenticated;

grant execute on function public.bd_leaderboard(int)   to anon, authenticated;
grant execute on function public.bd_me()               to authenticated;
grant execute on function public.bd_set_name(text)     to authenticated;
grant execute on function public.bd_submit(int, int[]) to authenticated;
grant execute on function public.bd_delete_me()        to authenticated;
