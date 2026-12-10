-- Version 3 (10_notifications_v3.sql). Runs last.
\set ON_ERROR_STOP 1
create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.headers', '', false); perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;
select 'no open deadlines', count(*) from tasks where status <> 'Done' and deadline is not null;
-- admin assigns to Seema → Seema notified
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
insert into tasks (title, owner_id, domain_id) select 'V3 assigned', id, 'TA' from people where name = 'Seema';
reset role;
select 'seema assigned notes', count(*) from notifications n join people p on p.id = n.person_id where p.name = 'Seema' and kind = 'assigned';
-- age an own task by 15 days
update tasks set created_at = now() - interval '15 days' where title = 'V3 assigned';
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
select 'seema unread after refresh', public.refresh_notifications();
select 'seema kinds', string_agg(kind, ',' order by kind) from notifications where task_id = (select id from tasks where title = 'V3 assigned');
select 'seema sees others notes', count(*) from notifications where person_id <> public.current_person_id();
select 'refresh again idempotent', public.refresh_notifications();
-- start → started_at set; finish → admin notified
update tasks set status = 'In progress' where title = 'V3 assigned';
select 'started_at set', started_at is not null from tasks where title = 'V3 assigned';
update tasks set status = 'Done' where title = 'V3 assigned';
update notifications set read_at = now() where person_id = public.current_person_id();
select 'seema unread now', public.refresh_notifications();
do $$ begin
  begin update notifications set body = 'hack'; raise exception 'body editable';
  exception when insufficient_privilege then null; end;
end $$;
-- member cannot delete people
do $$ begin
  begin perform public.delete_person((select id from people where name = 'Devi')); raise exception 'member deleted';
  exception when raise_exception then if sqlerrm = 'member deleted' then raise; end if; end;
end $$;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'admin notes for seema task', string_agg(kind, ',' order by kind) from notifications where task_id = (select id from tasks where title = 'V3 assigned');
select 'delete devi', public.delete_person((select id from people where name = 'Devi')) is null;
reset role;
select 'devi gone', count(*) from people where name = 'Devi';
select 'devi login gone', count(*) from auth.users where id = '00000000-0000-0000-0000-00000000000b';
select 'devi tasks gone', count(*) from tasks t where not exists (select 1 from people p where p.id = t.owner_id);
-- own task: no reminders
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
insert into tasks (title, owner_id, domain_id) values ('V3 own task', public.current_person_id(), 'TA');
reset role;
update tasks set created_at = now() - interval '20 days' where title = 'V3 own task';
select 'refresh', public.refresh_notifications() >= 0;
select 'own task reminders', string_agg(kind, ',' order by kind) from notifications where task_id = (select id from tasks where title = 'V3 own task');
