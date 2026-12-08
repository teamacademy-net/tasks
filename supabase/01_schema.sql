-- =====================================================================
-- Command Centre — Supabase schema (tables, triggers, row-level security)
-- Run this ONCE in Supabase → SQL Editor → New query → paste → Run.
-- Safe to re-run on an empty project. Then run 02_reference_data.sql
-- and 03_team_emails.sql.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Reference tables
-- ---------------------------------------------------------------------
create table if not exists public.domains (
  id     text primary key,                 -- 'TA', 'TS', 'RRF'
  name   text not null unique,
  color  text not null,                    -- hex colour used everywhere in the UI
  sort   int  not null default 0
);

create table if not exists public.categories (
  id         serial primary key,
  domain_id  text not null references public.domains(id) on delete cascade,
  name       text not null,
  sort       int  not null default 0,
  unique (domain_id, name),
  unique (id, domain_id)                   -- lets tasks enforce "category belongs to domain"
);

-- Team Academy product deployment pipeline (stage -> % complete)
create table if not exists public.pipeline_stages (
  name  text primary key,
  pct   int  not null check (pct between 0 and 100),
  sort  int  not null
);

-- ---------------------------------------------------------------------
-- 2. People (owners). A person may or may not have a login.
--    External owners (e.g. Mullai, John Val) can be owners without logging in.
-- ---------------------------------------------------------------------
create table if not exists public.people (
  id           uuid primary key default gen_random_uuid(),
  name         text not null unique,
  email        text,
  role         text not null default 'member' check (role in ('admin','member','viewer')),
  is_external  boolean not null default false,
  user_id      uuid unique references auth.users(id) on delete set null,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
create unique index if not exists people_email_lower_idx on public.people (lower(email)) where email is not null;

-- ---------------------------------------------------------------------
-- 3. Helper functions used by row-level security
-- ---------------------------------------------------------------------
create or replace function public.current_person_id() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.people where user_id = auth.uid() and active
$$;

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.people where user_id = auth.uid() and active
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() = 'admin', false)
$$;

create or replace function public.can_read_all() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin','viewer'), false)
$$;

create or replace function public.can_write() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.app_role() in ('admin','member'), false)
$$;

-- Link a login to its person row by email. Called automatically when a user
-- is created, and by the app after every sign-in (covers people added later).
create or replace function public.claim_person() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_id uuid;
begin
  if auth.uid() is null or v_email = '' then return null; end if;
  update public.people set user_id = auth.uid()
   where lower(email) = v_email and (user_id is null or user_id = auth.uid())
   returning id into v_id;
  return v_id;
end $$;

create or replace function public.handle_new_auth_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.people set user_id = new.id
   where lower(email) = lower(new.email) and user_id is null;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- ---------------------------------------------------------------------
