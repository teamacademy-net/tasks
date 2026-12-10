-- =====================================================================
-- 10_notifications_v3.sql  (Team Academy Tasks, version 3)
--  • Task flow: To do ('Not started') → Working on it ('In progress') → Done
--  • No deadlines: ops work. Reminders depend on how long a task is open.
--  • In-app notifications (no e-mails):
--      - a one-time task still open after 3 days → the person
--      - after 7 days, and every week after       → the person and the admin
--        (daily ops checklists get no reminders; the reminder takes the place of a deadline)
--      - a new task assigned to you         → the person
--      - someone finishes a task            → the admin
--  • Admin can delete a person completely.
-- Requires 01–09. Safe to run more than once.
-- =====================================================================

-- ---------- tasks: started time, no deadlines, no "Blocked" ----------
alter table public.tasks add column if not exists started_at timestamptz;
update public.tasks set deadline = null where status <> 'Done' and deadline is not null;
update public.tasks set status = 'Not started' where status = 'Blocked';

create or replace function public.tasks_started_at() returns trigger
language plpgsql as $$
begin
  if new.status = 'In progress' and (tg_op = 'INSERT' or old.status is distinct from 'In progress') then
    new.started_at := coalesce(new.started_at, now());
  elsif new.status = 'Not started' then
    new.started_at := null;
  end if;
  return new;
end $$;
drop trigger if exists tasks_started_at on public.tasks;
create trigger tasks_started_at before insert or update on public.tasks
  for each row execute function public.tasks_started_at();

-- The 24 team responsibilities imported on 9 Dec are everyday ops work:
-- move them into each person's daily checklist and remove them from tasks.
insert into public.daily_items (person_id, title, sort)
select distinct on (t.owner_id, lower(t.title)) t.owner_id, t.title,
       coalesce((select max(sort) + 1 from public.daily_items d where d.person_id = t.owner_id), 0)
         + row_number() over (partition by t.owner_id order by t.created_at, t.title) - 1
  from public.tasks t
 where t.status <> 'Done' and t.notes = 'Weekly responsibility – update progress each week'
   and not exists (select 1 from public.daily_items d where d.person_id = t.owner_id and lower(d.title) = lower(t.title) and d.active)
 order by t.owner_id, lower(t.title), t.created_at;
delete from public.tasks where status <> 'Done' and notes = 'Weekly responsibility – update progress each week';

-- ---------- notifications ----------
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references public.people(id) on delete cascade,
  task_id    uuid references public.tasks(id) on delete cascade,
  kind       text not null,
  body       text not null,
  created_at timestamptz not null default now(),
  read_at    timestamptz,
  unique (person_id, task_id, kind)
);
create index if not exists notifications_person_idx on public.notifications (person_id, created_at desc);
alter table public.notifications enable row level security;

drop policy if exists nt_read on public.notifications;
create policy nt_read on public.notifications for select to authenticated, anon
  using (person_id = public.current_person_id());
drop policy if exists nt_update on public.notifications;
create policy nt_update on public.notifications for update to authenticated, anon
  using (person_id = public.current_person_id()) with check (person_id = public.current_person_id());
drop policy if exists nt_delete on public.notifications;
create policy nt_delete on public.notifications for delete to authenticated, anon
  using (person_id = public.current_person_id());

revoke all on public.notifications from anon, authenticated;
grant select, delete on public.notifications to anon, authenticated;
grant update (read_at) on public.notifications to anon, authenticated;
grant all on public.notifications to service_role;

