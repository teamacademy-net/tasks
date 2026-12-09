-- Admin link (09_admin_link.sql). Runs after 40_open_signup_test.sql. :key is set by the runner.
\set ON_ERROR_STOP 1
select set_config('request.jwt.claim.sub', '', false);
set role anon;
select 'anon no key tasks', count(*) from tasks;
select 'anon no key people', count(*) from people;
select set_config('request.headers', '{"x-admin-key":"wrong"}', false);
select 'anon wrong key tasks', count(*) from tasks;
select set_config('request.headers', json_build_object('x-admin-key', :'key')::text, false);
select 'link role', public.app_role();
select 'link sees all tasks', count(*) = (select count(*) from tasks) from tasks;
select 'link people', count(*) > 5 from people;
insert into tasks (title, owner_id, domain_id) select 'Link test task', id, 'TA' from people where name = 'Devi' returning 'link insert ok', created_by = public.link_admin_id();
select 'link cannot read keys';
do $$ begin perform 1 from admin_keys; raise exception 'keys readable'; exception when insufficient_privilege then null; end $$;
reset role;
select 'unrls tables', count(*) from pg_tables where schemaname='public' and not rowsecurity;
