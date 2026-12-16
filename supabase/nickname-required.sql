-- BoucheDoku: a nickname is required to appear on the leaderboard.
--
-- Run this whole file once in the Supabase SQL editor, AFTER schema.sql,
-- campaign-seed.sql, mixed-campaign.sql and expansion-600.sql. Safe to re-run.
--
-- What it changes:
--   * Accounts still named "New player" (the placeholder the server gives an
--     account before it picks a nickname) are left off the public
--     leaderboard, and ranks are counted among named players only.
--   * bd_set_name refuses "New player" (any capitalisation) as a nickname.
--   * bd_me_run gives an unnamed player no rank (they aren't on the board).
-- What it does NOT change: progress, levels, hints, scoring and the solve
-- checks. An unnamed player's verified levels are kept, and they show up
-- on the board as soon as they pick a nickname.

begin;

-- True for "no nickname yet": empty or the "New player" placeholder.
create or replace function bd_private.is_placeholder_name(p_name text)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(lower(bd_private.clean_name(p_name)), '') in ('', 'new player')
$$;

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
  if bd_private.is_placeholder_name(clean) then
    raise exception 'reserved_name' using errcode = '22023';
  end if;
  insert into bd_private.players as p (id, display_name) values (uid, clean)
  on conflict (id) do update set display_name = excluded.display_name
  returning p.last_level into lvl;
  return json_build_object('name', clean, 'level', lvl);
end $$;

-- Original single-order board (kept for the old page): named players only.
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
    where p.last_level > 0 and not bd_private.is_placeholder_name(p.display_name)
    order by p.last_level desc, p.display_name
    limit greatest(1, least(coalesce(p_limit, 50), 200))
  ) r
$$;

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
        and not bd_private.is_placeholder_name(p.display_name)
      order by g.last_level desc, p.display_name
      limit greatest(1, least(coalesce(p_limit, 50), 200))
    ) r);
end $$;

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
    'rank', case when lvl > 0 and not bd_private.is_placeholder_name(nm) then (
      case when camp = 'classic-v1'
        then (select count(*) + 1 from bd_private.players q
               where q.last_level > lvl and not bd_private.is_placeholder_name(q.display_name))
        else (select count(*) + 1 from bd_private.progress q join bd_private.players qp on qp.id = q.player_id
               where q.campaign = camp and q.last_level > lvl and not bd_private.is_placeholder_name(qp.display_name))
      end) end,
    'hints', (select coalesce(json_agg(json_build_object('board', h.board, 'cell', h.cell) order by h.board), '[]'::json)
                from bd_private.hints h where h.player_id = uid));
end $$;

revoke all on function bd_private.is_placeholder_name(text) from public, anon, authenticated;
revoke all on function public.bd_set_name(text)              from public, anon, authenticated;
revoke all on function public.bd_leaderboard(int)            from public, anon, authenticated;
revoke all on function public.bd_leaderboard_run(text, int)  from public, anon, authenticated;
revoke all on function public.bd_me_run(text)                from public, anon, authenticated;
grant execute on function public.bd_set_name(text)             to authenticated;
grant execute on function public.bd_leaderboard(int)           to anon, authenticated;
grant execute on function public.bd_leaderboard_run(text, int) to anon, authenticated;
grant execute on function public.bd_me_run(text)               to authenticated;

commit;
