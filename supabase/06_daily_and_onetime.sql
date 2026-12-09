-- =====================================================================
-- 06_daily_and_onetime.sql  (version 2 of the task system, 10 Dec 2026)
--   * Daily tasks: each person's own checklist that appears fresh on their
--     working days. Ticks are stored per day, so history is kept and
--     missed days never pile up.
--   * One-time tasks: the existing "tasks" table, now simply Pending or Done,
--     deadline optional, with an optional note + proof when finished.
--   * Leave days, per-person working days and time zone.
-- Safe to run more than once. Existing tasks are kept.
-- =====================================================================

-- ---------- people: working days + time zone ----------
alter table public.people add column if not exists working_days int[] not null default '{1,2,3,4,5,6}'; -- 1=Mon … 7=Sun
alter table public.people add column if not exists time_zone text not null default 'Asia/Kolkata';

-- "Today" for a person, in their own time zone.
create or replace function public.person_today(p_person uuid) returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone coalesce((select time_zone from public.people where id = p_person), 'Asia/Kolkata'))::date
$$;

-- ---------- daily task lists (set by the admin) ----------
create table if not exists public.daily_items (
  id          uuid primary key default gen_random_uuid(),
  person_id   uuid not null references public.people(id) on delete cascade,
  title       text not null check (length(title) between 1 and 200),
  sort        int  not null default 0,
  active      boolean not null default true,      -- removing an item keeps its history
  created_by  uuid references public.people(id) default public.current_person_id(),
  created_at  timestamptz not null default now()
);
create index if not exists daily_items_person_idx on public.daily_items(person_id) where active;

-- one row per item per day that was ticked
create table if not exists public.daily_checks (
  id          uuid primary key default gen_random_uuid(),
  item_id     uuid not null references public.daily_items(id) on delete cascade,
  person_id   uuid not null references public.people(id) on delete cascade,
  day         date not null,
  note        text,
  proof       jsonb not null default '[]'::jsonb,   -- [{ "label": "...", "url": "https://..." } | { "label": "...", "path": "storage path" }]
  done_at     timestamptz not null default now(),
  unique (item_id, day)
);
create index if not exists daily_checks_day_idx on public.daily_checks(day, person_id);

create table if not exists public.leave_days (
  person_id   uuid not null references public.people(id) on delete cascade,
  day         date not null,
  created_at  timestamptz not null default now(),
  primary key (person_id, day)
);

-- A tick must be for the person's own item, and only for today or yesterday
-- (so a late evening tick still counts, but history can't be rewritten).
create or replace function public.daily_checks_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select person_id into new.person_id from public.daily_items where id = new.item_id;
  if new.person_id is null then raise exception 'Unknown daily task'; end if;
  if not public.is_admin() then
    if new.person_id is distinct from public.current_person_id() then raise exception 'You can only tick your own daily tasks'; end if;
    if new.day > public.person_today(new.person_id) or new.day < public.person_today(new.person_id) - 1 then
      raise exception 'Daily tasks can only be ticked for today';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists daily_checks_before_write on public.daily_checks;
create trigger daily_checks_before_write before insert or update on public.daily_checks
  for each row execute function public.daily_checks_before_write();

alter table public.daily_items  enable row level security;
alter table public.daily_checks enable row level security;
alter table public.leave_days   enable row level security;

drop policy if exists di_read  on public.daily_items;
drop policy if exists di_admin on public.daily_items;
create policy di_read  on public.daily_items for select to authenticated
  using (public.can_read_all() or person_id = public.current_person_id());
create policy di_admin on public.daily_items for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists dc_read  on public.daily_checks;
drop policy if exists dc_write on public.daily_checks;
drop policy if exists dc_update on public.daily_checks;
drop policy if exists dc_delete on public.daily_checks;
create policy dc_read  on public.daily_checks for select to authenticated
  using (public.can_read_all() or person_id = public.current_person_id());
create policy dc_write on public.daily_checks for insert to authenticated
  with check (public.can_write() and person_id = public.current_person_id());
create policy dc_update on public.daily_checks for update to authenticated
  using (person_id = public.current_person_id()) with check (person_id = public.current_person_id());
create policy dc_delete on public.daily_checks for delete to authenticated
  using (person_id = public.current_person_id() and day >= public.person_today(person_id) - 1);

drop policy if exists ld_read  on public.leave_days;
drop policy if exists ld_write on public.leave_days;
drop policy if exists ld_delete on public.leave_days;
create policy ld_read  on public.leave_days for select to authenticated
  using (public.can_read_all() or person_id = public.current_person_id());
create policy ld_write on public.leave_days for insert to authenticated
  with check (public.is_admin() or (public.can_write() and person_id = public.current_person_id()));
create policy ld_delete on public.leave_days for delete to authenticated
  using (public.is_admin() or person_id = public.current_person_id());

-- ---------- one-time tasks ----------
alter table public.tasks alter column deadline drop not null;
alter table public.tasks add column if not exists done_note text;
alter table public.tasks add column if not exists proof jsonb not null default '[]'::jsonb;
alter table public.tasks add column if not exists remind_weekly boolean not null default false;
-- only two states now: Pending ('Not started') and Done
update public.tasks set status = 'Not started' where status in ('In progress', 'Blocked');
-- the old weekly/monthly repeat is replaced by daily tasks; existing repeats stop spawning copies
update public.tasks set recurrence = 'none' where recurrence <> 'none' and status <> 'Done';

alter table public.tasks alter column domain_id set default 'TA';
-- Team members may add one-time tasks for themselves only; the admin assigns to anyone.
drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_admin() or (public.can_write() and created_by = public.current_person_id() and owner_id = public.current_person_id()));

grant select, insert, update, delete on public.daily_items, public.daily_checks, public.leave_days to authenticated;
grant execute on function public.person_today(uuid) to authenticated;

-- The e-mail job (GitHub Actions) reads with the secret "service_role" key.
-- Newer Supabase projects don't grant it table access automatically, so grant it here.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
