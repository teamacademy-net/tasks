-- RLS + trigger tests. Run on a fresh DB after the stub + schema + reference data.
\set ON_ERROR_STOP 1
update people set email = lower(name)||'@test.local' where name in ('Dinesh','Devi','Seema','Nithya');
update people set role='viewer' where name='Nithya';
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','dinesh@test.local'),
 ('00000000-0000-0000-0000-00000000000b','devi@test.local'),
 ('00000000-0000-0000-0000-00000000000c','seema@test.local'),
 ('00000000-0000-0000-0000-00000000000d','nithya@test.local'),
 ('00000000-0000-0000-0000-00000000000e','stranger@test.local');
select name, user_id is not null as linked from people where email is not null order by name;

create or replace function pg_temp.login(uid text, email text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); perform set_config('request.jwt.claim.email', email, false); end $$;

-- Admin creates tasks for Devi and Seema
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
insert into tasks (title, domain_id, category_id, owner_id, deadline)
 select 'T-devi', 'TS', (select id from categories where name='Power BI'), (select id from people where name='Devi'), current_date - 2;
insert into tasks (title, domain_id, owner_id, deadline, recurrence)
 select 'T-seema-weekly', 'RRF', (select id from people where name='Seema'), current_date + 1, 'weekly';
do $$ begin
  begin
    insert into tasks (title, domain_id, category_id, owner_id, deadline)
      select 'bad-cat', 'RRF', (select id from categories where name='Power BI'), (select id from people where name='Devi'), current_date;
    raise exception 'category/domain FK not enforced';
  exception when foreign_key_violation then null; end;
end $$;
select 'admin sees', count(*) from tasks;

-- Devi (member) sees only her task
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
select 'devi sees', count(*), string_agg(title, ',') from tasks;
update tasks set status='In progress' where title='T-seema-weekly';  -- should affect 0 rows
select 'devi touched seema task?', count(*) from tasks where status='In progress';
update tasks set pct_complete=50 where title='T-devi';
insert into tasks (title, domain_id, owner_id, deadline) select 'T-devi-own', 'TA', (select id from people where name='Devi'), current_date+5;
do $$ begin
  begin
    insert into tasks (title, domain_id, owner_id, deadline, created_by)
      select 'spoof', 'TA', (select id from people where name='Devi'), current_date, (select id from people where name='Dinesh');
    raise exception 'spoofed created_by allowed';
  exception when insufficient_privilege then null; end;
end $$;
insert into comments (entity_type, entity_id, body) select 'task', id, 'On it' from tasks where title='T-devi';
select 'devi comments visible', count(*) from comments;

-- Seema completes weekly task -> next instance created
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
update tasks set status='Done' where title='T-seema-weekly';
select 'seema sees', count(*), string_agg(title||':'||status||':'||deadline, ' | ' order by deadline) from tasks;
select 'seema sees comments', count(*) from comments;
select 'seema sees people', count(*) from people;

-- Viewer: sees everything, cannot write
select pg_temp.login('00000000-0000-0000-0000-00000000000d','nithya@test.local');
select 'viewer sees', count(*) from tasks;
update tasks set notes='x';
select 'viewer wrote notes?', count(*) from tasks where notes='x';

-- Stranger (not on team list): sees nothing
select pg_temp.login('00000000-0000-0000-0000-00000000000e','stranger@test.local');
select 'stranger sees tasks/people', (select count(*) from tasks), (select count(*) from people);

-- Products: stage -> pct, history
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
insert into products (tracker, product_code, name, owner_id, extra) select 'course','C-1','Test course',(select id from people where name='Devi'),'{"course_code":"PL-300"}';
update products set stage='Review & QA' where product_code='C-1';
select 'product', stage, pct_complete, status from products;
update products set stage='Launched' where product_code='C-1';
select 'product launched', stage, pct_complete, status, actual_launch_date = current_date from products;
select 'stage history', count(*) from product_stage_history;
select 'activity rows', action, count(*) from activity_log group by action order by action;
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
select 'seema sees products', count(*) from products;
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
select 'devi sees products', count(*) from products;
select 'devi activity rows', count(*) from activity_log;
reset role;
