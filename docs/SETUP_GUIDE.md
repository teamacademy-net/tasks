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
- [ ] Step 3: Create the database (4 copy-pastes)
- [ ] Step 4: Copy 3 keys from Supabase
- [ ] Step 5: Choose and set up the e-mail sender
- [ ] Step 6: Store the keys in GitHub
- [ ] Step 7: Switch on the website
- [ ] Step 8: Supabase login settings
- [ ] Step 9: Create your own login, then let the team sign up
- [ ] Step 10: Test the reminder e-mails
- [ ] Step 11: Give the team their tasks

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

## Step 3. Create the database: 5 copy-pastes (10 minutes)

You'll copy four files from GitHub and paste each into Supabase's SQL Editor. "SQL" is just the language the database understands; you don't need to read it.

**How to copy a file from GitHub:** open the file → top-right of the file there's a 📍 **Copy raw file** icon (two overlapping squares) → click it.

**How to run it in Supabase:** left sidebar 📍 **SQL Editor** → 📍 **+ New query** (or **New SQL snippet**) → click in the big empty box → paste (Ctrl+V, or Cmd+V on Mac) → 📍 **Run** (bottom right, or Ctrl+Enter).

Run these **in this order**, each in a new query:

| # | File in the repo | What it does | Success looks like |
|---|---|---|---|
| 1 | `supabase/01_schema.sql` | Creates all the tables and the security rules | *Success. No rows returned* |
| 2 | `supabase/02_reference_data.sql` | Adds the 3 business areas, their categories, the 11 product stages and your 13 team members. **No tasks.** | *Success. No rows returned* |
| 3 | `supabase/03_team_emails.sql` | Only **your own** e-mail is needed: replace `dinesh@example.com` with your real address, leave every other line as it is, and click Run. (Do this in Supabase only. Never type real addresses into the GitHub copy, which is public.) Your team add their own e-mails when they sign up in step 9. | A small table showing your e-mail |
| 4 | `supabase/04_catalogue_research.sql` | Optional website research for the Academy product tracker, which is currently switched off. Harmless to run or skip. | *Success. No rows returned* |
| 5 | `supabase/05_signup_approvals.sql` | Lets team members create their own login, which you then approve. **Already set up before 9 Dec? Run just this one file.** | *Success. No rows returned* |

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
| `APP_URL` | `https://teamacademy-net.github.io/command-centre/` |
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
5. Open `https://teamacademy-net.github.io/command-centre/`.

**You'll know it worked when** you see the Command Centre sign-in page.

**If it goes wrong**
- *The page says "Almost there, not connected"*: a key name in step 6 is misspelt. Fix it, then run **Deploy site** again.
- *Red ❌ on the run*: click it, then click the red step, and paste the error into this thread.

From now on the site re-publishes by itself whenever the code changes.

---

## Step 8. Supabase login settings (5 minutes)

In Supabase, left sidebar 📍 **Authentication**:

1. 📍 **URL Configuration** → **Site URL**: `https://teamacademy-net.github.io/command-centre/` → 📍 **Save**. Under **Redirect URLs** → 📍 **Add URL** → same address → 📍 **Save URLs**.
2. 📍 **Sign In / Providers**: keep **Allow new users to sign up** **ON**. Then open **Email** and turn 📍 **Confirm email** **OFF** → **Save**.
   This is safe: anyone who signs up sees nothing until **you approve them** in the app (step 9).
3. *(Recommended)* 📍 **Emails** → **SMTP Settings** → turn on **Enable custom SMTP**, and fill in the same sender as step 5:
   - Gmail: host `smtp.gmail.com`, port `465`, username = Gmail address, password = 16-letter app password
   - Brevo: host `smtp-relay.brevo.com`, port `587`, username = Brevo login, password = SMTP key
   - Sender e-mail = your sending address, sender name `Command Centre` → **Save**

   This makes "Forgot password" and "E-mail me a sign-in link" reliable. Supabase's built-in mail only sends a handful of e-mails an hour.

---

## Step 9. Create your own login, then let the team sign up

**Your own login (once, 2 minutes)**
1. Supabase → 📍 **Authentication** → 📍 **Users** → 📍 **Add user** → **Create new user**.
2. **E-mail**: the address you put on the Dinesh line in step 3. **Password**: one you choose. Tick 📍 **Auto Confirm User** → 📍 **Create user**.
3. Open the app and sign in. You'll see **Overview, Team tasks, My tasks, More**.