-- 4. Initiatives, tasks, templates
-- ---------------------------------------------------------------------
create table if not exists public.initiatives (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  domain_id    text not null references public.domains(id),
  category_id  int references public.categories(id),
  owner_id     uuid references public.people(id),
  description  text,
  start_date   date,
  target_date  date,
  status       text not null default 'Not started'
               check (status in ('Not started','In progress','Blocked','Done')),
  created_by   uuid references public.people(id) default public.current_person_id(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.tasks (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  domain_id         text not null references public.domains(id),
  category_id       int,
  initiative_id     uuid references public.initiatives(id) on delete set null,
  owner_id          uuid not null references public.people(id),
  priority          text not null default 'P2' check (priority in ('P1','P2','P3')),
  status            text not null default 'Not started'
                    check (status in ('Not started','In progress','Blocked','Done')),
  start_date        date,
  deadline          date not null,
  pct_complete      int  not null default 0 check (pct_complete between 0 and 100),
  notes             text,
  links             jsonb not null default '[]'::jsonb,     -- [{ "label": "...", "url": "https://..." }]
  recurrence        text not null default 'none' check (recurrence in ('none','weekly','monthly')),
  recurrence_parent uuid,
  spawned_next      boolean not null default false,
  completed_at      timestamptz,
  created_by        uuid references public.people(id) default public.current_person_id(),
  created_at        timestamptz not null default now(),
  updated_by        uuid references public.people(id),
  updated_at        timestamptz not null default now(),
  foreign key (category_id, domain_id) references public.categories(id, domain_id)
);
create index if not exists tasks_owner_idx    on public.tasks(owner_id);
create index if not exists tasks_deadline_idx on public.tasks(deadline) where status <> 'Done';

create table if not exists public.task_templates (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  title          text not null,
  domain_id      text references public.domains(id),
  category_id    int references public.categories(id),
  priority       text not null default 'P2' check (priority in ('P1','P2','P3')),
  duration_days  int  not null default 7,
  recurrence     text not null default 'none' check (recurrence in ('none','weekly','monthly')),
  notes          text,
  created_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5. Team Academy products (Courses, Master Programs, Certifications,
--    Exam Simulators). Shared columns are typed; tracker-specific and
--    template-specific columns live in "extra" (jsonb) so the real Excel
--    template can be mapped in later without a schema change.
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id                  uuid primary key default gen_random_uuid(),
  tracker             text not null check (tracker in ('course','master_program','certification','exam_simulator')),
  product_code        text unique,
  name                text not null,
  category            text,
  owner_id            uuid references public.people(id),
  trainer_sme         text,
  delivery_mode       text,
  duration            text,
  stage               text not null default 'Idea' references public.pipeline_stages(name) on update cascade,
  status              text not null default 'Not started'
                      check (status in ('Not started','In progress','Blocked','Done')),
  start_date          date,
  target_launch_date  date,
  actual_launch_date  date,
  pct_complete        int not null default 0,
  price_qar           numeric(12,2),
  shopify_listed      boolean not null default false,
  shopify_link        text,
  lms_uploaded        boolean not null default false,
  lms_link            text,
  mkt_brochure        boolean not null default false,
  mkt_ad              boolean not null default false,
  mkt_landing_page    boolean not null default false,
  next_action         text,
  next_action_due     date,
  notes_risks         text,
  stage_due           jsonb not null default '{}'::jsonb,   -- { "Review & QA": "2027-02-01", ... }
  extra               jsonb not null default '{}'::jsonb,
  stage_entered_at    timestamptz not null default now(),
  created_by          uuid references public.people(id) default public.current_person_id(),
  created_at          timestamptz not null default now(),
  updated_by          uuid references public.people(id),
  updated_at          timestamptz not null default now()
);
create index if not exists products_tracker_idx on public.products(tracker);

create table if not exists public.product_stage_history (
  id          bigserial primary key,
  product_id  uuid not null references public.products(id) on delete cascade,
  stage       text not null,
  entered_at  timestamptz not null default now(),
  changed_by  uuid references public.people(id)
);

-- ---------------------------------------------------------------------
-- 6. Comments, activity log, notification log
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id           uuid primary key default gen_random_uuid(),
  entity_type  text not null check (entity_type in ('task','product','initiative')),
  entity_id    uuid not null,
  author_id    uuid references public.people(id) default public.current_person_id(),
  body         text not null check (length(body) between 1 and 4000),
  created_at   timestamptz not null default now()
);
create index if not exists comments_entity_idx on public.comments(entity_type, entity_id);

create table if not exists public.activity_log (
  id           bigserial primary key,
  entity_type  text not null,
  entity_id    uuid not null,
  entity_title text,
  action       text not null,            -- created | updated | deleted | commented
  changes      jsonb,
  actor_id     uuid references public.people(id),
  created_at   timestamptz not null default now()
);
create index if not exists activity_entity_idx on public.activity_log(entity_type, entity_id);
create index if not exists activity_time_idx   on public.activity_log(created_at desc);

-- Written only by the daily GitHub Action (service key). Prevents duplicate emails.
create table if not exists public.notification_log (
  id           bigserial primary key,
  entity_type  text not null,
  entity_id    uuid not null,
  kind         text not null,            -- due_in_3 | due_today | overdue | stuck_14
  ref_date     date not null,            -- the deadline (or stage date) the alert was about
  sent_at      timestamptz not null default now(),
  unique (entity_type, entity_id, kind, ref_date)
);

-- ---------------------------------------------------------------------
-- 7. Triggers
-- ---------------------------------------------------------------------

-- 7a. Tasks: housekeeping + recurring tasks
create or replace function public.tasks_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_step interval;
begin
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    new.updated_by := public.current_person_id();
  else
    new.created_by := coalesce(new.created_by, public.current_person_id());
  end if;

  if new.status = 'Done' then
    new.pct_complete := 100;
    new.completed_at := coalesce(new.completed_at, now());
  else
    new.completed_at := null;
  end if;

  -- Recurring: when a weekly/monthly task is completed, create the next one (once).
  if new.status = 'Done' and new.recurrence <> 'none' and not new.spawned_next
     and (tg_op = 'INSERT' or old.status is distinct from 'Done') then
    v_step := case new.recurrence when 'weekly' then interval '7 days' else interval '1 month' end;
    insert into public.tasks (title, domain_id, category_id, initiative_id, owner_id, priority,
                              start_date, deadline, notes, links, recurrence, recurrence_parent, created_by)
    values (new.title, new.domain_id, new.category_id, new.initiative_id, new.owner_id, new.priority,
            (new.start_date + v_step)::date, (new.deadline + v_step)::date, new.notes, new.links,
            new.recurrence, coalesce(new.recurrence_parent, new.id), new.created_by);
    new.spawned_next := true;
  end if;
  return new;
end $$;

drop trigger if exists tasks_before_write on public.tasks;
create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

-- 7b. Products: % complete from stage, stage timer, launch date
create or replace function public.products_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  select pct into new.pct_complete from public.pipeline_stages where name = new.stage;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    new.updated_by := public.current_person_id();
    if new.stage is distinct from old.stage then
      new.stage_entered_at := now();
    end if;
  else
    new.created_by := coalesce(new.created_by, public.current_person_id());
    new.stage_entered_at := coalesce(new.stage_entered_at, now());
  end if;
  if new.stage = 'Launched' then
    new.actual_launch_date := coalesce(new.actual_launch_date, current_date);
    new.status := 'Done';
  elsif new.status = 'Done' then
    new.status := 'In progress';
  elsif new.status = 'Not started' and new.stage <> 'Idea' then
    new.status := 'In progress';
  end if;
  return new;
end $$;

drop trigger if exists products_before_write on public.products;
create trigger products_before_write before insert or update on public.products
  for each row execute function public.products_before_write();

create or replace function public.products_after_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    insert into public.product_stage_history (product_id, stage, entered_at, changed_by)
    values (new.id, new.stage, new.stage_entered_at, public.current_person_id());
  end if;
  return null;
end $$;

drop trigger if exists products_after_write on public.products;
create trigger products_after_write after insert or update on public.products
  for each row execute function public.products_after_write();

-- 7c. Activity log for tasks, products, initiatives
create or replace function public.log_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_changes jsonb := '{}'::jsonb;
  v_new jsonb; v_old jsonb; k text;
  v_skip text[] := array['updated_at','updated_by','stage_entered_at','pct_complete','completed_at','spawned_next'];
  v_entity text := case tg_table_name when 'tasks' then 'task' when 'products' then 'product' else 'initiative' end;
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (entity_type, entity_id, entity_title, action, actor_id)
    values (v_entity, new.id, coalesce(to_jsonb(new)->>'title', to_jsonb(new)->>'name'), 'created', public.current_person_id());
    return null;
  elsif tg_op = 'DELETE' then
    insert into public.activity_log (entity_type, entity_id, entity_title, action, actor_id)
    values (v_entity, old.id, coalesce(to_jsonb(old)->>'title', to_jsonb(old)->>'name'), 'deleted', public.current_person_id());
    return null;
  end if;
  v_new := to_jsonb(new); v_old := to_jsonb(old);
  for k in select jsonb_object_keys(v_new) loop
    if not (k = any(v_skip)) and v_new->k is distinct from v_old->k then
      v_changes := v_changes || jsonb_build_object(k, jsonb_build_array(v_old->k, v_new->k));
    end if;
  end loop;
  if v_changes <> '{}'::jsonb then
    insert into public.activity_log (entity_type, entity_id, entity_title, action, changes, actor_id)
    values (v_entity, new.id, coalesce(v_new->>'title', v_new->>'name'), 'updated', v_changes, public.current_person_id());
  end if;
  return null;
end $$;

drop trigger if exists tasks_activity on public.tasks;
create trigger tasks_activity after insert or update or delete on public.tasks
  for each row execute function public.log_activity();
drop trigger if exists products_activity on public.products;
create trigger products_activity after insert or update or delete on public.products
  for each row execute function public.log_activity();
drop trigger if exists initiatives_activity on public.initiatives;
create trigger initiatives_activity after insert or update or delete on public.initiatives
  for each row execute function public.log_activity();

create or replace function public.initiatives_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists initiatives_touch on public.initiatives;
create trigger initiatives_touch before update on public.initiatives
  for each row execute function public.initiatives_touch();

-- ---------------------------------------------------------------------
-- 8. Visibility helpers (who can see which record)
-- ---------------------------------------------------------------------
create or replace function public.can_see_task(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tasks t where t.id = p_id
     and (public.can_read_all() or t.owner_id = public.current_person_id()
          or t.created_by = public.current_person_id()))
$$;

create or replace function public.can_see_product(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.products p where p.id = p_id
     and (public.can_read_all() or p.owner_id = public.current_person_id()
          or p.created_by = public.current_person_id()))
$$;

create or replace function public.can_see_entity(p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case p_type
    when 'task'       then public.can_see_task(p_id)
    when 'product'    then public.can_see_product(p_id)
    when 'initiative' then public.app_role() is not null
    else false end
$$;

-- Comment → activity entry
create or replace function public.comments_activity() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.activity_log (entity_type, entity_id, action, changes, actor_id)
  values (new.entity_type, new.entity_id, 'commented', jsonb_build_object('comment', left(new.body, 200)), new.author_id);
  return null;
end $$;
drop trigger if exists comments_activity on public.comments;
create trigger comments_activity after insert on public.comments
  for each row execute function public.comments_activity();

-- ---------------------------------------------------------------------
-- 9. Row-level security
--    Admin  : sees and edits everything
--    Member : sees/edits tasks & products they own or created
--    Viewer : read-only, sees everything
-- ---------------------------------------------------------------------
alter table public.domains               enable row level security;
alter table public.categories            enable row level security;
alter table public.pipeline_stages       enable row level security;
alter table public.people                enable row level security;
alter table public.initiatives           enable row level security;
alter table public.tasks                 enable row level security;
alter table public.task_templates        enable row level security;
alter table public.products              enable row level security;
alter table public.product_stage_history enable row level security;
alter table public.comments              enable row level security;
alter table public.activity_log          enable row level security;
alter table public.notification_log      enable row level security;

do $$
declare t text;
begin
  -- reference tables: every team member reads, only admin writes
  foreach t in array array['domains','categories','pipeline_stages','task_templates','people'] loop
    execute format('drop policy if exists %1$s_read on public.%1$s', t);
    execute format('create policy %1$s_read on public.%1$s for select to authenticated using (public.app_role() is not null)', t);
    execute format('drop policy if exists %1$s_admin on public.%1$s', t);
    execute format('create policy %1$s_admin on public.%1$s for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- people: a signed-in user can always read their own row (even before role checks)
drop policy if exists people_self on public.people;
create policy people_self on public.people for select to authenticated using (user_id = auth.uid());

-- initiatives
drop policy if exists initiatives_read   on public.initiatives;
drop policy if exists initiatives_insert on public.initiatives;
drop policy if exists initiatives_update on public.initiatives;
drop policy if exists initiatives_delete on public.initiatives;
create policy initiatives_read   on public.initiatives for select to authenticated using (public.app_role() is not null);
create policy initiatives_insert on public.initiatives for insert to authenticated with check (public.can_write());
create policy initiatives_update on public.initiatives for update to authenticated
  using (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())))
  with check (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())));
