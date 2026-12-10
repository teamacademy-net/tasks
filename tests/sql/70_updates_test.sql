\set ON_ERROR_STOP 1
create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.headers', '', false); perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
insert into work_updates (title, body) values ('Calls', '42 calls taken');
select 'seema own update', count(*) from work_updates;
do $$ begin
  begin insert into work_updates (person_id, title) select id, 'x' from people where name = 'Kanmani'; raise exception 'spoofed';
  exception when insufficient_privilege or check_violation then null; when raise_exception then if sqlerrm = 'spoofed' then raise; end if; end;
end $$;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'admin sees updates', count(*) >= 1 from work_updates;
reset role;
