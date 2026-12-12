#!/usr/bin/env bash
# Usage: PGHOST=/tmp PGPORT=5433 PGUSER=postgres tests/run_sql_tests.sh
set -e
cd "$(dirname "$0")/.."
psql -q -c 'drop database if exists cc_test' -c 'create database cc_test'
for f in tests/sql/00_supabase_stub.sql supabase/01_schema.sql supabase/02_reference_data.sql supabase/04_catalogue_research.sql supabase/04_catalogue_research.sql supabase/05_signup_approvals.sql supabase/05_signup_approvals.sql supabase/06_daily_and_onetime.sql supabase/06_daily_and_onetime.sql; do
  psql -q -d cc_test -v ON_ERROR_STOP=1 -f "$f" >/dev/null 2>&1 || { echo "FAILED loading $f"; psql -d cc_test -v ON_ERROR_STOP=1 -f "$f" 2>&1 | grep ERROR; exit 1; }
done
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/10_rls_test.sql 2>&1 | grep -v '^$'
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/20_signup_test.sql 2>&1 | grep -v "^$"
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/30_daily_test.sql 2>&1 | grep -v "^$"
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/08_open_signup.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/08_open_signup.sql >/dev/null
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/40_open_signup_test.sql 2>&1 | grep -v "^$"
KEY=$(psql -d cc_test -At -v ON_ERROR_STOP=1 -f supabase/09_admin_link.sql | grep -o 'admin=.*' | cut -d= -f2)
KEY=$(psql -d cc_test -At -v ON_ERROR_STOP=1 -f supabase/09_admin_link.sql | grep -o 'admin=.*' | cut -d= -f2)
psql -d cc_test -At -v ON_ERROR_STOP=1 -v key="$KEY" -f tests/sql/50_admin_link_test.sql 2>&1 | grep -v "^$"
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/10_notifications_v3.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/10_notifications_v3.sql >/dev/null
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/60_v3_test.sql 2>&1 | grep -v "^$"
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/11_daily_start_finish.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/11_daily_start_finish.sql >/dev/null
psql -d cc_test -At -v ON_ERROR_STOP=1 -c "insert into daily_checks (item_id, person_id, day) select id, person_id, current_date from daily_items where active limit 1 on conflict do nothing returning 'started row', done_at is null"
psql -q -d cc_test -v ON_ERROR_STOP=1 -c "insert into daily_items (person_id, title, sort) select person_id, upper(title), 99 from daily_items where active limit 1" >/dev/null 2>&1 || true
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/13_fix_duplicate_daily.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/13_fix_duplicate_daily.sql >/dev/null
psql -d cc_test -At -c "select 'duplicate active daily items', count(*) from (select 1 from daily_items where active group by person_id, lower(trim(title)) having count(*) > 1) x"
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/14_work_updates.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/14_work_updates.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/15_no_done_notifications.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/15_no_done_notifications.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/16_catch_up.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/17_name_email_login.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/17_name_email_login.sql >/dev/null
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/80_name_email_login_test.sql 2>&1 | grep -v "^$"
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/20_contract_staff.sql >/dev/null
psql -q -d cc_test -v ON_ERROR_STOP=1 -f supabase/20_contract_staff.sql >/dev/null
psql -d cc_test -At -c "select 'seen after login', count(*) > 0 from people where last_seen_at is not null"
psql -d cc_test -At -v ON_ERROR_STOP=1 -f tests/sql/70_updates_test.sql 2>&1 | grep -v "^$"
