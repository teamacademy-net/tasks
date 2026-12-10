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
