-- Daily tasks, leave days and member-added one-time tasks (06). Runs after 20.
\set ON_ERROR_STOP 1
create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;
set role authenticated;
-- admin sets up Devi's daily list
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
insert into daily_items (person_id, title, sort) select id, x, n from people, unnest(array['Video processing','Calendar admin','SMM post']) with ordinality as t(x, n) where name='Devi';
select 'devi items', count(*) from daily_items;
-- admin cannot tick for Devi? (admin may: allowed for corrections) -> skip
-- Devi ticks one item today, cannot tick for next week, cannot tick Seema's item
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
select 'devi sees items', count(*) from daily_items;
insert into daily_checks (item_id, day, note) select id, public.person_today(person_id), 'done 3 videos' from daily_items where title='Video processing';
do $$ begin
  begin insert into daily_checks (item_id, day) select id, public.person_today(person_id) + 7 from daily_items where title='Calendar admin'; raise exception 'future tick allowed';
  exception when raise_exception then if sqlerrm = 'future tick allowed' then raise; end if; end;
  begin insert into daily_items (person_id, title) select current_person_id(), 'self item'; raise exception 'member added daily item';
  exception when insufficient_privilege then null; end;
end $$;
select 'devi ticks today', count(*) from daily_checks;
-- leave day + member adds an own one-time task without deadline; cannot assign to Seema
insert into leave_days (person_id, day) values (current_person_id(), public.person_today(current_person_id()) + 1);
insert into tasks (title, owner_id) values ('Website dev phase 1', current_person_id());
do $$ begin
  begin insert into tasks (title, owner_id) select 'for seema', id from people where name='Seema'; raise exception 'member assigned to others';
  exception when insufficient_privilege then null; end;
end $$;
select 'devi own task', title, domain_id, deadline is null, status from tasks where title='Website dev phase 1';
-- Seema can't see Devi's ticks
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
select 'seema sees devi ticks', count(*) from daily_checks;
select 'seema sees devi items', count(*) from daily_items;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'admin sees ticks', count(*) from daily_checks;
select 'statuses now', string_agg(distinct status, ',') from tasks;
reset role;