create policy initiatives_delete on public.initiatives for delete to authenticated using (public.is_admin());

-- tasks
drop policy if exists tasks_read   on public.tasks;
drop policy if exists tasks_insert on public.tasks;
drop policy if exists tasks_update on public.tasks;
drop policy if exists tasks_delete on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
  using (public.can_read_all() or owner_id = public.current_person_id() or created_by = public.current_person_id());
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.is_admin() or (public.can_write() and created_by = public.current_person_id()));
create policy tasks_update on public.tasks for update to authenticated
  using (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())))
  with check (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())));
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_admin() or (public.can_write() and created_by = public.current_person_id()));

-- products
drop policy if exists products_read   on public.products;
drop policy if exists products_insert on public.products;
drop policy if exists products_update on public.products;
drop policy if exists products_delete on public.products;
create policy products_read on public.products for select to authenticated
  using (public.can_read_all() or owner_id = public.current_person_id() or created_by = public.current_person_id());
create policy products_insert on public.products for insert to authenticated
  with check (public.is_admin() or (public.can_write() and created_by = public.current_person_id()));
create policy products_update on public.products for update to authenticated
  using (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())))
  with check (public.is_admin() or (public.can_write() and (owner_id = public.current_person_id() or created_by = public.current_person_id())));
create policy products_delete on public.products for delete to authenticated using (public.is_admin());

drop policy if exists psh_read on public.product_stage_history;
create policy psh_read on public.product_stage_history for select to authenticated using (public.can_see_product(product_id));

-- comments
drop policy if exists comments_read   on public.comments;
drop policy if exists comments_insert on public.comments;
drop policy if exists comments_delete on public.comments;
create policy comments_read on public.comments for select to authenticated
  using (public.can_see_entity(entity_type, entity_id));
create policy comments_insert on public.comments for insert to authenticated
  with check (public.can_write() and author_id = public.current_person_id() and public.can_see_entity(entity_type, entity_id));
create policy comments_delete on public.comments for delete to authenticated
  using (public.is_admin() or author_id = public.current_person_id());

-- activity log: read what you can see; written only by triggers
drop policy if exists activity_read on public.activity_log;
create policy activity_read on public.activity_log for select to authenticated
  using (public.is_admin() or public.can_see_entity(entity_type, entity_id));

-- notification log: admin can read; the GitHub Action uses the service key (bypasses RLS)
drop policy if exists notif_read on public.notification_log;
create policy notif_read on public.notification_log for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------------
-- 10. Grants (explicit, so the app works even if default grants change)
-- ---------------------------------------------------------------------
revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.claim_person() to authenticated;
