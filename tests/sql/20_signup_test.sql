-- Self sign-up + admin approval (05_signup_approvals.sql). Runs after 10_rls_test.sql.
\set ON_ERROR_STOP 1
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000f1','afrin@test.local'),
                                          ('00000000-0000-0000-0000-0000000000f2','kanmani@test.local');
create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-0000000000f1','afrin@test.local');
select 'afrin request', public.request_access('Afrin');
select 'afrin sees tasks before approval', count(*) from tasks;
select pg_temp.login('00000000-0000-0000-0000-0000000000f2','kanmani@test.local');
select 'kanmani request', public.request_access('Kanmani R');
select 'kanmani sees other requests', count(*) from access_requests;
-- a member cannot approve
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
do $$ begin
  begin perform public.approve_access('00000000-0000-0000-0000-0000000000f1'); raise exception 'member could approve';
  exception when raise_exception then if sqlerrm = 'member could approve' then raise; end if; end;
end $$;
select 'devi sees requests', count(*) from access_requests;
-- admin approves: Afrin as a new person, Kanmani linked to the existing Kanmani row
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'admin sees requests', count(*) from access_requests;
select 'approve afrin', public.approve_access('00000000-0000-0000-0000-0000000000f1') is not null;
select 'approve kanmani', public.approve_access('00000000-0000-0000-0000-0000000000f2', (select id from people where name='Kanmani')) is not null;
select 'people', name, role, email, user_id is not null from people where name in ('Afrin','Kanmani') order by name;
select 'requests left', count(*) from access_requests;
select pg_temp.login('00000000-0000-0000-0000-0000000000f1','afrin@test.local');
select 'afrin status now', public.request_access('Afrin');
select 'afrin is', role from people where user_id = auth.uid();
reset role;
