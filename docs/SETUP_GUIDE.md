# Command Centre – setup guide (no coding needed)

Allow about **45–60 minutes** the first time. You only do this once.
Every step says exactly where to click. 📍 marks the button or menu you need.

**What you need**

- Your GitHub account (`teamacademy-net`). The code is already in the repository **command-centre**.
- A free **Supabase** account (the database and logins).
- One e-mail account to send reminders from: a **Gmail / Google Workspace** address, or a free **Brevo** account (see step 7).

**What it costs:** QAR 0. Everything below uses free plans (limits are listed in [ASSUMPTIONS.md](ASSUMPTIONS.md)).

---

## Step 1 – Make the repository public (needed for free GitHub Pages)

GitHub only hosts a website from a **public** repository on the free plan. This is safe: the code has no passwords in it. The database decides who sees what, and the secret keys live in GitHub Secrets, which are never shown publicly.

1. Open `https://github.com/teamacademy-net/command-centre`.
2. 📍 **Settings** (top bar of the repository) → scroll to the bottom → **Danger Zone** → **Change repository visibility** → **Change to public** → confirm.

> Want it to stay private? That needs GitHub Pro (about USD 4 a month). Everything else stays the same.

---

## Step 2 – Create the Supabase project

1. Go to `https://supabase.com` → 📍 **Start your project** → **Continue with GitHub**.
2. 📍 **New project**
   - Organization: your personal one (Free plan)
   - Name: `command-centre`
   - Database password: click **Generate a password** and save it in your password manager (you will rarely need it)
   - Region: **South Asia (Mumbai)** – closest to both Doha and Tamil Nadu
3. 📍 **Create new project**. Wait 1–2 minutes until the dashboard appears.

---

## Step 3 – Create the database tables (3 copy-paste steps)

In Supabase, left sidebar 📍 **SQL Editor** → **New query**.

1. Open [`supabase/01_schema.sql`](../supabase/01_schema.sql) on GitHub → click the **Copy raw file** icon (two squares, top-right of the file) → paste into the SQL editor → 📍 **Run**. You should see *Success. No rows returned*.
2. New query → copy [`supabase/02_reference_data.sql`](../supabase/02_reference_data.sql) → paste → **Run**. This adds the 3 domains, their categories, the 7 pipeline stages and your 13 team members (no tasks).
3. New query → copy [`supabase/03_team_emails.sql`](../supabase/03_team_emails.sql) → paste → **replace each `name@example.com` with the real address** (at minimum your own, on the Dinesh line) → **Run**. The table at the bottom shows who now has an e-mail.

> You can add or change e-mails and roles later inside the app: **More → Team**.

---

## Step 4 – Copy the 3 keys from Supabase

📍 **Project Settings** (gear icon, bottom of left sidebar):

| What | Where in Supabase | Looks like |
|---|---|---|
| **Project URL** | 📍 **Data API** (or the green **Connect** button at the top of the dashboard) | `https://abcdxyz.supabase.co` |
| **Public key** | 📍 **API Keys** → *Publishable key* (or the **anon / public** key on the *Legacy API keys* tab) | `sb_publishable_…` or `eyJ…` |
| **Secret key** | 📍 **API Keys** → *Secret keys* → **Reveal** (or **service_role** on the *Legacy* tab) | `sb_secret_…` or `eyJ…` |

⚠️ The **secret key** can read and change everything. Only paste it into GitHub Secrets (next step). Never put it in a message or a file.

---

## Step 5 – Add the keys to GitHub Secrets

Repository → 📍 **Settings** → **Secrets and variables** → **Actions**.

**Secrets** tab → 📍 **New repository secret** for each:

| Name | Value |
|---|---|
| `SUPABASE_URL` | the Project URL |
| `SUPABASE_ANON_KEY` | the public (publishable / anon) key |
| `SUPABASE_SERVICE_KEY` | the secret (service_role) key |
| `SMTP_USER` | the e-mail login that sends reminders (step 7) |
| `SMTP_PASS` | its app password / SMTP key (step 7) |

**Variables** tab → 📍 **New repository variable**:

| Name | Value |
|---|---|
| `APP_URL` | `https://teamacademy-net.github.io/command-centre/` |
| `MAIL_FROM` | e.g. `Command Centre <you@gmail.com>` (must be the sending address) |
| `SMTP_HOST`, `SMTP_PORT` | only if you use Brevo (step 7). Not needed for Gmail. |

---

## Step 6 – Switch on GitHub Pages and publish

1. Repository → 📍 **Settings** → **Pages** → *Build and deployment* → **Source: GitHub Actions**.
2. 📍 **Actions** tab (top bar) → if asked, click **I understand my workflows, go ahead and enable them**.
3. Left list 📍 **Deploy site** → **Run workflow** → **Run workflow**. Wait for the green tick (about 1 minute).
4. Open `https://teamacademy-net.github.io/command-centre/`. You should see the sign-in page.

Every time the code changes, the site re-publishes by itself.

---

## Step 7 – Set up the e-mail sender (pick one)

**Option A – Gmail or Google Workspace (simplest)**
1. Sign in to the Google account that should send reminders → `https://myaccount.google.com/security`.
2. Turn on **2-Step Verification** if it is off.
3. Search for 📍 **App passwords** (top search box) → name it `Command Centre` → **Create** → copy the 16-letter password.
4. In GitHub Secrets: `SMTP_USER` = that Gmail address, `SMTP_PASS` = the 16 letters (no spaces).
   Limit: about 500 e-mails a day, which is plenty.

