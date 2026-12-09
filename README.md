# Command Centre

Task & initiative tracker for **Team Academy**, **Team Solutions** and **RRF (Rathinasamy Rain Forest)**.
Mobile-first web app on **GitHub Pages**, data and logins in **Supabase**, deadline e-mails from **GitHub Actions**. Running cost: **QAR 0** on free tiers.

👉 **Start here: [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)** (non-technical, step by step)
👉 Decisions, free-tier limits and what's still needed: [docs/ASSUMPTIONS.md](docs/ASSUMPTIONS.md)

| Admin: Today | Member: My day (phone) | Daily history |
|---|---|---|
| ![](docs/screenshots/desktop-today.png) | ![](docs/screenshots/phone-member-day.png) | ![](docs/screenshots/desktop-history.png) |

*(Screenshots use dummy test data.)*

## How it works (since 9 Dec 2026)

- **Two kinds of work.**
  - **Daily tasks**: the admin gives each person a short checklist. It appears fresh on each of that person's working days, resets at midnight in their time zone, and missed days are recorded, not carried over.
  - **One-time tasks**: anything with an end. Optional deadline, only **Pending** or **Done**, progress updates, an optional note and proof (file or link) when done. The admin assigns to anyone; members add their own.
- **Two different screens.**
  - Team members see one page, **My day**: today's checklist, their own tasks, and an "On leave today" switch. Nobody else's names.
  - The admin gets **Today** (a card per person), **Tasks** (Pending / Late / Done, filter, Excel export, assign), **Daily history** (person × day grid), **Team** (approve sign-ups; set working days, time zone and daily list; deactivate leavers) and **My day**.
- Only the person doing the work marks it done. The admin assigns and monitors.
- **E-mails:** no daily e-mails. **Monday** reminder to each member (late, open 7+ days, or "remind weekly") plus one combined list for the admin. **Sunday** summary for the admin.
- Self sign-up with admin approval, roles enforced in the database (row-level security), private proof storage, Excel import of one-time tasks, installable on the phone (PWA).
- The older Team Academy product tracker is switched off (`FEATURES.academy` in app/js/state.js). Its data is kept.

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
  05_signup_approvals.sql  self sign-up + admin approval
  06_daily_and_onetime.sql daily checklists, working days, leave, Pending/Done tasks
  07_proof_storage.sql   private "proof" storage bucket
scripts/notify.mjs       Monday reminders + Sunday summary (run by GitHub Actions)
scripts/lib/plan.mjs     who gets which e-mail (pure logic, unit-tested)
seed/                    blank CSV templates for importing tasks, initiatives and products
.github/workflows/
  deploy-pages.yml       publishes app/ with the Supabase keys from secrets
  reminders.yml          04:00 UTC daily (07:00 Qatar): Monday reminders, Sunday summary, keep-alive otherwise
tests/                   rule unit tests, SQL/RLS tests, UI smoke test
docs/                    setup guide, assumptions, screenshots
```

## For developers

```bash
npm install
npm test                                     # reminder/summary rule tests
PGHOST=/tmp PGPORT=5432 PGUSER=postgres tests/run_sql_tests.sh   # schema + RLS on a local Postgres 15+
node tests/ui/smoke.mjs                      # headless UI test with a mock API (needs Playwright + Chrome)
DRY_RUN=1 MODE=monday SUPABASE_URL=… SUPABASE_SERVICE_KEY=… node scripts/notify.mjs
```

Local preview: copy `app/config.example.js` to `app/config.js`, fill in your Supabase URL and public key, then serve `app/` with any static server (e.g. `npx serve app`).
