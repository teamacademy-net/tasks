-- =====================================================================
-- 16_catch_up.sql  ·  ONE file that brings the database up to date.
-- Run this once in Supabase → SQL Editor. Safe to run more than once.
-- It contains files 11, 13, 14 and 15 (needs 01–10 to have been run).
-- Fixes: Start finishing items at once, Undo not working, Finish sheet
-- (notes / proof / "still in progress") and "finished" notifications.
-- =====================================================================

-- ======== 11_daily_start_finish.sql ========
-- =====================================================================
-- 11_daily_start_finish.sql
-- Daily checklist items now work like tasks: ▶ Start, then ✓ Finish.
-- A row in daily_checks with done_at empty = started today; with done_at = finished.
-- Requires 06. Safe to run more than once.
-- =====================================================================
alter table public.daily_checks add column if not exists started_at timestamptz not null default now();
alter table public.daily_checks alter column done_at drop not null;
alter table public.daily_checks alter column done_at drop default;

-- ======== 13_fix_duplicate_daily.sql ========
-- =====================================================================
-- 13_fix_duplicate_daily.sql
-- Removes duplicate daily items (e.g. "PPTs" twice for the same person):
-- keeps one, switches the other off, and stops duplicates in future.
-- Safe to run more than once.
-- =====================================================================
with ranked as (
  select id, row_number() over (partition by person_id, lower(trim(title))
                                order by (select count(*) from public.daily_checks c where c.item_id = d.id and c.done_at is not null) desc,
                                         created_at, id) as rn
    from public.daily_items d where active
)
update public.daily_items d set active = false from ranked r where r.id = d.id and r.rn > 1;

create unique index if not exists daily_items_one_active_title
  on public.daily_items (person_id, lower(trim(title))) where active;

select p.name, count(*) as daily_items from public.daily_items d join public.people p on p.id = d.person_id
 where d.active group by p.name order by p.name;

-- ======== 14_work_updates.sql ========
-- =====================================================================
-- 14_work_updates.sql
-- Progress updates: when someone presses Finish they can either mark the
-- work done or post an update and keep it "in progress"
-- (e.g. "42 calls taken, 23 connected", "Search feature added").
-- The admin sees all updates in Overview → Updates.
-- Requires 06 and 11. Safe to run more than once.
-- =====================================================================
create table if not exists public.work_updates (
  id         uuid primary key default gen_random_uuid(),
  person_id  uuid not null references public.people(id) on delete cascade default public.current_person_id(),
  task_id    uuid references public.tasks(id) on delete cascade,
  item_id    uuid references public.daily_items(id) on delete cascade,
  title      text not null,                        -- what the update is about (copied, so history stays readable)
  body       text,
  proof      jsonb not null default '[]'::jsonb,
  finished   boolean not null default false,       -- true = posted while marking it done
  created_at timestamptz not null default now()
);
create index if not exists work_updates_time_idx on public.work_updates (created_at desc);
create index if not exists work_updates_person_idx on public.work_updates (person_id, created_at desc);
alter table public.work_updates enable row level security;

drop policy if exists wu_read on public.work_updates;
create policy wu_read on public.work_updates for select to authenticated, anon
  using (public.can_read_all() or person_id = public.current_person_id());
drop policy if exists wu_insert on public.work_updates;
create policy wu_insert on public.work_updates for insert to authenticated, anon
  with check (public.can_write() and person_id = public.current_person_id());
drop policy if exists wu_delete on public.work_updates;
create policy wu_delete on public.work_updates for delete to authenticated, anon
  using (person_id = public.current_person_id() or public.is_admin());

grant select, insert, delete on public.work_updates to anon, authenticated;
grant all on public.work_updates to service_role;

-- ======== 15_no_done_notifications.sql ========
-- 15: Finished work shows on the person's card in Overview, not as a notification.
-- Stops "X finished: ..." notifications for the admin and clears old ones.
-- Safe to run more than once.
create or replace function public.tasks_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.created_by is distinct from new.owner_id and new.status <> 'Done' then
      perform public.notify(new.owner_id, new.id, 'assigned',
        'New task from ' || coalesce((select name from public.people where id = new.created_by), 'the admin') || ': ' || new.title);
    end if;
  elsif new.owner_id is distinct from old.owner_id and new.status <> 'Done' then
    perform public.notify(new.owner_id, new.id, 'assigned',
      'New task from ' || coalesce((select name from public.people where id = public.current_person_id()), 'the admin') || ': ' || new.title);
  end if;
  return null;
end $$;

delete from public.notifications where kind = 'done';
