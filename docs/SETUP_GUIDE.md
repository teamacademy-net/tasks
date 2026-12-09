# Command Centre: your setup checklist (beginner friendly)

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
| **Action / workflow** | A small robot on GitHub that publishes the site and sends the reminder e-mails on a schedule. |

### Your checklist

- [ ] Step 1: Create the empty GitHub repository, then tell Claude
- [ ] Step 2: Create the Supabase project
- [ ] Step 3: Create the database (9 copy-pastes)
- [ ] Step 4: Copy 3 keys from Supabase
- [ ] Step 5: Choose and set up the e-mail sender
- [ ] Step 6: Store the keys in GitHub
- [ ] Step 7: Switch on the website
- [ ] Step 8: Supabase login settings
- [ ] Step 9: Create your own login, then let the team sign up
- [ ] Step 10: Test the reminder e-mails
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

## Step 3. Create the database: 9 copy-pastes (10 minutes)

You'll copy nine files from GitHub and paste each into Supabase's SQL Editor. "SQL" is just the language the database understands; you don't need to read it.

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

**Already set up before 9 Dec?** Run only the files you haven't run yet: 05 (if not done), then 06, 07, 08 and 09.

**If it goes wrong**
- *Red error that mentions "already exists"*: harmless. Every file can safely be run again.
- *Any other red error*: copy the error text and paste it into this thread.
- *Supabase warns "This query has destructive operations"*: that's about the security rules being replaced. Click 📍 **Run this query**.

You can change e-mails and roles later inside the app (**More → Team**), so don't worry about getting step 3 perfect.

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

## Step 5. Choose and set up the e-mail sender (10 minutes)

The reminders need one mailbox to send from. **Not sure which option?** Open `https://mxtoolbox.com/SuperTool.aspx`, type `teamacademy.net`, choose **MX Lookup**. If the results mention **google.com**, use option A. If they mention **outlook.com** or **protection.outlook.com**, use option B.

### Option A: Gmail / Google Workspace (simplest)
1. Sign in to the Google account that should send reminders (a shared one such as `reminders@…` is ideal).
2. Go to `https://myaccount.google.com/security` → make sure **2-Step Verification** is **On**.
3. Go to `https://myaccount.google.com/apppasswords` → name it `Command Centre` → 📍 **Create** → copy the 16-letter password (ignore the spaces).
4. Note down: **SMTP_USER** = that e-mail address, **SMTP_PASS** = the 16 letters.

*If "App passwords" says it isn't available:* for a Workspace account your Google admin has switched it off. Either ask them to allow it, or use option B.

### Option B: Brevo (for Microsoft 365 / Outlook mail, or if A is blocked)
1. Sign up free at `https://www.brevo.com` (300 e-mails a day free).
2. Top-right menu → 📍 **Senders, Domains & Dedicated IPs** → **Senders** → **Add a sender** → enter the address reminders should come from → open the confirmation e-mail it sends you and click the link.
3. Menu → 📍 **SMTP & API** → **SMTP** tab → 📍 **Generate a new SMTP key** → copy it.
4. Note down: **SMTP_USER** = the *Login* shown on that page (looks like `abc123@smtp-brevo.com`), **SMTP_PASS** = the SMTP key, **SMTP_HOST** = `smtp-relay.brevo.com`, **SMTP_PORT** = `587`.

---

## Step 6. Store the keys in GitHub (10 minutes)

On GitHub, open your repository → 📍 **Settings** (top bar of the repo, far right) → left menu 📍 **Secrets and variables** → 📍 **Actions**.

**A. Secrets** (stay on the *Secrets* tab). For each row: 📍 **New repository secret** → type the **Name** exactly (capitals and underscores matter) → paste the **Value** → 📍 **Add secret**.

| Name | Value |
|---|---|
| `SUPABASE_URL` | Project URL (step 4) |
| `SUPABASE_ANON_KEY` | Public key (step 4) |
| `SUPABASE_SERVICE_KEY` | Secret key (step 4) |
| `SMTP_USER` | from step 5 |
| `SMTP_PASS` | from step 5 |

