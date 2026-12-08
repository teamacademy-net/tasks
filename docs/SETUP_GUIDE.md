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
- [ ] Step 9: Create logins for you and the team
- [ ] Step 10: Test the reminder e-mails
- [ ] Step 11: Review the researched Team Academy products
- [ ] Later: Load your pending tasks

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

## Step 3. Create the database: 4 copy-pastes (10 minutes)

You'll copy four files from GitHub and paste each into Supabase's SQL Editor. "SQL" is just the language the database understands; you don't need to read it.

**How to copy a file from GitHub:** open the file → top-right of the file there's a 📍 **Copy raw file** icon (two overlapping squares) → click it.

**How to run it in Supabase:** left sidebar 📍 **SQL Editor** → 📍 **+ New query** (or **New SQL snippet**) → click in the big empty box → paste (Ctrl+V, or Cmd+V on Mac) → 📍 **Run** (bottom right, or Ctrl+Enter).

Run these **in this order**, each in a new query:

| # | File in the repo | What it does | Success looks like |
|---|---|---|---|
| 1 | `supabase/01_schema.sql` | Creates all the tables and the security rules | *Success. No rows returned* |
| 2 | `supabase/02_reference_data.sql` | Adds the 3 business areas, their categories, the 11 product stages and your 13 team members. **No tasks.** | *Success. No rows returned* |
| 3 | `supabase/03_team_emails.sql` | Adds each person's e-mail. **Before you click Run**, replace every `name@example.com` with the person's real address. At minimum fill in **your own** (on the Dinesh line). Lines you leave as example.com are skipped. | A small table listing who has an e-mail |
| 4 | `supabase/04_catalogue_research.sql` | Puts the 46 products found on teamacademy.net into a **review queue**. They do **not** appear in your trackers until you approve them (step 11). | *Success. No rows returned* |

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
2. 📍 **Sign In / Providers** → **Email** stays **enabled**. Turn 📍 **Allow new users to sign up** **OFF**, so only people you add can get in → **Save**.
3. *(Recommended)* 📍 **Emails** → **SMTP Settings** → turn on **Enable custom SMTP**, and fill in the same sender as step 5:
   - Gmail: host `smtp.gmail.com`, port `465`, username = Gmail address, password = 16-letter app password
   - Brevo: host `smtp-relay.brevo.com`, port `587`, username = Brevo login, password = SMTP key
   - Sender e-mail = your sending address, sender name `Command Centre` → **Save**

   This makes "Forgot password" and "E-mail me a sign-in link" reliable. Supabase's built-in mail only sends a handful of e-mails an hour.

---

## Step 9. Create logins for you and the team (2 minutes per person)

Start with yourself.

1. Supabase → 📍 **Authentication** → 📍 **Users** → 📍 **Add user** → **Create new user**.
2. **E-mail**: the same address you used in step 3. **Password**: a temporary one. Tick 📍 **Auto Confirm User** → 📍 **Create user**.
3. Open the app link, sign in, then go to **More → My account** and change the password.
4. For team members, send them the link and their temporary password yourself (WhatsApp or e-mail).

**You'll know it worked when** you sign in and see *Admin* on **More → My account**, and the Home page shows the three business areas.

**If it goes wrong**: *"This email is not on the team list"* means the login e-mail and the team e-mail don't match. Fix it under **More → Team** (or rerun step 3), then sign in again.

**Add the app to your phone's home screen**
- iPhone: open the link in **Safari** → 📍 Share button → **Add to Home Screen**.
- Android: open in **Chrome** → 📍 **⋮** → **Add to Home screen** (or **Install app**).

**Roles** (change under **More → Team**)
- **Admin**: sees and edits everything (you).
- **Member**: sees and updates only the tasks and products they own or created, plus product stages assigned to them.
- **Viewer**: sees everything, can't change anything.
- Mullai and John Val can own tasks without ever logging in. They still get reminder e-mails if they have an address.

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
| Product stage due in 3 days / today | The person assigned to that stage |
| Product stage overdue | Stage assignee + product owner + admin |
| Product misses target launch date or next action, or sits in one stage over 14 days | Product owner + admin |
| Sunday 08:00 | Admin: weekly digest per business area plus Academy progress |

---

## Step 11. Review the researched Team Academy products (20 to 30 minutes, any time)

Claude read teamacademy.net on 8 Dec 2026 and found **27 courses, 12 master programs and 7 certifications**. They're waiting in a review queue; **nothing is in your trackers yet**.

1. App → 📍 **Academy** → 📍 **🔎 Review research** tab (only admins see it). The number on the tab is how many are waiting.
2. Each card shows what the website says: name, category, price as published, duration, modules, description and the page link. Empty boxes mean the website didn't publish that detail. Claude has **not** guessed any of them.
3. Look out for the yellow **⚑ flags**: products listed in several website sections, possible duplicates, prices shown in different currencies, or pages that name an exam (you may want those under Certifications).
4. For each card:
   - fix anything wrong → 📍 **Save edits**
   - change **Tracker** if it belongs elsewhere (e.g. Course → Certification)
   - 📍 **Approve → add to tracker** creates the product with the 11 standard stages
   - 📍 **Reject** if you don't want to track it (you can bring it back later with **Back to pending**)
5. Happy with a whole group? 📍 **Approve all pending** at the top of that group.

**Good to know**
- Approving **never** changes or deletes a product you already have. If a product with the same web address already exists, approval just links to it.
- When the website is re-checked in future, new finds join the queue and existing products are left alone.
- **Exam Simulators** starts empty: the website doesn't sell any publicly (Exam Labs sits behind the TalentLMS login). Add them yourself with the **+** button.
- To change the 11 standard stages for **new** products: **Academy → ⚙ Stages**. To change one product's stages: open the product → **Pipeline**.

---

## Later: Load your pending tasks

When you're ready:
1. App → **More → Import & export** → Import **Tasks** → 📍 **⇩ Blank template**.
2. Fill one row per task: **Domain** (`Team Academy`, `Team Solutions` or `RRF`), **Category**, **Task**, **Owner** (name exactly as on **More → Team**), **Deadline** (e.g. `31/01/2027`), **Priority** (`P1`, `P2`, `P3`). Other columns are optional.
3. Upload it. The preview flags any row with a problem before anything is saved → 📍 **Import**.

Or just send the list in this thread and Claude will turn it into the file.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Site says *Almost there, not connected* | `SUPABASE_URL` or `SUPABASE_ANON_KEY` missing or misspelt → fix → re-run **Deploy site**. |
| *"This email is not on the team list"* | The login e-mail doesn't match **More → Team**. Fix the e-mail; sign in again. |
| A member sees no tasks | Correct: members only see what they own or created. |
| Reminder run shows red ❌ | Open the run log. *Missing secret* → add it. *Invalid login* → wrong app password or SMTP key. |
| No reminders after a long break | GitHub pauses schedules after 60 days of no changes. The job makes a tiny automatic update to prevent this. If it happens: **Actions → Reminders & digest → Enable workflow**. |
| Supabase project paused | Free projects pause after about a week of no use; the daily job counts as use. If paused: Supabase dashboard → **Restore project**. |
| Dates show in US format | The date picker follows your phone's region setting. Dates are stored correctly either way. |

## Changing the app later

Ask Claude in this project, or edit files on github.com (pencil icon). The site re-publishes by itself.
