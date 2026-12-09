-- =====================================================================
-- 05_signup_approvals.sql
-- Team members create their own login; the admin approves them in the app
-- (More → Team → Waiting for approval). No need to collect e-mails first.
-- Safe to run more than once.
-- =====================================================================

create table if not exists public.access_requests (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  status      text not null default 'pending' check (status in ('pending','rejected')),
  created_at  timestamptz not null default now()
);
alter table public.access_requests enable row level security;

drop policy if exists ar_read on public.access_requests;
create policy ar_read on public.access_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
-- All writes go through the functions below.

-- Called by the app when a signed-in login is not linked to a team member yet.
create or replace function public.request_access(p_name text default null) returns text
language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from public.people where user_id = auth.uid()) then return 'approved'; end if;
  insert into public.access_requests (user_id, email, full_name)
  values (auth.uid(), lower(coalesce(auth.jwt() ->> 'email', '')),
          nullif(trim(coalesce(p_name, auth.jwt() -> 'user_metadata' ->> 'full_name', '')), ''))
  on conflict (user_id) do update
    set full_name = coalesce(nullif(trim(excluded.full_name), ''), access_requests.full_name)
  returning status into v_status;
  return v_status;
end $$;

-- Admin approves: link the login to an existing team member (p_person) or create a new one.
create or replace function public.approve_access(p_user uuid, p_person uuid default null,
                                                 p_role text default 'member', p_name text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.access_requests; v_id uuid;
begin
  if not public.is_admin() then raise exception 'Only the admin can approve people'; end if;
  select * into r from public.access_requests where user_id = p_user;
  if not found then raise exception 'Request not found'; end if;
  if p_role not in ('admin','member','viewer') then raise exception 'Unknown role %', p_role; end if;
  if p_person is not null then
    update public.people set user_id = p_user, email = r.email, role = p_role, active = true
     where id = p_person and user_id is null returning id into v_id;
    if v_id is null then raise exception 'That team member already has a login'; end if;
  else
    insert into public.people (name, email, role, user_id)
    values (coalesce(nullif(trim(p_name), ''), r.full_name, split_part(r.email, '@', 1)), r.email, p_role, p_user)
    returning id into v_id;
  end if;
  delete from public.access_requests where user_id = p_user;
  return v_id;
end $$;

create or replace function public.reject_access(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can reject people'; end if;
  update public.access_requests set status = 'rejected' where user_id = p_user;
end $$;

grant select on public.access_requests to authenticated;
grant execute on function public.request_access(text) to authenticated;
grant execute on function public.approve_access(uuid, uuid, text, text) to authenticated;
grant execute on function public.reject_access(uuid) to authenticated;
