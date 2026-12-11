-- =====================================================================
-- 18_new_admin_link.sql
-- Makes a NEW private admin link (open portal, no sign-in) and shows it.
-- The old admin link stops working. Bookmark the new one; keep it private.
-- Use this instead of re-running 09 (09 would undo the name + e-mail
-- sign-in from 17). Safe to run any time.
-- =====================================================================
with k as (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as k),
     del as (delete from public.admin_keys),
     ins as (insert into public.admin_keys (key_hash) select encode(sha256(convert_to(k, 'utf8')), 'hex') from k)
select 'https://teamacademy-net.github.io/tasks/#admin=' || k as "YOUR ADMIN LINK (bookmark it, keep it private)" from k;
