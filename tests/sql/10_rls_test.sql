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

-- Products: default 11 stages copied, progress from applicable stages
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
insert into products (tracker, product_code, name, owner_id) select 'course','C-1','Test course',(select id from people where name='Seema');
select 'stages copied', count(*) from product_stages;
update product_stages set status='Not applicable' where name like 'Assessments%';
update product_stages set status='Done' where sort in (1,2);
update product_stages set assignee_id=(select id from people where name='Devi'), due_date=current_date - 1 where sort=3;
select 'after 2 of 10 done', pct_complete, current_stage, current_stage_due = current_date - 1 as due_ok, status from products;
-- Devi: assigned to a stage -> can see the product and update her stage, not rename it
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
select 'devi sees products', count(*) from products;
update product_stages set status='Done', notes='trainer confirmed' where sort=3;
do $$ begin
  begin update product_stages set name='hacked' where sort=3; raise exception 'assignee could rename'; exception when raise_exception then
    if sqlerrm = 'assignee could rename' then raise; end if; end;
end $$;
update product_stages set status='Done' where sort=4; -- not hers: 0 rows
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'after devi', pct_complete, current_stage from products;
update product_stages set status='Done' where status <> 'Not applicable';
select 'all done', pct_complete, current_stage, status, actual_launch_date = current_date from products;
-- Admin re-orders / renames / adds / removes stages
update product_stages set name='Instructor confirmed', sort=30 where sort=3;
insert into product_stages (product_id, name, sort, status) select id, 'Extra stage', 40, 'Not started' from products;
select 'with extra stage', pct_complete, current_stage, status from products;
delete from product_stages where name='Extra stage';
select 'extra removed', pct_complete, status from products;
-- Seema (owner) sees it; Nithya (viewer) sees it read-only
select pg_temp.login('00000000-0000-0000-0000-00000000000c','seema@test.local');
select 'owner sees products', count(*) from products;
select pg_temp.login('00000000-0000-0000-0000-00000000000d','nithya@test.local');
update product_stages set notes='viewer edit';
select 'viewer edited stages?', count(*) from product_stages where notes='viewer edit';
select 'viewer sees candidates', count(*) from catalogue_candidates;
-- Catalogue review: approve creates product with stages; existing products never overwritten
reset role;
insert into catalogue_candidates (suggested_tracker, name, description, product_url, published_price, source_site, researched_on)
values ('course','Researched course','From site','https://www.example.test/a','$10','teamacademy.net',current_date),
       ('certification','Dup of existing','x','https://www.example.test/b','$1','teamacademy.net',current_date);
update products set product_url='https://www.example.test/b';
set role authenticated;
select pg_temp.login('00000000-0000-0000-0000-00000000000b','devi@test.local');
do $$ begin
  begin perform approve_candidate((select id from catalogue_candidates limit 1)); raise exception 'member approved'; exception when raise_exception then
    if sqlerrm = 'member approved' then raise; end if; end;
end $$;
select pg_temp.login('00000000-0000-0000-0000-00000000000a','dinesh@test.local');
select 'approve new', (approve_candidate((select id from catalogue_candidates where name='Researched course'), 'master_program')) is not null;
select 'approve dup links existing', approve_candidate((select id from catalogue_candidates where name='Dup of existing')) = (select id from products where product_code='C-1');
select 'products now', count(*), string_agg(tracker||':'||name, ', ' order by name) from products;
select 'existing name kept', name from products where product_code='C-1';
select 'new product stages', count(*) from product_stages s join products p on p.id=s.product_id where p.name='Researched course';
select 'activity rows', action, count(*) from activity_log group by action order by action;
reset role;
