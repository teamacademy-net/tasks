-- =====================================================================
-- 17_name_email_login.sql
-- Team members sign in ONCE with just their name and e-mail (no password).
-- The browser stays signed in. Each phone/laptop gets its own login, all
-- linked to the same person by e-mail. The admin keeps the private link.
--
-- ALSO NEEDED (one switch): Supabase → Authentication → Sign In / Providers
--   → turn ON "Allow anonymous sign-ins" → Save.
--
-- Note: anyone who knows a team member's e-mail can open that member's
-- page. Fine while the app is confidential in development; switch back to
-- passwords before sharing it widely. Admin e-mails can NOT be used here.
-- Requires 01–10. Safe to run more than once.
-- =====================================================================

create table if not exists public.person_logins (
  user_id    uuid primary key,
  person_id  uuid not null references public.people(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.person_logins enable row level security;   -- only used through the functions below
revoke all on public.person_logins from anon, authenticated;

create or replace function public.current_person_id() returns uuid
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select id from public.people where user_id = auth.uid() and active),
    (select p.id from public.person_logins l join public.people p on p.id = l.person_id
      where l.user_id = auth.uid() and p.active and p.role = 'member'),
    case when auth.uid() is null and public.admin_key_ok() then public.link_admin_id() end)
$$;

create or replace function public.app_role() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select role from public.people where user_id = auth.uid() and active),
    (select 'member' from public.person_logins l join public.people p on p.id = l.person_id
      where l.user_id = auth.uid() and p.active and p.role = 'member'),
    case when auth.uid() is null and public.admin_key_ok() and public.link_admin_id() is not null then 'admin' end)
$$;
grant execute on function public.current_person_id() to anon, authenticated;
grant execute on function public.app_role() to anon, authenticated;

-- People can always read their own row.
drop policy if exists people_self_login on public.people;
create policy people_self_login on public.people for select to authenticated
  using (id = public.current_person_id());

-- Name + e-mail → this login becomes that team member.
--  1. e-mail already on the team list → that person (admins refused)
--  2. else a unique name match among members without an e-mail → that person
--  3. else a new team member
create or replace function public.join_team(p_name text, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name  text := nullif(trim(coalesce(p_name, '')), '');
  v_id    uuid;
  v_role  text;
  v_n     int;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid e-mail'; end if;
  if v_name is null then raise exception 'Please enter your name'; end if;

  select id, role into v_id, v_role from public.people where lower(email) = v_email limit 1;
  if v_id is not null then
    if v_role <> 'member' then raise exception 'This e-mail belongs to an admin. Please use the admin link.'; end if;
    if not (select active from public.people where id = v_id) then raise exception 'This account has been deactivated. Please contact Dinesh.'; end if;
  else
    select count(*), min(id::text)::uuid into v_n, v_id from public.people
     where active and role = 'member' and email is null and lower(name) = lower(v_name);
    if v_n <> 1 then
      select count(*), min(id::text)::uuid into v_n, v_id from public.people
       where active and role = 'member' and email is null
         and lower(split_part(name, ' ', 1)) = lower(split_part(v_name, ' ', 1));
      if v_n <> 1 then v_id := null; end if;
    end if;
    if v_id is not null then
      update public.people set email = v_email where id = v_id;
    else
      if exists (select 1 from public.people where lower(name) = lower(v_name)) then
        v_name := v_name || ' (' || split_part(v_email, '@', 1) || ')';
      end if;
      insert into public.people (name, email, role) values (v_name, v_email, 'member') returning id into v_id;
    end if;
  end if;

  insert into public.person_logins (user_id, person_id) values (auth.uid(), v_id)
  on conflict (user_id) do update set person_id = excluded.person_id;
  return v_id;
end $$;
revoke all on function public.join_team(text, text) from public, anon;
grant execute on function public.join_team(text, text) to authenticated;