**Your team (no e-mail collecting, no Supabase for you)**
1. Send everyone the app link: `https://teamacademy-net.github.io/command-centre/`
2. They tap **New here? Create my account**, type their name, e-mail and a password of their choice.
3. They see "Almost in! Dinesh needs to approve your account".
4. You open **More → Team**. Under **🙋 Waiting for approval** you'll see their name. Pick who they are from the list (or "A new team member") and the role (normally **Member**) → 📍 **Approve**.
5. They tap **Check again** and they're in.

**What each person sees**
- **Team member**: one screen, **My tasks**, with only their own tasks. Each task has one big button: **▶ Start**, then **✓ Mark done**. Tapping a task shows your notes and a box to send you a message. Nothing else to learn.
- **You (Admin)**: **Overview** (the big picture), **Team tasks** (assign and watch everyone's work), **My tasks** (your own), **More** (team, import, templates). Each person updates their own task status; you assign, change deadlines, reassign and read their messages.
- **Viewer** (optional role): sees everything, can't change anything.

**Add the app to the phone's home screen**: iPhone: Safari → Share → **Add to Home Screen**. Android: Chrome → ⋮ → **Add to Home screen**.

---

## Step 10. Test the reminder e-mails (5 minutes)

1. GitHub repo → 📍 **Actions** → left list 📍 **Reminders & digest** → 📍 **Run workflow**.
2. **Mode**: `daily`. Tick 📍 **Dry run** (this only *pretends* to send) → 📍 **Run workflow**.
3. When it's green, click the run → **notify** → **Send reminders / digest**. The log lists each e-mail it *would* send. With no tasks yet it will say there's nothing to send, which is correct.
4. Once you've added a test task due tomorrow, run it again **without** Dry run and check your inbox. Try **Mode: digest** too.

It then runs by itself: **daily at 07:00 Qatar time** (reminders and escalations) and **Sundays at 08:00 Qatar time** (weekly digest). GitHub sometimes starts scheduled jobs 5 to 15 minutes late.

| When | Who gets an e-mail |
|---|---|
| 3 days before a task deadline | Owner |
| On the deadline day | Owner + admin |
| Day after a missed deadline | Owner + admin, and it turns red in the app |
| Overdue more than 3 days | Admin (daily escalation summary) |
| Sunday 08:00 | Admin: weekly digest per business area |

---

## Step 11. Give the team their tasks

**One at a time:** tap the **＋** button → title, owner, deadline, priority, any notes for them → **Create task**. It appears instantly on their **My tasks** screen.

**Many at once (Excel):**
1. **More → Import & export** → Import **Tasks** → 📍 **⇩ Blank template** (or start from a file Claude made for you).
2. One row per task: **Domain** (`Team Academy`, `Team Solutions` or `RRF`), **Task**, **Owner** (their name exactly as on **More → Team**), **Deadline** (e.g. `31/01/2027`), **Priority** (`P1`, `P2`, `P3`). Optional: **Notes**, **Repeats** (`Weekly`/`Monthly`).
3. Upload. The preview flags any problem row before anything is saved → 📍 **Import**.

You can mix both, any time. To change a task later, tap it in **Team tasks**.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Site says *Almost there, not connected* | `SUPABASE_URL` or `SUPABASE_ANON_KEY` missing or misspelt → fix → re-run **Deploy site**. |
| Someone is stuck on "Almost in!" | Approve them under **More → Team → Waiting for approval**, then they tap **Check again**. |
| A member sees no tasks | Nothing is assigned to them yet, or they were linked to the wrong name when approved. Check **Team tasks** with the owner filter. |
| Reminder run shows red ❌ | Open the run log. *Missing secret* → add it. *Invalid login* → wrong app password or SMTP key. |
| No reminders after a long break | GitHub pauses schedules after 60 days of no changes. The job makes a tiny automatic update to prevent this. If it happens: **Actions → Reminders & digest → Enable workflow**. |
| Supabase project paused | Free projects pause after about a week of no use; the daily job counts as use. If paused: Supabase dashboard → **Restore project**. |
| Dates show in US format | The date picker follows your phone's region setting. Dates are stored correctly either way. |

## Changing the app later

Ask Claude in this project, or edit files on github.com (pencil icon). The site re-publishes by itself.
