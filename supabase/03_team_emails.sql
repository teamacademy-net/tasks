-- =====================================================================
-- Command Centre — team email addresses
-- 1. Replace each  name@example.com  with the person's real email.
-- 2. Leave a line as it is (or delete it) if that person has no email yet.
-- 3. Run. People log in with exactly this email address; reminders go here.
-- You can also edit emails and roles later in the app: More → Team.
-- =====================================================================

update public.people set email = nullif(v.email, '') from (values
  ('Dinesh',    'dinesh@example.com'),     -- Admin: MUST be your real email before you first log in
  ('Devi',      'devi@example.com'),
  ('Seema',     'seema@example.com'),
  ('Deeya',     'deeya@example.com'),
  ('Shwathi',   'shwathi@example.com'),
  ('Nithya',    'nithya@example.com'),
  ('Afsana',    'afsana@example.com'),
  ('Subhanshi', 'subhanshi@example.com'),
  ('Kanmani',   'kanmani@example.com'),
  ('Narean',    'narean@example.com'),
  ('Mufeesh',   'mufeesh@example.com'),
  ('Mullai',    'mullai@example.com'),
  ('John Val',  'johnval@example.com')
) as v(name, email)
where people.name = v.name and v.email not like '%@example.com';

-- Check the result:
select name, email, role, is_external from public.people order by role, name;
