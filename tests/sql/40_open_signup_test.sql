-- Open sign-up (08_open_signup.sql): no approval needed. Runs after 30_daily_test.sql.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1','deeya@test.local'),
                                          ('00000000-0000-0000-0000-0000000000e2','stranger@test.local'),
                                          ('00000000-0000-0000-0000-0000000000e3','afrin2@test.local');
create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000e1','deeya@test.local');
select 'deeya open', public.request_access('Deeya K');
select 'deeya linked to existing', count(*) from people where name = 'Deeya' and user_id = '00000000-0000-0000-0000-0000000000e1';
select 'deeya role', public.app_role();
select pg_temp.login('00000000-0000-0000-0000-0000000000e2','stranger@test.local');
select 'stranger open', public.request_access('Zed Q');
select 'stranger is new member', role from people where user_id = '00000000-0000-0000-0000-0000000000e2';
select 'stranger sees others tasks', count(*) from tasks where owner_id <> public.current_person_id();
select pg_temp.login('00000000-0000-0000-0000-0000000000e3','afrin2@test.local');
select 'duplicate name ok', public.request_access('Afrin');
select 'second afrin name', name from people where user_id = '00000000-0000-0000-0000-0000000000e3';
select 'again', public.request_access('Afrin');
reset role;
