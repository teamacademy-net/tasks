-- =====================================================================
-- 21_name_matching.sql
-- Sign-in finds the team member by NAME, forgivingly:
--   "Afrin", "afrin mumal", "Afrin info", "info afrin", "a afrin", "Afryn"
--   all open Afrin's page. The same applies to everyone.
-- * The e-mail is no longer used to decide who someone is, so one company
--   e-mail (e.g. info@...) can be used by many people.
-- * Any number of people and devices can sign in; each device remembers
--   who signed in on it.
-- * If the name matches nobody, a new team member is created (you can
--   delete duplicates under Team).
-- * Admin names are never matched here; the admin uses the admin link.
-- Requires 17. Safe to run more than once.
-- =====================================================================

-- small edit distance for short names (typos like Afryn → Afrin)
create or replace function public.name_distance(a text, b text) returns int
language plpgsql immutable as $$
declare
  la int := length(a); lb int := length(b);
  prev int[]; cur int[]; i int; j int; cost int;
begin
  if la = 0 then return lb; end if;
  if lb = 0 then return la; end if;
  prev := array(select generate_series(0, lb));
  for i in 1..la loop
    cur := array[i];
    for j in 1..lb loop
      cost := case when substr(a, i, 1) = substr(b, j, 1) then 0 else 1 end;
      cur := cur || least(cur[j] + 1, prev[j + 1] + 1, prev[j] + cost);
    end loop;
    prev := cur;
  end loop;
  return prev[lb + 1];
end $$;

-- words of a name, lower case, without initials and filler words
create or replace function public.name_words(p text) returns text[]
language sql immutable as $$
  select coalesce(array_agg(w), '{}') from (
    select w from regexp_split_to_table(lower(regexp_replace(coalesce(p, ''), '\(.*?\)', ' ', 'g')), '[^a-z]+') w
     where length(w) >= 2
       and w not in ('info', 'mr', 'ms', 'mrs', 'miss', 'sir', 'madam', 'dr', 'team', 'academy', 'solutions', 'rrf', 'the')
  ) x
$$;

-- best matching team member for a typed name (null if none)
create or replace function public.match_member(p_name text) returns uuid
language sql stable security definer set search_path = public as $$
  with typed as (select unnest(public.name_words(p_name)) as t),
  cand as (
    select p.id, p.created_at,
           (select count(*) from public.daily_items d where d.person_id = p.id and d.active) as items,
           public.name_words(p.name) as words
      from public.people p
     where p.active and p.role = 'member'
  ),
  scored as (
    select c.id, c.created_at, c.items,
           max(case
                 when t.t = c.words[1] then 3                                        -- first name
                 when t.t = any(c.words) and length(t.t) >= 3 then 2                 -- surname / other part
                 when length(c.words[1]) >= 4 and length(t.t) >= 3
                      and public.name_distance(t.t, c.words[1]) <= case when length(c.words[1]) >= 7 then 2 else 1 end then 1   -- small typo
                 else 0 end) as score
      from cand c cross join typed t
     where array_length(c.words, 1) > 0
     group by c.id, c.created_at, c.items
  )
  select id from scored where score > 0
   order by score desc, items desc, created_at
   limit 1
$$;

create or replace function public.join_team(p_name text, p_email text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_name  text := nullif(trim(coalesce(p_name, '')), '');
  v_id    uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if v_name is null then raise exception 'Please enter your name'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid e-mail'; end if;

  v_id := public.match_member(v_name);
  if v_id is null then
    v_name := initcap(v_name);
    if exists (select 1 from public.people where lower(name) = lower(v_name)) then
      v_name := v_name || ' (' || to_char(now(), 'DDMonHH24MI') || ')';
    end if;
    insert into public.people (name, email, role)
    values (v_name, case when exists (select 1 from public.people where lower(email) = v_email) then null else v_email end, 'member')
    returning id into v_id;
  else
    update public.people set email = v_email
     where id = v_id and email is null
       and not exists (select 1 from public.people where lower(email) = v_email);
  end if;

  insert into public.person_logins (user_id, person_id) values (auth.uid(), v_id)
  on conflict (user_id) do update set person_id = excluded.person_id;
  return v_id;
end $$;
revoke all on function public.join_team(text, text) from public, anon;
grant execute on function public.join_team(text, text) to authenticated;
revoke all on function public.match_member(text) from public, anon, authenticated;
