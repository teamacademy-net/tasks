-- =====================================================================
-- Command Centre — reference data (domains, categories, pipeline, team)
-- Run AFTER 01_schema.sql. Safe to re-run (it skips rows that exist).
-- No tasks are created here: load your pending tasks with the app's
-- Import screen using seed/tasks_template.csv.
-- =====================================================================

insert into public.domains (id, name, color, sort) values
  ('TA',  'Team Academy',   '#7C3AED', 1),   -- violet
  ('TS',  'Team Solutions', '#2563EB', 2),   -- blue
  ('RRF', 'RRF (Farm)',     '#16A34A', 3)    -- green
on conflict (id) do update set name = excluded.name, color = excluded.color, sort = excluded.sort;

insert into public.categories (domain_id, name, sort) values
  ('TA',  'Courses', 1),
  ('TA',  'Master Programs', 2),
  ('TA',  'Certifications', 3),
  ('TA',  'Exam Simulators', 4),
  ('TS',  'Data Warehousing', 1),
  ('TS',  'Power BI', 2),
  ('TS',  'Enterprise Data Solutions', 3),
  ('TS',  'Agentic AI', 4),
  ('TS',  'Data Science for Predictable Business Outcomes', 5),
  ('RRF', 'Infrastructure', 1),
  ('RRF', 'Water system', 2),
  ('RRF', 'Planting', 3),
  ('RRF', 'Agri-tourism / Team Academy @ RRF', 4),
  ('RRF', 'Revenue businesses', 5),
  ('RRF', 'Admin', 6)
on conflict (domain_id, name) do nothing;

insert into public.pipeline_stages (name, pct, sort) values
  ('Idea', 10, 1),
  ('Curriculum outline', 20, 2),
  ('Content development', 45, 3),
  ('Review & QA', 60, 4),
  ('LMS setup', 75, 5),
  ('Shopify & marketing', 90, 6),
  ('Launched', 100, 7)
on conflict (name) do update set pct = excluded.pct, sort = excluded.sort;

-- Team (owners). Emails are added in 03_team_emails.sql.
insert into public.people (name, role, is_external) values
  ('Dinesh',    'admin',  false),
  ('Devi',      'member', false),
  ('Seema',     'member', false),
  ('Deeya',     'member', false),
  ('Shwathi',   'member', false),
  ('Nithya',    'member', false),
  ('Afsana',    'member', false),
  ('Subhanshi', 'member', false),
  ('Kanmani',   'member', false),
  ('Narean',    'member', false),
  ('Mufeesh',   'member', false),
  ('Mullai',    'member', true),
  ('John Val',  'member', true)
on conflict (name) do nothing;
