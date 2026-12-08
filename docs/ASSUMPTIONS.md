# Assumptions, decisions and what I need from you

## What I need from you

1. **Your pending task list** (spec §7). Use [`seed/tasks_template.csv`](../seed/tasks_template.csv) or any sheet with `Domain | Category | Task | Owner | Deadline | Priority`, then import it in the app. No tasks were invented, so the app starts empty.
2. **Your course-deployment Excel template**: the column headers plus one sample row (spec §5 placeholder). Until then the four trackers use the detailed field list from §5. Once I have the headers I'll add any missing columns to `TEMPLATE_FIELDS` in `app/js/trackers.js`, and that needs no database change. You can already import the real sheet: columns that aren't recognised are kept under *Other imported fields*.
3. **Team e-mail addresses** for the 13 people (in `supabase/03_team_emails.sql` or **More → Team**). Yours is needed before your first login.
4. **The e-mail account that sends reminders**: a Gmail/Google Workspace address with an app password, or a free Brevo account. Is teamacademy.net on Google Workspace or Microsoft 365? That decides which is easier.
5. **Make the repository public** (Settings → Change visibility). Free GitHub Pages needs it (see below).
6. Confirm the decisions marked ❓ below, or tell me what to change.

## Cost: QAR 0

| Service | Free tier used | Comfortable for |
|---|---|---|
| GitHub Pages | Public repositories | The website |
| GitHub Actions | Unlimited minutes on public repositories | Daily job (≈1 min/day) |
| Supabase Free | 500 MB database, 50,000 monthly active users, 2 free projects | Years of tasks for 13 people |
| Gmail SMTP | ≈500 e-mails/day | Or **Brevo** free: 300 e-mails/day |

Free-tier side effects (already handled):
- **Supabase pauses** a free project after about 7 days without activity. The daily 07:00 job queries the database, which keeps it active. If it ever pauses, click *Restore* in the dashboard.
- **GitHub disables schedules** in public repositories after 60 days without commits. The reminder job pushes a one-line heartbeat commit when the repository has been quiet for 45 days.
- **Supabase's built-in auth e-mails** (password reset / sign-in link) only go to a few addresses per hour. Setup step 8 plugs in the same free SMTP sender to remove the limit. Logins created by you with a password work without it.

## Decisions I made (❓ = please confirm)

**Hosting & security**
- The repository must be **public** for free Pages. No secret is in the code. The public (anon/publishable) key is designed to be public, because row-level security in the database decides what each login can read or change. The secret key is only in GitHub Secrets, used by the reminder job.
- The front end is plain HTML/CSS/JavaScript with no build step, so a non-developer can edit it on github.com. The Supabase library is bundled in `app/vendor/`. The Excel library (SheetJS 0.20.3) loads from its official CDN only when you import or export. If it can't load, CSV still works.
- ❓ **Viewer** role = read-only access to *everything*. Your spec only said members see their own. Easy to restrict viewers to a domain instead.
- **Member** sees and edits tasks and products they **own or created**. They can create tasks, comment on what they can see, and delete only tasks they created. Initiatives (goal names and dates) are visible to all members, so they can link tasks to them.
- ❓ Any team member can be a task owner. External owners (Mullai, John Val) don't need a login and still get e-mails if they have an address.

**Tasks**
- Every task must have an **owner and a deadline** (enforced by the database). Category must belong to the chosen domain.
- **Recurring tasks**: when a weekly/monthly task is marked Done, the next one is created automatically with the start date and deadline moved forward.
- **Templates** pre-fill title, domain, category, priority, repeat and "days to complete". Only the admin manages them.
- **Attachments are links** (OneDrive / SharePoint / Google Drive). ❓ File upload to Supabase Storage (1 GB free) can be added if you prefer.
- "Due this week" = the next 7 days including today.
- Dates in the app follow each phone's own clock. The reminder job uses **Asia/Qatar** time.

**Notifications** (exact rules in `app/js/rules.js`, unit-tested)
- Each person gets **at most one e-mail a day** that groups everything for them, not one e-mail per task.
- Missed-deadline alerts are sent **once per deadline**. If the deadline is moved, a new deadline gets new alerts. A `notification_log` table prevents duplicates if the job runs twice.
- The overdue-more-than-3-days escalation goes to you **every day** as one summary until the task is done or re-dated.
- The weekly digest goes to all **admins** (plus optional extra addresses in the `DIGEST_EXTRA_TO` variable).
- ❓ Academy products also get the 3-days-before / due-today reminders for the target launch date (owner only), in addition to the §5 alerts.
- "Sits in one stage for more than 14 days" counts from the moment the stage last changed (stage history is kept).
- WhatsApp / Telegram is **not** built (phase 2). The job is structured so another channel can be added in `scripts/notify.mjs`.

**Team Academy trackers**
- One `products` table holds all four trackers (column `tracker`), so dashboards and exports work across them. The shared §5 fields are real columns, and tracker-specific fields are in a flexible `extra` column.
- **% complete is automatic from the stage** (Idea 10 → Launched 100). Moving to *Launched* sets the actual launch date to today if it's empty.
- **Next due milestone** = the soonest of: the next stage's due date (optional, per stage), the next-action due date, or the target launch date.
- "Linked courses" (Master Programs) and "Linked certification" (Exam Simulators) pick from the other trackers.

## Limits of this version
- Calendar and Gantt are built in (no extra libraries). Bars can't be dragged to change dates. Edit the dates in the form.
- On a phone the Kanban board moves cards with a drop-down (drag-and-drop on desktop).
- The setup guide gives exact click paths instead of screenshots of GitHub and Supabase, whose screens change often. Screenshots of the app itself are in `docs/screenshots/`.
