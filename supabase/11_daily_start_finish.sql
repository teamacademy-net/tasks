-- =====================================================================
-- 11_daily_start_finish.sql
-- Daily checklist items now work like tasks: ▶ Start, then ✓ Finish.
-- A row in daily_checks with done_at empty = started today; with done_at = finished.
-- Requires 06. Safe to run more than once.
-- =====================================================================
alter table public.daily_checks add column if not exists started_at timestamptz not null default now();
alter table public.daily_checks alter column done_at drop not null;
alter table public.daily_checks alter column done_at drop default;
