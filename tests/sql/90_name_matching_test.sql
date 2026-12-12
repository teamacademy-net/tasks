-- 21_name_matching.sql: forgiving name match, shared e-mails.
\set ON_ERROR_STOP 1
insert into people (name, role) values ('Afrin', 'member') on conflict (name) do nothing;
insert into people (name, role, email) values ('Afrin (info)', 'member', 'info@test.local') on conflict (name) do nothing;
insert into daily_items (person_id, title) select id, 'PPTs' from people where name = 'Afrin' and not exists (select 1 from daily_items d where d.person_id = people.id);
create or replace function pg_temp.login(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', '', false); end $$;
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000aa01');
select public.join_team('afrin mumal', 'a@x.com') is not null as joined \gset
select 'afrin mumal', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa02');
select public.join_team('info afrin', 'info@test.local') is not null as joined \gset
select 'info afrin (shared mail)', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa03');
select public.join_team('A Afrin', 'info@test.local') is not null as joined \gset
select 'a afrin', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa04');
select public.join_team('Afryn', 'z@x.com') is not null as joined \gset
select 'afryn typo', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa05');
select public.join_team('Deeya', 'info@test.local') is not null as joined \gset
select 'deeya with shared mail', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa06');
select public.join_team('Ravi Kumar', 'info@test.local') is not null as joined \gset
select 'unknown name -> new member', (select name from people where id = public.current_person_id());
select pg_temp.login('00000000-0000-0000-0000-00000000aa07');
select public.join_team('Dinesh', 'info@test.local') is not null as joined \gset
select 'admin name not matched', (select role from people where id = public.current_person_id());
reset role;
