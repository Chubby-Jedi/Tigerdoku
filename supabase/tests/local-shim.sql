-- LOCAL TESTING ONLY. Never run this on Supabase.
-- Mimics the bits of Supabase that schema.sql relies on: the anon and
-- authenticated roles, auth.users, auth.uid() and auth.jwt().
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key);
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant usage on schema auth, public to anon, authenticated;
grant execute on all functions in schema auth to anon, authenticated;
-- Supabase's default: new public functions are executable by these roles.
alter default privileges in schema public grant execute on functions to anon, authenticated;