**B. Variables** (click the *Variables* tab). For each row: 📍 **New repository variable** → Name → Value → 📍 **Add variable**.

| Name | Value |
|---|---|
| `APP_URL` | `https://teamacademy-net.github.io/tasks/` |
| `MAIL_FROM` | `Command Centre <the sending address>`, e.g. `Command Centre <reminders@teamacademy.net>` |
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

**You'll know it worked when** you see the Command Centre sign-in page.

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
   - Sender e-mail = your sending address, sender name `Command Centre` → **Save**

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
- **Team member**: one screen, **My day**. At the top, today's **daily checklist** (tick each item; an optional note or proof). Below, **My tasks**: one-time tasks, each with one button **✓ Done** (optional note, file or link as proof). They can add their own one-time tasks and mark themselves **On leave today**. They never see anyone else.
- **You (Admin)**:
  - **Today**: one card per person with today's checklist progress and their open tasks, plus everything finished today.
  - **Tasks**: all one-time tasks, Pending / Late / Done, filter by person, export to Excel, and **＋ Assign task**.
  - **Daily history**: a person × day grid showing done, missed, leave and days off for the last 7, 14 or 30 days.
  - **Team**: approve sign-ups, and for each person set their **working days**, **time zone** and **daily tasks**, or deactivate someone who has left.
  - **My day**: your own checklist and tasks.
  You assign and watch. Only the person doing a task ticks it done.
- **Viewer** (optional role): sees everything, can't change anything.

**Add the app to the phone's home screen**: iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome → ⋮ → **Add to Home screen**.

---

## Step 10. Test the reminder e-mails (5 minutes)

1. GitHub repo → 📍 **Actions** → left list 📍 **Reminders & summary** → 📍 **Run workflow**.
2. **Mode**: `monday`. Tick 📍 **Dry run** (this only *pretends* to send) → 📍 **Run workflow**.
3. When it's green, click the run → **notify** → **Send reminders / summary**. The log lists each e-mail it *would* send. With no tasks yet it will say there's nothing to send, which is correct.
4. Run it again **without** Dry run and check your inbox. Try **Mode: summary** too.

It then runs by itself. There are **no daily e-mails**.

| When | Who gets an e-mail |
|---|---|
| Monday 07:00 Qatar time | Each member: their one-time tasks that are late, open 7+ days, or set to "remind weekly". You: one e-mail with everyone's list. |
| Sunday 07:00 Qatar time | You: weekly summary. Daily checklist % per person, tasks finished, tasks still open. |

The job also runs quietly on other days so the free Supabase project never falls asleep. GitHub sometimes starts scheduled jobs 5 to 15 minutes late.

---

## Step 11. Give the team their tasks

There are two kinds of work.

**Daily tasks (the same small checklist every working day)**
1. **Team** → tap a person.
2. Tick their **working days** (for example Mon–Sat) and check their time zone.
3. Under **Daily tasks**, add each item (for example "Reply to all student WhatsApp queries") → **Save**.
4. From the next working day they see a fresh checklist each morning. A day they don't tick shows as missed in **Daily history**. It is not carried over.

**One-time tasks (anything with an end, with or without a deadline)**
- **Tasks** → 📍 **＋ Assign task** → title, who, deadline (optional), notes, and tick **Remind every Monday** if you want a weekly nudge → **Save**.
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
3. GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **Variables** → edit `APP_URL` to `https://tasks.teamacademy.net/` (so the e-mails link to the new address).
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
| Reminder run says *permission denied for table tasks* | Run `supabase/06_daily_and_onetime.sql` again (it gives the e-mail job read access). |
| tasks.teamacademy.net doesn't open | DNS can take a few hours. Check the CNAME in step 12 points to `teamacademy-net.github.io`, and that GitHub → Settings → Pages shows the domain. |
| "Upload failed" when adding proof | Run `supabase/07_proof_storage.sql` (step 3). Files must be under 10 MB. |

## Changing the app later

Ask Claude in this project, or edit files on github.com (pencil icon). The site re-publishes by itself.
