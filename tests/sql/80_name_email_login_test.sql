-- 17_name_email_login.sql: name + e-mail login (anonymous auth user, no e-mail claim).
\set ON_ERROR_STOP 1
create or replace function pg_temp.login(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', '', false); end $$;
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000f1');
select 'joined existing (by e-mail)', (public.join_team('Deeya', 'DEEYA@test.local') = (select id from people where name = 'Deeya'));
select 'role', public.app_role();
select 'sees own row', count(*) from people where id = public.current_person_id();
select 'sees others tasks', count(*) from tasks where owner_id <> public.current_person_id();
select pg_temp.login('00000000-0000-0000-0000-0000000000f2');
select 'second device same person', (public.join_team('Deeya K', 'deeya@test.local') = (select id from people where name = 'Deeya'));
select pg_temp.login('00000000-0000-0000-0000-0000000000f3');
select 'new person', public.join_team('Brand New', 'new.person@test.local') is not null;
select 'new person role', public.app_role();
do $$ begin perform public.join_team('X', 'not-an-email'); raise exception 'bad e-mail accepted'; exception when others then if sqlerrm like 'bad e-mail%' then raise; end if; end $$;
reset role;
update people set email = 'boss@test.local' where role = 'admin' and id = (select min(id::text)::uuid from people where role = 'admin');
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000f4');
do $$ begin perform public.join_team('Boss', 'boss@test.local'); raise exception 'admin e-mail accepted'; exception when others then if sqlerrm like 'admin e-mail%' then raise; end if; end $$;
select 'admin refused, no role', coalesce(public.app_role(), 'none');
reset role;
