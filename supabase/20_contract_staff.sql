-- =====================================================================
-- 20_contract_staff.sql
-- * Contract staff: no daily ops and no reminders; they only get tasks
--   the admin assigns. Afsana and Mufeesh are marked as contract staff.
--   Change it per person under Team → (person) → "Contract staff".
-- * Shows on the Team page who has signed in with name + e-mail.
-- Requires 01–17. Safe to run more than once.
-- =====================================================================
alter table public.people add column if not exists contract boolean not null default false;
alter table public.people add column if not exists last_seen_at timestamptz;

update public.people set contract = true
 where role = 'member' and (lower(name) like 'afsana%' or lower(name) like 'mufee%');

-- remember when someone signed in with name + e-mail
create or replace function public.person_logins_seen() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.people set last_seen_at = now() where id = new.person_id;
  return new;
end $$;
drop trigger if exists person_logins_seen on public.person_logins;
create trigger person_logins_seen after insert or update on public.person_logins
  for each row execute function public.person_logins_seen();
update public.people p set last_seen_at = coalesce(p.last_seen_at, l.created_at)
  from public.person_logins l where l.person_id = p.id;

-- reminders: not for contract staff (their work has no time frame)
create or replace function public.refresh_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare t record; v_days int; k int;
begin
  for t in select x.id, x.title, x.owner_id, x.created_at, p.name as owner_name
             from public.tasks x join public.people p on p.id = x.owner_id
            where x.status <> 'Done' and p.active and not p.contract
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