-- Add one notification (once per person + task + kind).
create or replace function public.notify(p_person uuid, p_task uuid, p_kind text, p_body text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (person_id, task_id, kind, body)
  select p_person, p_task, p_kind, p_body
   where p_person is not null and exists (select 1 from public.people where id = p_person and active)
  on conflict (person_id, task_id, kind) do nothing;
$$;
revoke execute on function public.notify(uuid, uuid, text, text) from public, anon, authenticated;

create or replace function public.admin_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from public.people where role = 'admin' and active
$$;

-- New task assigned by someone else → tell the person.
-- Task finished by a non-admin → tell the admin.
create or replace function public.tasks_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_who text;
begin
  if tg_op = 'INSERT' then
    if new.created_by is distinct from new.owner_id and new.status <> 'Done' then
      perform public.notify(new.owner_id, new.id, 'assigned',
        'New task from ' || coalesce((select name from public.people where id = new.created_by), 'the admin') || ': ' || new.title);
    end if;
  elsif new.status = 'Done' and old.status is distinct from 'Done' then
    select name into v_who from public.people where id = new.owner_id;
    perform public.notify(a, new.id, 'done', coalesce(v_who, 'Someone') || ' finished: ' || new.title)
       from public.admin_ids() a where a <> new.owner_id;
  elsif new.owner_id is distinct from old.owner_id and new.status <> 'Done' then
    perform public.notify(new.owner_id, new.id, 'assigned',
      'New task from ' || coalesce((select name from public.people where id = public.current_person_id()), 'the admin') || ': ' || new.title);
  end if;
  return null;
end $$;
drop trigger if exists tasks_notify on public.tasks;
create trigger tasks_notify after insert or update on public.tasks
  for each row execute function public.tasks_notify();

-- Reminders for open one-time tasks. Called when anyone opens the app, and once a day
-- by GitHub Actions. Creates each reminder only once. Returns my unread count.
create or replace function public.refresh_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare t record; v_days int; k int;
begin
  for t in select x.id, x.title, x.owner_id, x.created_at, p.name as owner_name
             from public.tasks x join public.people p on p.id = x.owner_id
            where x.status <> 'Done' and p.active
  loop
    v_days := floor(extract(epoch from now() - t.created_at) / 86400);
    if v_days >= 3 then
      perform public.notify(t.owner_id, t.id, 'open3', 'Reminder: "' || t.title || '" has been open for 3 days.');
    end if;
    k := 1;
    while k * 7 <= v_days loop
      perform public.notify(t.owner_id, t.id, 'week' || k,
        'Still open after ' || (k * 7) || ' days: "' || t.title || '". The admin has been told.');
      perform public.notify(a, t.id, 'week' || k,
        t.owner_name || '''s task is still open after ' || (k * 7) || ' days: "' || t.title || '"')
         from public.admin_ids() a where a <> t.owner_id;
      k := k + 1;
    end loop;
  end loop;
  return (select count(*) from public.notifications where person_id = public.current_person_id() and read_at is null);
end $$;
grant execute on function public.refresh_notifications() to anon, authenticated, service_role;

-- ---------- admin: delete a person completely ----------
create or replace function public.delete_person(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid;
begin
  if not public.is_admin() then raise exception 'Only the admin can delete people'; end if;
  if p_id = public.current_person_id() then raise exception 'You cannot delete yourself'; end if;
  select user_id into v_uid from public.people where id = p_id;
  if not found then raise exception 'Person not found'; end if;

  delete from public.tasks where owner_id = p_id;
  update public.tasks set created_by = null where created_by = p_id;
  update public.tasks set updated_by = null where updated_by = p_id;
  update public.initiatives set owner_id = null where owner_id = p_id;
  update public.initiatives set created_by = null where created_by = p_id;
  update public.products set owner_id = null where owner_id = p_id;
  update public.products set created_by = null where created_by = p_id;
  update public.products set updated_by = null where updated_by = p_id;
  update public.product_stages set assignee_id = null where assignee_id = p_id;
  update public.catalogue_candidates set reviewed_by = null where reviewed_by = p_id;
  update public.comments set author_id = null where author_id = p_id;
  update public.activity_log set actor_id = null where actor_id = p_id;
  update public.daily_items set created_by = null where created_by = p_id;
  delete from public.people where id = p_id;           -- daily list, ticks, leave, notifications go with it
  if v_uid is not null then
    delete from public.access_requests where user_id = v_uid;
    delete from auth.users where id = v_uid;            -- their login too
  end if;
end $$;
grant execute on function public.delete_person(uuid) to anon, authenticated;
