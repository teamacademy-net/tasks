# Team Academy Tasks: your setup checklist (beginner friendly)

You only do this once. Allow about **one hour**, ideally on a laptop (a phone works, it's just fiddly).
Each step has three parts: **Do this**, **You'll know it worked when**, and **If it goes wrong**.
📍 marks the exact button or menu to click. Tick the boxes as you go.

**Cost: QAR 0.** Every service below is used on its free plan.

### Five words you'll meet

| Word | What it means here |
|---|---|
| **GitHub** | Where the app's code lives and where the website is published from. |
| **Repository ("repo")** | One project folder on GitHub. Ours is called `command-centre`. |
| **Supabase** | The online database that stores tasks and handles everyone's logins. |
| **Secret** | A password stored safely inside GitHub. Nobody can read it back, not even you. |
| **Action / workflow** | A small robot on GitHub that publishes the site and creates the daily reminders. |

### Your checklist

- [ ] Step 1: Create the empty GitHub repository, then tell Claude
- [ ] Step 2: Create the Supabase project
- [ ] Step 3: Create the database (11 copy-pastes)
- [ ] Step 4: Copy 3 keys from Supabase
- [ ] ~~Step 5: e-mail sender~~ (not needed any more)
- [ ] Step 6: Store the keys in GitHub
- [ ] Step 7: Switch on the website
- [ ] Step 8: Supabase login settings
- [ ] Step 9: Create your own login, then let the team sign up
- [ ] Step 10: Check the daily reminder job
- [ ] Step 11: Give the team their tasks
- [ ] Step 12: Use the address tasks.teamacademy.net

---

## Step 1. Create the empty GitHub repository (5 minutes)

**Do this**
1. On a laptop, go to `https://github.com` and sign in.
2. Top-right, click the 📍 **+** icon → **New repository**.
3. **Owner**: choose `teamacademy-net`. **Repository name**: `command-centre` (exactly, lower case, with the hyphen).
4. Choose 📍 **Public**. (Free website hosting only works for public repositories. This is safe: the code contains no passwords, and the database only shows data to people who are logged in.)
5. Leave everything else **empty and unticked**: no README, no .gitignore, no licence. Claude needs a completely empty repository.
6. Click 📍 **Create repository**.
7. **Reply in this thread: "repo created".** Claude then uploads all the code for you.

**You'll know it worked when** you see a page titled *Quick setup* with a web address ending in `command-centre.git`. After Claude uploads, refreshing the page shows folders like `app`, `docs` and `supabase`.

**If it goes wrong**
- *`teamacademy-net` isn't in the Owner list*: you're not an owner of that GitHub organisation. Ask whoever is, or tell Claude which account to use instead.
- *Claude says it can't reach the repository*: open `https://claude.ai/connect-github`, connect GitHub, and allow the Claude app on `teamacademy-net`.

---

## Step 2. Create the Supabase project (5 minutes)

**Do this**
1. Go to `https://supabase.com` → 📍 **Start your project** → 📍 **Continue with GitHub** → approve.
2. If asked to create an *organization*: any name (e.g. `Team Academy`), plan **Free**.
3. 📍 **New project**:
   - **Name**: `command-centre`
   - **Database password**: click 📍 **Generate a password**, then save it somewhere safe (password manager). You will almost never need it.
   - **Region**: **South Asia (Mumbai)**, the closest to both Doha and India.
4. 📍 **Create new project**, then wait 1 to 2 minutes.

**You'll know it worked when** the project dashboard appears with your project name at the top.

---

## Step 3. Create the database: 11 copy-pastes (10 minutes)

You'll copy eleven files from GitHub and paste each into Supabase's SQL Editor. "SQL" is just the language the database understands; you don't need to read it.

**How to copy a file from GitHub:** open the file → top-right of the file there's a 📍 **Copy raw file** icon (two overlapping squares) → click it.

**How to run it in Supabase:** left sidebar 📍 **SQL Editor** → 📍 **+ New query** (or **New SQL snippet**) → click in the big empty box → paste (Ctrl+V, or Cmd+V on Mac) → 📍 **Run** (bottom right, or Ctrl+Enter).

Run these **in this order**, each in a new query:

| # | File in the repo | What it does | Success looks like |
|---|---|---|---|
| 1 | `supabase/01_schema.sql` | Creates all the tables and the security rules | *Success. No rows returned* |
| 2 | `supabase/02_reference_data.sql` | Adds the 3 business areas, their categories, the 11 product stages and your 13 team members. **No tasks.** | *Success. No rows returned* |
| 3 | `supabase/03_team_emails.sql` | Only **your own** e-mail is needed: replace `dinesh@example.com` with your real address, leave every other line as it is, and click Run. (Do this in Supabase only. Never type real addresses into the GitHub copy, which is public.) Your team add their own e-mails when they sign up in step 9. | A small table showing your e-mail |
| 4 | `supabase/04_catalogue_research.sql` | Optional website research for the Academy product tracker, which is currently switched off. Harmless to run or skip. | *Success. No rows returned* |
| 5 | `supabase/05_signup_approvals.sql` | Lets team members create their own login, which you then approve. | *Success. No rows returned* |
| 6 | `supabase/06_daily_and_onetime.sql` | Daily checklists, working days, leave days, and the simple Pending/Done one-time tasks. | *Success. No rows returned* |
| 7 | `supabase/07_proof_storage.sql` | A private folder for proof files (photos, PDFs, up to 10 MB). Only the uploader and you can open them. | *Success. No rows returned* |

| 8 | `supabase/08_open_signup.sql` | **No approval needed**: anyone who creates an account gets straight in as a team member and sees only their own work. They're matched to their name on the team list automatically. (To bring approvals back later, run 05 again.) | *Success. No rows returned* |

| 9 | `supabase/09_admin_link.sql` | Makes **your private admin link**: it opens the admin portal with no sign-in. The result box shows the link: copy it, open it once, and bookmark it. Keep it private, because anyone with it is admin. Lost it, or shared it by mistake? Run this file again; you get a new link and the old one stops working. | A row with *YOUR ADMIN LINK* |

| 10 | `supabase/10_notifications_v3.sql` | Version 3: To do → Working on it → Done, no deadlines, **in-app notifications and reminders**, and **Delete person**. It also moves the 24 weekly responsibilities into each person's daily checklist. | *Success. No rows returned* |
| 11 | `supabase/11_daily_start_finish.sql` | Daily checklist items get **▶ Start → ✓ Finish** like tasks (no more one-click ticks). | *Success. No rows returned* |
| 12 | `12_daily_checklists.sql` (in the project files, not on GitHub) | Loads everyone's daily checklist. | A table of people and their items |
| 13 | `supabase/13_fix_duplicate_daily.sql` | Removes duplicate daily items (e.g. PPTs twice) and blocks duplicates in future. | A table of people and item counts |
| 14 | `supabase/14_work_updates.sql` | **Progress updates**: Finish offers *Save update · still in progress* or *Mark as done*. You see everything people write under **Overview → Updates**. | *Success. No rows returned* |
| 15 | `supabase/15_no_done_notifications.sql` | Stops "finished" notifications. Finished work shows on each person's card in **Overview** instead. | *Success. No rows returned* |
| 16 | `supabase/16_catch_up.sql` | **Easiest:** files 11, 13, 14 and 15 in one. Run this if Start finishes items straight away or Undo does nothing. | A table of people and item counts |
| 17 | `supabase/17_name_email_login.sql` | **Name + e-mail sign-in** (no password, once per device). Also switch on Supabase → Authentication → Sign In / Providers → **Allow anonymous sign-ins**. Admin e-mails can't be used; the admin keeps the private link. | *Success. No rows returned* |
| 18 | `supabase/18_new_admin_link.sql` | Makes a **new private admin link** (open portal). The old one stops working. Use this instead of re-running 09. | Your new admin link |
| 19 | `supabase/19_open_admin_portal.sql` | Turns on the **open admin portal** at `/tasks/admin/` (no sign-in, no code; anyone with the address is admin). How to switch it off is written at the top of the file. | *OPEN ADMIN PORTAL is on* |
| 20 | `supabase/20_contract_staff.sql` | **Contract staff** (Afsana, Mufeesh): no daily ops, no reminders, only tasks you assign. Tick or untick per person under Team. Also shows who has signed in. | *Success. No rows returned* |

**Already set up before 9 Dec?** Run only the files you haven't run yet: 05 (if not done), then 06, 07, 08, 09, 10 and 11.

**If it goes wrong**
- *Red error that mentions "already exists"*: harmless. Every file can safely be run again.
- *Any other red error*: copy the error text and paste it into this thread.
- *Supabase warns "This query has destructive operations"*: that's about the security rules being replaced. Click 📍 **Run this query**.

You can change e-mails and roles later inside the app (**Team**), so don't worry about getting step 3 perfect.

---

## Step 4. Copy 3 keys from Supabase (5 minutes)

Open a notes app to paste these into **temporarily**. You'll delete the note at the end of step 6.

In Supabase, left sidebar 📍 **Project Settings** (gear icon at the bottom):

| Key | Where to find it | Starts with |
|---|---|---|
| **Project URL** | 📍 **Data API** page (or the green 📍 **Connect** button at the top of the dashboard) | `https://` and ends `.supabase.co` |
| **Public key** | 📍 **API Keys** → **Publishable key** → copy icon. (Older screen: *Legacy API keys* tab → **anon public**) | `sb_publishable_` or `eyJ` |
| **Secret key** | 📍 **API Keys** → **Secret keys** → 📍 **Reveal** → copy. (Older screen: **service_role** → Reveal) | `sb_secret_` or `eyJ` |

⚠️ The **secret key** can read and change everything. Only ever paste it into GitHub Secrets (step 6). Never send it in a message, e-mail or chat, including to Claude.

---

## Step 5. E-mail sender: not needed any more

Since version 3 (10 Dec 2026) the app sends **no e-mails**. Reminders appear inside the app under 🔔 **Notifications**. You don't need Gmail app passwords, Brevo or any mail settings. If you set them up earlier, you can delete those GitHub secrets and the Brevo account.

---

## Step 6. Store the keys in GitHub (10 minutes)

On GitHub, open your repository → 📍 **Settings** (top bar of the repo, far right) → left menu 📍 **Secrets and variables** → 📍 **Actions**.

**A. Secrets** (stay on the *Secrets* tab). For each row: 📍 **New repository secret** → type the **Name** exactly (capitals and underscores matter) → paste the **Value** → 📍 **Add secret**.

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL (step 4) |
| `SUPABASE_ANON_KEY` | Public key (step 4) |
| `SUPABASE_SERVICE_KEY` | Secret key (step 4) |

**B. Variables** (click the *Variables* tab). For each row: 📍 **New repository variable** → Name → Value → 📍 **Add variable**.

| Name | Value |
|---|---|
| `APP_URL` | `https://teamacademy-net.github.io/tasks/` |
| `SMTP_HOST` | **Brevo only**: `smtp-relay.brevo.com` |
| `SMTP_PORT` | **Brevo only**: `587` |

**You'll know it worked when** the Secrets tab lists 5 names and the Variables tab lists 2 (or 4 with Brevo). Now delete the temporary note from step 4.

---

## Step 7. Switch on the website (5 minutes)

1. Repo → 📍 **Settings** → left menu 📍 **Pages** → under *Build and deployment*, **Source**: choose 📍 **GitHub Actions**.
2. Top bar of the repo → 📍 **Actions**. If you see a yellow box, click 📍 **I understand my workflows, go ahead and enable them**.
3. In the left list click 📍 **Deploy site** → on the right 📍 **Run workflow** → green 📍 **Run workflow**.
4. Wait about a minute and refresh. A **green tick** means it's published.
5. Open `https://teamacademy-net.github.io/tasks/`.

**You'll know it worked when** you see the Team Academy Tasks sign-in page.

**If it goes wrong**
- *The page says "Almost there, not connected"*: a key name in step 6 is misspelt. Fix it, then run **Deploy site** again.
- *Red ❌ on the run*: click it, then click the red step, and paste the error into this thread.

From now on the site re-publishes by itself whenever the code changes.

---

## Step 8. Supabase login settings (5 minutes)

In Supabase, left sidebar 📍 **Authentication**:

1. 📍 **URL Configuration** → **Site URL**: `https://tasks.teamacademy.net/` → 📍 **Save**. Under **Redirect URLs** → 📍 **Add URL** → add both `https://teamacademy-net.github.io/tasks/` and `https://tasks.teamacademy.net/` → 📍 **Save URLs**. (Until step 12 is finished, the github.io address is the one that works.)
2. 📍 **Sign In / Providers**: keep **Allow new users to sign up** **ON**. Then open **Email** and turn 📍 **Confirm email** **OFF** → **Save**.
   This is safe: anyone who signs up sees nothing until **you approve them** in the app (step 9).
3. *(Recommended)* 📍 **Emails** → **SMTP Settings** → turn on **Enable custom SMTP**, and fill in the same sender as step 5:
   - Gmail: host `smtp.gmail.com`, port `465`, username = Gmail address, password = 16-letter app password
   - Brevo: host `smtp-relay.brevo.com`, port `587`, username = Brevo login, password = SMTP key
   - Sender e-mail = your sending address, sender name `Team Academy Tasks` → **Save**

   This makes "Forgot password" and "E-mail me a sign-in link" reliable. Supabase's built-in mail only sends a handful of e-mails an hour.

---

## Step 9. Create your own login, then let the team sign up

**Your own access: just open your admin link from step 3 (file 09).** No sign-in needed. If you'd rather use a normal login instead (optional):
1. Supabase → 📍 **Authentication** → 📍 **Users** → 📍 **Add user** → **Create new user**.
2. **E-mail**: the address you put on the Dinesh line in step 3. **Password**: one you choose. Tick 📍 **Auto Confirm User** → 📍 **Create user**.
3. Open the app and sign in. You'll see **Today, Tasks, Daily history, Team, My day, More**.

**Your team (no e-mail collecting, no Supabase for you)**
1. Send everyone the app link: `https://tasks.teamacademy.net/` (or the github.io address until step 12 is done)
2. They tap **New here? Create my account**, type their name, e-mail and a password of their choice.
3. They're in straight away and see **My day**. If their name matches someone on the team list (e.g. "Devi" or "Devi R" → Devi), they're linked to that person and see the tasks you gave them. Otherwise they're added as a new team member.
4. They stay signed in on that phone or computer. They only sign in again if they tap **Sign out** or clear the browser.

**What each person sees**
- **Team member**: one clean page.
  - A progress bar ("4 of 7 done today").
  - **To do**: their daily work for today plus any extra tasks, all in one list. Each line has one button: **Start**, then **Finish** (optional note, file or link as proof). **＋ Add task** for extra work.
  - **Completed today** below, and **Completed earlier** for older finished tasks.
  - **On leave today** and the 🔔 bell. They never see anyone else.
- **You (Admin)**:
  - **Overview**: one card per person with today's checklist progress and their open tasks, plus everything finished today.
  - **Tasks**: all one-time tasks (To do / Working on it / Done), filter by person, Excel import and export, **＋ Assign task**.
  - **Team**: set each person's **working days**, **time zone** and **daily checklist**; deactivate or **delete** someone; **Daily history** grid.
  - **Notifications**: tasks finished, and tasks still open after a week.
  - **Account**: your own tasks, import, sign out.
  You assign and watch. Only the person doing a task starts and finishes it.
- **Viewer** (optional role): sees everything, can't change anything.

**Add the app to the phone's home screen**: iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome → ⋮ → **Add to Home screen**.

---

## Step 10. Check the daily reminder job (2 minutes)

Reminders are created when anyone opens the app, and also once a day by GitHub (so they appear even if nobody opened the app). The same job keeps the free Supabase project awake.

1. GitHub repo → 📍 **Actions** → left list 📍 **Daily reminders (in the app)** → 📍 **Run workflow** → **Run workflow**.
2. It should turn green ✅ within a minute. Red? Open it: it usually means `supabase/10_notifications_v3.sql` hasn't been run yet, or the `SUPABASE_SERVICE_KEY` secret is missing.

**Who gets a notification**

| When | Who |
|---|---|
| You assign someone a task | That person |
| Someone finishes a task | You (admin) |
| A one-time task is still open after 3 days | The person |
| Still open after 7 days, and every week after | The person **and** you |

Daily checklists don't send reminders; missed items simply show as missed in **Daily history**.

---

## Step 11. Give the team their tasks

There are two kinds of work.

**Daily tasks (the same small checklist every working day)**
1. **Team** → tap a person.
2. Tick their **working days** (for example Mon–Sat) and check their time zone.
3. Under **Daily tasks**, add each item (for example "Reply to all student WhatsApp queries") → **Save**.
4. From the next working day they see a fresh checklist each morning. A day they don't tick shows as missed in **Daily history**. It is not carried over.

**One-time tasks (anything with an end, with or without a deadline)**
- Usually team members add these themselves (**＋ Add task**) when you advise them to. You can also assign one: **Tasks** → 📍 **＋ Assign task** → title, who, notes → **Assign**. There are no deadlines: reminders come after 3 days, then every week.
- Each task moves **To do → ▶ Start (Working on it) → ✓ Finish (Done)**. Finished tasks stay visible under the **Done** tab.
- Team members can add their own one-time tasks from **My day**.
- Progress updates go in the task's **Updates** box. When it's done, the person taps **✓ Done**, with an optional note and proof. Done tasks move to history.

**Many one-time tasks at once (Excel):** **More → Import & export** → **⇩ Blank template**. Columns: **Task**, **Owner** (name exactly as in **Team**), **Deadline** (optional, e.g. `31/01/2027`), **Business** (optional: `Team Academy`, `Team Solutions` or `RRF`), **Notes**, **Remind weekly** (`yes` or blank). Upload, check the preview → 📍 **Import**.

---

## Step 12. Use the address tasks.teamacademy.net (10 minutes, plus waiting)

1. **Where your domain's DNS is managed** (the company where teamacademy.net is registered, or Cloudflare if you use it) → DNS records → 📍 **Add record**:
   - Type: `CNAME`
   - Name / Host: `tasks`
   - Value / Target: `teamacademy-net.github.io`
   - TTL: Auto. On Cloudflare, set the cloud to **DNS only** (grey).
2. GitHub repo → 📍 **Settings** → 📍 **Pages** → **Custom domain**: `tasks.teamacademy.net` → 📍 **Save**. Wait until it says *DNS check successful* (minutes to a few hours), then tick 📍 **Enforce HTTPS**.
3. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → edit `APP_URL` to `https://tasks.teamacademy.net/` (optional).
4. Supabase step 8 already lists the new address, so logins keep working.

The old github.io link will forward to the new address by itself.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Site says *Almost there, not connected* | `SUPABASE_URL` or `SUPABASE_ANON_KEY` missing or misspelt → fix → re-run **Deploy site**. |
| Someone is stuck on "Almost in!" | Approve them under **Team → Waiting for approval**, then they tap **Check again**. |
| A member sees no tasks | Nothing is assigned to them yet, or they were linked to the wrong name when approved. Check **Tasks** with the person filter, and their daily list under **Team**. |
| Reminder run shows red ❌ | Open the run log. *Missing secret* → add it. *Invalid login* → wrong app password or SMTP key. |
| No reminders after a long break | GitHub pauses schedules after 60 days of no changes. The job makes a tiny automatic update to prevent this. If it happens: **Actions → Reminders & summary → Enable workflow**. |
| Supabase project paused | Free projects pause after about a week of no use; the daily job counts as use. If paused: Supabase dashboard → **Restore project**. |
| Dates show in US format | The date picker follows your phone's region setting. Dates are stored correctly either way. |
| Daily job says *permission denied* | Run `supabase/06_daily_and_onetime.sql` again (it gives the daily job read access). |
| tasks.teamacademy.net doesn't open | DNS can take a few hours. Check the CNAME in step 12 points to `teamacademy-net.github.io`, and that GitHub → Settings → Pages shows the domain. |
| "Upload failed" when adding proof | Run `supabase/07_proof_storage.sql` (step 3). Files must be under 10 MB. |

## Changing the app later

Ask Claude in this project, or edit files on github.com (pencil icon). The site re-publishes by itself.