**Option B – Brevo (if your mail is Microsoft 365 / Outlook, where SMTP is often blocked)**
1. Sign up free at `https://www.brevo.com` (300 e-mails a day free).
2. 📍 **Senders, Domains & Dedicated IPs** → add and verify the sender address (e.g. `reminders@teamacademy.net`).
3. 📍 **SMTP & API** → **SMTP** tab → **Generate a new SMTP key**.
4. In GitHub: Secrets `SMTP_USER` = the *Login* shown on that page, `SMTP_PASS` = the SMTP key.
   Variables `SMTP_HOST` = `smtp-relay.brevo.com`, `SMTP_PORT` = `587`, `MAIL_FROM` = your verified sender.

---

## Step 8 – Supabase login settings

In Supabase → 📍 **Authentication**:

1. 📍 **URL Configuration** → **Site URL** = `https://teamacademy-net.github.io/command-centre/` → **Save**. Under **Redirect URLs** → **Add URL** → the same address → **Save**.
2. 📍 **Sign In / Providers** (or **Providers**) → **Email**: keep it enabled. Turn **Allow new users to sign up** **off**, so only people you add can get in.
3. *(Recommended)* 📍 **Emails** → **SMTP Settings** → **Enable custom SMTP** → enter the same sender as step 7 (Gmail: host `smtp.gmail.com`, port `465`; Brevo: `smtp-relay.brevo.com`, `587`). This makes "Forgot password" and "Email me a sign-in link" work for everyone. Without it, Supabase's built-in e-mail only reaches a few addresses an hour.

---

## Step 9 – Create logins for you and your team

For each person (start with yourself):

1. Supabase → 📍 **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter **the same e-mail you put in step 3**, a temporary password, tick **Auto Confirm User** → **Create user**.
3. Send them the link and their temporary password. They sign in and change it under **More → My account**.

The app links each login to the team member with the same e-mail automatically. Someone whose e-mail is not on the team list can sign in but sees nothing.

**Put it on your phone's home screen:** iPhone: open the link in Safari → **Share** → **Add to Home Screen**. Android: Chrome → **⋮** → **Add to Home screen** / **Install app**.

**Roles** (change under **More → Team**): **Admin** sees and edits everything · **Member** sees and edits only the tasks and products they own or created · **Viewer** sees everything, read-only. External owners (Mullai, John Val) can own tasks without ever logging in. They still get reminder e-mails if they have an address.

---

## Step 10 – Test the reminders

1. GitHub → 📍 **Actions** → **Reminders & digest** → **Run workflow** → Mode **daily**, tick **Dry run** → **Run workflow**.
2. Open the run → **notify** → **Send reminders / digest**. The log shows each e-mail it *would* send.
3. Run it again **without** Dry run to send for real. Try Mode **digest** too.

From now on it runs by itself: **every day at 07:00 Qatar time** (reminders and escalations) and **every Sunday at 08:00 Qatar time** (weekly digest). GitHub sometimes starts scheduled jobs 5–15 minutes late.

| When | Who gets an e-mail |
|---|---|
| 3 days before a deadline | Owner |
| On the deadline day | Owner + admin |
| The day after a missed deadline | Owner + admin (once), and it shows red in the app |
| Overdue more than 3 days | Admin, in a daily escalation summary |
| Sunday 08:00 | Admin: weekly digest per domain (done, overdue, due next week) plus Academy progress |
| Academy product | Owner + admin when the target launch date or next-action date is missed, or it sits in one stage for more than 14 days |

---

## Step 11 – Load your pending tasks

1. App → **More → Import & export** → Import: **Tasks** → **⇩ Blank template** (or use [`seed/tasks_template.csv`](../seed/tasks_template.csv)).
2. Fill one row per task: `Domain | Category | Task | Owner | Deadline | Priority` (other columns are optional).
   - Domain: `Team Academy`, `Team Solutions` or `RRF`
   - Owner: a team member's name exactly as in **More → Team**
   - Deadline: `2027-01-31`, `31/01/2027` or `31-Jan-2027`
   - Priority: `P1`/`P2`/`P3` (or High/Medium/Low)
3. Upload the file. The preview flags any row with a problem before anything is saved → **Import**.

Academy products load the same way (choose e.g. **Academy: Courses**). The column names of your own Excel sheet are matched automatically. Columns the app doesn't know are kept and shown under *Other imported fields*.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Site says *Almost there – not connected* | Secrets `SUPABASE_URL` / `SUPABASE_ANON_KEY` missing or misspelt → fix them → re-run **Deploy site**. |
| *"This email is not on the team list"* | The login e-mail doesn't match **More → Team** (or 03_team_emails.sql). Fix the e-mail; the person signs in again. |
| Member sees no tasks | Correct: members only see tasks they own or created. |
| Reminder run is red ❌ | Open the run log. *Missing secret* → add it. *Invalid login* → wrong app password / SMTP key. |
| No reminders after a long holiday | GitHub pauses schedules after 60 days without changes. The job adds a tiny monthly commit to prevent this. If it ever happens: **Actions → Reminders & digest → Enable workflow**. |
| Supabase project paused | Free projects pause after about a week with no use. The daily job counts as use. If paused: Supabase dashboard → **Restore project**. |
| Date picker shows US format | It follows the phone's language/region settings. Data is stored correctly either way. |

## Updating the app later

Edit files on github.com (pencil icon) or ask Claude. **Deploy site** runs again by itself. To add columns from your Excel template, add them to `TEMPLATE_FIELDS` in [`app/js/trackers.js`](../app/js/trackers.js). The comments at the top of that file show how.
