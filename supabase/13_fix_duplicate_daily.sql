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
