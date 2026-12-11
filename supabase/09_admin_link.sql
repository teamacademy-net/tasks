-- =====================================================================
-- 09_admin_link.sql
-- A private admin link that opens the admin portal with no sign-in.
-- Run it once: the result shows YOUR ADMIN LINK. Bookmark it and keep it
-- private (anyone with it is admin). Running this file again makes a new
-- link and the old one stops working. After 17, use 18_new_admin_link.sql
-- instead (re-running 09 would undo the name + e-mail sign-in).
-- The secret is never stored in GitHub, only its fingerprint (SHA-256)
-- is kept in the database.
-- Requires 01–08. Safe to run more than once.
-- =====================================================================

create table if not exists public.admin_keys (
  key_hash   text primary key,
  created_at timestamptz not null default now()
);
alter table public.admin_keys enable row level security;   -- no policies: nobody can read it via the API
revoke all on public.admin_keys from anon, authenticated;

-- True when the request carries a valid x-admin-key header.
create or replace function public.admin_key_ok() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_keys
     where key_hash = encode(sha256(convert_to(
             coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-key', ''), 'utf8')), 'hex')
       and coalesce(nullif(current_setting('request.headers', true), '')::json ->> 'x-admin-key', '') <> '')
$$;

-- The admin used for the link: the first active admin on the team list.
create or replace function public.link_admin_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.people where role = 'admin' and active order by created_at, name limit 1
$$;

create or replace function public.current_person_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from public.people where user_id = auth.uid() and active),
    case when auth.uid() is null and public.admin_key_ok() then public.link_admin_id() end)
$$;

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role from public.people where user_id = auth.uid() and active),
    case when auth.uid() is null and public.admin_key_ok() and public.link_admin_id() is not null then 'admin' end)
$$;

-- Let the link (which talks to the database as "anon") use the same rules.
-- Without a valid key, every rule still answers "no" for anon.
do $$
declare r record;
begin
  for r in select schemaname, tablename, policyname from pg_policies
            where schemaname = 'public' and roles = '{authenticated}'
  loop
    execute format('alter policy %I on %I.%I to authenticated, anon', r.policyname, r.schemaname, r.tablename);
  end loop;
  for r in select schemaname, tablename, policyname from pg_policies
            where schemaname = 'storage' and tablename = 'objects' and policyname like 'proof_%' and roles = '{authenticated}'
  loop
    execute format('alter policy %I on %I.%I to authenticated, anon', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

grant usage on schema public to anon;
grant select, insert, update, delete on all tables in schema public to anon;
grant usage, select on all sequences in schema public to anon;
revoke all on public.admin_keys from anon, authenticated;
grant execute on function public.current_person_id() to anon, authenticated;

-- Make a fresh key and show the link once.
with k as (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as k),
     del as (delete from public.admin_keys),
     ins as (insert into public.admin_keys (key_hash) select encode(sha256(convert_to(k, 'utf8')), 'hex') from k)
select 'https://teamacademy-net.github.io/tasks/#admin=' || k as "YOUR ADMIN LINK (bookmark it, keep it private)" from k;
