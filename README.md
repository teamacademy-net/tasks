# Command Centre

Task & initiative tracker for **Team Academy**, **Team Solutions** and **RRF (Rathinasamy Rain Forest)**.
Mobile-first web app on **GitHub Pages**, data and logins in **Supabase**, deadline e-mails from **GitHub Actions**. Running cost: **QAR 0** on free tiers.

👉 **Start here: [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)** (non-technical, step by step)
👉 Decisions, free-tier limits and what's still needed: [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md)

| Home (phone) | My Day | Board | Academy tracker |
|---|---|---|---|
| ![](docs/screenshots/phone-home.png) | ![](docs/screenshots/phone-myday.png) | ![](docs/screenshots/phone-tasks_view_board.png) | ![](docs/screenshots/phone-academy_t_course.png) |

*(Screenshots use dummy test data.)*

## Features

- **Structure:** Domains → Categories → Initiatives → Tasks, one colour per domain (Team Academy violet, Team Solutions blue, RRF green).
- **Dashboard:** overdue, due this week, blocked, Academy alerts, % done per domain, with one-tap filters by domain, owner and priority. Overdue items are on the first screen after login.
- **Views:** list, Kanban board, month calendar, initiative timeline (Gantt) and cards.
- **Two simple experiences:** team members see one *My tasks* screen (own tasks only, ▶ Start then ✓ Mark done, message the admin). The admin assigns and monitors (Overview, Team tasks, My tasks, More). Team members sign up themselves and the admin approves them.
- **My Day (old):** your overdue items, today's deadlines, product actions due and work in progress (admins can switch to "Everyone").
- **Team:** Admin / Member / Viewer roles enforced in the database (row-level security), comments on tasks, products and initiatives, and a full activity log.
- **Recurring tasks** (weekly / monthly) and **task templates**.
- **Import / export:** CSV or Excel import with a validation preview, and Excel export of any view or of everything.
- **Team Academy product tracker (switched off since 9 Dec 2026; set `FEATURES.academy` in app/js/state.js to bring it back):** 4 separate trackers (Courses, Master Programs, Certifications, Exam Simulators) with an 11-stage configurable pipeline per product (Not applicable, assignee, due date, notes, evidence), auto % complete from applicable stages, current stage, per-product progress bar, next due milestone and alerts (missed launch or next-action date, more than 14 days in one stage).
- **E-mails:** reminder 3 days before, on the deadline day, missed-deadline alert, escalation after 3 days overdue, and a Sunday digest per domain.
- Installable on the phone home screen (PWA).

## Repository layout

```
app/                    the website (published to GitHub Pages as-is, no build step)
  index.html, css/, js/  app code: js/app.js (routing), js/views/*, js/forms.js, js/productForm.js
  js/rules.js            reminder/alert rules – shared by the app and the e-mail job
  js/trackers.js         Team Academy tracker fields
  js/views/catalogue.js  website-research review queue + standard stage editor
  vendor/supabase.js     Supabase client library (MIT)
supabase/
  01_schema.sql          tables, triggers, row-level security
  02_reference_data.sql  domains, categories, 11 standard stages, team members (no tasks)
  04_catalogue_research.sql  teamacademy.net research → review queue (generated)
  03_team_emails.sql     fill in e-mail addresses
scripts/notify.mjs       daily reminders + Sunday digest (run by GitHub Actions)
scripts/lib/plan.mjs     who gets which e-mail (pure logic, unit-tested)
seed/                    blank CSV templates for importing tasks, initiatives and products
.github/workflows/
  deploy-pages.yml       publishes app/ with the Supabase keys from secrets
  reminders.yml          04:00 UTC daily (07:00 Qatar), 05:00 UTC Sunday (08:00 Qatar)
tests/                   rule unit tests, SQL/RLS tests, UI smoke test
docs/                    setup guide, assumptions, screenshots
```

## For developers

```bash
npm install
npm test                                     # reminder/digest rule tests
PGHOST=/tmp PGPORT=5432 PGUSER=postgres tests/run_sql_tests.sh   # schema + RLS on a local Postgres 15+
node tests/ui/smoke.mjs                      # headless UI test with a mock API (needs Playwright + Chrome)
DRY_RUN=1 MODE=daily SUPABASE_URL=… SUPABASE_SERVICE_KEY=… node scripts/notify.mjs
```

Local preview: copy `app/config.example.js` to `app/config.js`, fill in your Supabase URL and public key, then serve `app/` with any static server (e.g. `npx serve app`).
