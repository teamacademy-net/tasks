-- =====================================================================
-- 08_open_signup.sql
-- No admin approval: whoever creates an account gets in straight away
-- as a Team member (sees only their own work). Run after 05.
--   1. If their e-mail is already on a team member, they become that person.
--   2. Else if the name they typed matches exactly one team member without
--      a login (full name, or first name), they become that person.
--   3. Else a new team member is created with that name.
-- To bring back approvals later, run 05_signup_approvals.sql again.
-- Safe to run more than once.
-- =====================================================================

create or replace function public.request_access(p_name text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_name  text := nullif(trim(coalesce(p_name, auth.jwt() -> 'user_metadata' ->> 'full_name', '')), '');
  v_id    uuid;
  v_n     int;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from public.people where user_id = auth.uid()) then return 'approved'; end if;

  -- 1. e-mail already on the team list
  if v_email <> '' then
    select id into v_id from public.people
     where user_id is null and lower(email) = v_email limit 1;
  end if;

  -- 2. unique name match among team members without a login
  if v_id is null and v_name is not null then
    select count(*), min(id::text)::uuid into v_n, v_id from public.people
     where user_id is null and active and lower(name) = lower(v_name);
    if v_n <> 1 then
      select count(*), min(id::text)::uuid into v_n, v_id from public.people
       where user_id is null and active
         and lower(split_part(name, ' ', 1)) = lower(split_part(v_name, ' ', 1));
      if v_n <> 1 then v_id := null; end if;
    end if;
  end if;

  if v_id is not null then
    update public.people set user_id = auth.uid(), email = coalesce(nullif(v_email, ''), email)
     where id = v_id;
  else
    v_name := coalesce(v_name, split_part(v_email, '@', 1));
    if exists (select 1 from public.people where lower(name) = lower(v_name)) then
      v_name := v_name || ' (' || split_part(v_email, '@', 1) || ')';   -- names must be unique
    end if;
    if exists (select 1 from public.people where lower(email) = v_email) then
      v_email := '';                                                    -- e-mail already used by someone else
    end if;
    insert into public.people (name, email, role, user_id)
    values (v_name, nullif(v_email, ''), 'member', auth.uid());
  end if;

  delete from public.access_requests where user_id = auth.uid();
  return 'approved';
end $$;

grant execute on function public.request_access(text) to authenticated;

