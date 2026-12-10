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
