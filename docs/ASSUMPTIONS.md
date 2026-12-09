# Assumptions, decisions and what I need from you

> **Update 9 Dec 2026 (task system v2).** The sections below describe the first version. What changed:
> daily checklists per person (custom working days, time zone, leave days) plus one-time tasks with only Pending/Done and an optional deadline;
> no daily e-mails (Monday reminders + Sunday admin summary only); proof files go to a private Supabase Storage bucket (10 MB each);
> In progress / Blocked, templates, initiatives, board and calendar are no longer shown; the Academy tracker is switched off.
> Imported weekly tasks became open one-time tasks; recurring ops work should be re-entered as daily tasks under **Team**.

## What I need from you

1. **Create the empty public repository** `teamacademy-net/command-centre` (setup guide step 1) and tell me, so I can upload the code.
2. **Your pending task list**, whenever you're ready. Use [`seed/tasks_template.csv`](../seed/tasks_template.csv) or just send the list. No tasks were invented, so the app starts empty.
3. **Team e-mail addresses** for the 13 people (in `supabase/03_team_emails.sql` or **More → Team**). Yours is needed before your first login.
4. **The e-mail account that sends reminders**: Gmail/Google Workspace with an app password, or a free Brevo account (setup guide step 5 shows how to tell which fits).
5. **Review the 46 researched products** in the app (setup guide step 11).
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

## Changes on 9 Dec 2026 (your feedback)
- Team members get one screen, **My tasks**, with only their own tasks and one button per task (Start, then Mark done). No menus, filters or other names.
- Only the person a task is assigned to changes its status. The admin assigns, re-dates, reassigns and monitors.
- Team members create their own login and the admin approves it under More → Team. No need to collect e-mails.
- The Academy product tracker is switched off (your choice). Its data is kept in the database, so it can return later.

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
- There is **no course-deployment Excel template**, so nothing requires an upload. The four trackers (Courses, Master Programs, Certifications, Exam Simulators) were started from research of the public website instead. See [`catalogue/RESEARCH_REPORT.md`](../catalogue/RESEARCH_REPORT.md).
- **Website research is not treated as confirmed data.** It loads into a review queue (`catalogue_candidates`). Only products the admin approves are created in the trackers. Details the website doesn't publish are left empty, never guessed.
- A product listed in several website sections appears **once**, with a ⚑ flag naming the other sections, instead of being duplicated. Possible duplicate pages and exam-prep pages that might belong under Certifications are also flagged.
- **A future website refresh never overwrites or deletes.** New finds join the queue. Approving an item whose web address already exists links to the existing product and leaves its details unchanged. Removing a product is a manual admin action; members and owners can archive instead.
- ❓ I placed items according to the website's own sections: "Instructor Led Programs" → Courses, "Master Programs" → Master Programs, the "Certifications" section (PMP, CPHQ, ITIL 4…) → Certifications. Courses whose page names an exam (e.g. Power BI PL-300) stay under Courses with a flag. Change the Tracker on the review card if you prefer.
- **Exam Simulators starts empty**: none are sold on the public site (Exam Labs is behind the TalentLMS login). Add them manually.
- **Pipeline**: every new product gets a copy of the 11 standard stages. Admin can rename, add, remove and reorder the standard list (**Academy → ⚙ Stages**, affects new products only). The admin or the product owner can rename, add, remove and reorder one product's stages. Each stage has status (Not started, In progress, Blocked, Done, Not applicable), assignee, due date, notes and evidence links. A stage's assignee can update its status, due date, notes and evidence, but can't rename or remove it.
- **% complete** = Done stages ÷ applicable stages (Not applicable stages are excluded). **Current stage** = the first applicable stage that isn't Done. When every applicable stage is Done, status becomes *Launched* and the actual launch date is set to today if empty.
- **Next milestone** = the next stage with a due date (and who it's assigned to). If no stage has a date, it falls back to the target launch date.
- "Sits in one stage for more than 14 days" counts from when the current stage last changed.
- Shared fields are real columns. Tracker-specific fields (exam code, linked courses, etc.) are kept in a flexible `extra` column. "Linked courses" and "Linked certification" pick from the other trackers.

## Limits of this version
- Calendar and Gantt are built in (no extra libraries). Bars can't be dragged to change dates. Edit the dates in the form.
- On a phone the Kanban board moves cards with a drop-down (drag-and-drop on desktop).
- The setup guide gives exact click paths instead of screenshots of GitHub and Supabase, whose screens change often. Screenshots of the app itself are in `docs/screenshots/`.
