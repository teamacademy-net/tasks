#!/usr/bin/env node
// Monday reminders and the Sunday summary. Run by .github/workflows/reminders.yml every day at 07:00 Qatar;
// on other days it only checks the database (keeps the free Supabase project awake).
//
// Environment (GitHub Secrets / Variables):
//   SUPABASE_URL, SUPABASE_SERVICE_KEY   – database (service key bypasses row-level security; keep it secret)
//   MAIL_PROVIDER  smtp | brevo | resend  (default smtp)
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS     – for smtp (e.g. Gmail app password, Brevo SMTP)
//   BREVO_API_KEY / RESEND_API_KEY                 – for the HTTP providers
//   MAIL_FROM      e.g. "Command Centre <reminders@yourdomain.com>"
//   APP_URL        link to the web app, e.g. https://<user>.github.io/command-centre/
//   DIGEST_EXTRA_TO  optional comma-separated extra recipients for the Sunday digest
//   MODE           monday | summary | ping | auto (auto: Monday → monday, Sunday → summary, else ping)
//   DRY_RUN=1      print the e-mails instead of sending them
import { planMonday, planSummary, addDays } from './lib/plan.mjs';

const TZ = 'Asia/Qatar';
const env = process.env;
const DRY = env.DRY_RUN === '1' || env.DRY_RUN === 'true';
const APP_URL = env.APP_URL || '';

function todayIn(tz, date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}

// ---------------------------------------------------------------- database (Supabase REST)
function headers(extra = {}) {
  const k = env.SUPABASE_SERVICE_KEY;
  const h = { apikey: k, 'Content-Type': 'application/json', ...extra };
  if (k.startsWith('eyJ')) h.Authorization = `Bearer ${k}`; // legacy JWT keys
  return h;
}
async function select(table, query = '') {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/${table}?select=*${query}`, { headers: headers() });
  if (!res.ok) throw new Error(`Reading ${table} failed: ${res.status} ${await res.text()}`);
  return res.json();
}
async function insertLog(rows) {
  if (!rows.length) return;
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/notification_log?on_conflict=entity_type,entity_id,kind,ref_date`, {
    method: 'POST', headers: headers({ Prefer: 'resolution=ignore-duplicates,return=minimal' }), body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`Writing notification_log failed: ${res.status} ${await res.text()}`);
}

// ---------------------------------------------------------------- e-mail
const escH = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wrap = (title, inner) => `<!doctype html><html><body style="margin:0;background:#F4F7FA;font-family:Segoe UI,Arial,sans-serif;color:#17293B">
  <div style="max-width:640px;margin:0 auto;padding:16px">
  <div style="background:#12355B;color:#fff;padding:16px 20px;border-radius:12px 12px 0 0"><b style="font-size:18px">Command Centre</b><div style="color:#9FE3E3;font-size:13px">${escH(title)}</div></div>
  <div style="background:#fff;padding:8px 20px 20px;border-radius:0 0 12px 12px">${inner}
  ${APP_URL ? `<p style="margin-top:22px"><a href="${escH(APP_URL)}" style="background:#0FA3A3;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Open Command Centre</a></p>` : ''}
  </div><p style="color:#8795A1;font-size:11px;text-align:center">Sent automatically by Command Centre.</p></div></body></html>`;

function dailyHtml(e) {
  return wrap(`Hi ${e.name}, a quick Monday check`, e.sections.map(s => `
    <h3 style="color:#12355B;font-size:15px;margin:18px 0 6px">${escH(s.title)}</h3>
    <ul style="padding-left:18px;margin:0">${s.lines.map(l => `<li style="margin:4px 0">${escH(l)}</li>`).join('')}</ul>`).join(''));
}
function dailyText(e) { return e.sections.map(s => `${s.title}\n${s.lines.map(l => ' - ' + l).join('\n')}`).join('\n\n') + (APP_URL ? `\n\n${APP_URL}` : ''); }
function digestHtml(d) {
  return wrap(d.subject, d.sections.map(s => `
    <h2 style="font-size:16px;margin:20px 0 4px;padding-left:10px;border-left:5px solid ${escH(s.color)};color:#12355B">${escH(s.title)}</h2>
    ${s.summary ? `<div style="color:#66768A;font-size:13px">${escH(s.summary)}</div>` : ''}
    ${s.groups.map(g => `<div style="margin-top:8px"><b style="font-size:13px">${escH(g.title)}</b>${g.lines.length ? `<ul style="padding-left:18px;margin:4px 0">${g.lines.slice(0, 25).map(l => `<li>${escH(l)}</li>`).join('')}${g.lines.length > 25 ? `<li>… and ${g.lines.length - 25} more</li>` : ''}</ul>` : '<div style="color:#8795A1;font-size:13px">None</div>'}</div>`).join('')}`).join(''));
}
function digestText(d) { return d.sections.map(s => `== ${s.title} ==\n${s.summary}\n` + s.groups.map(g => `${g.title}\n${g.lines.map(l => ' - ' + l).join('\n') || ' (none)'}`).join('\n')).join('\n\n'); }

let transporter;
async function send({ to, subject, html, text }) {
  if (DRY) { console.log(`\n--- DRY RUN: to ${to}\nSubject: ${subject}\n${text}\n`); return; }
  const provider = (env.MAIL_PROVIDER || 'smtp').toLowerCase();
  const from = env.MAIL_FROM || env.SMTP_USER;
  if (provider === 'brevo') {
    const m = from.match(/^(.*)<(.+)>$/);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST', headers: { 'api-key': env.BREVO_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ sender: m ? { name: m[1].trim().replace(/"/g, ''), email: m[2] } : { email: from }, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
    });
    if (!res.ok) throw new Error(`Brevo: ${res.status} ${await res.text()}`);
  } else if (provider === 'resend') {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });
    if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`);
  } else {
    if (!transporter) {
      const nodemailer = (await import('nodemailer')).default;
      const port = Number(env.SMTP_PORT || 465);
      transporter = nodemailer.createTransport({ host: env.SMTP_HOST || 'smtp.gmail.com', port, secure: port === 465, auth: { user: env.SMTP_USER, pass: env.SMTP_PASS } });
    }
    await transporter.sendMail({ from, to, subject, html, text });
  }
}

// ---------------------------------------------------------------- main
async function main() {
  for (const k of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY']) if (!env[k]) throw new Error(`Missing secret ${k}`);
  const now = new Date();
  const today = env.TODAY || todayIn(TZ, now);
  let mode = (env.MODE || 'auto').toLowerCase();
  if (mode === 'auto') {
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(now);
    mode = weekday === 'Mon' ? 'monday' : weekday === 'Sun' ? 'summary' : 'ping';
  }
  console.log(`Mode: ${mode} · today (Qatar): ${today} · dry run: ${DRY}`);

  const since = addDays(today, -8);
  const [people, tasks, dailyItems, dailyChecks, leaveDays] = await Promise.all([
    select('people', '&order=name'), select('tasks', '&limit=20000'),
    select('daily_items', '&limit=5000'), select('daily_checks', `&day=gte.${since}&limit=50000`), select('leave_days', `&day=gte.${since}&limit=5000`),
  ]);
  // "ping" runs on the other days only to keep the free Supabase project awake.
  if (mode === 'ping') { console.log(`Database reachable: ${people.length} people, ${tasks.length} tasks. No e-mails today.`); return; }
  let failures = 0;

  if (mode === 'summary') {
    const d = planSummary({ people, tasks, dailyItems, dailyChecks, leaveDays }, today);
    const to = new Set(people.filter(p => p.role === 'admin' && p.active !== false && p.email).map(p => p.email));
    (env.DIGEST_EXTRA_TO || '').split(',').map(s => s.trim()).filter(Boolean).forEach(x => to.add(x));
    if (!to.size) console.warn('No admin e-mail address set – summary not sent.');
    for (const addr of to) {
      try { await send({ to: addr, subject: d.subject, html: digestHtml(d), text: digestText(d) }); console.log(`Summary sent to ${addr}`); }
      catch (err) { failures++; console.error(`Summary to ${addr} failed: ${err.message}`); }
    }
  } else {
    const plan = planMonday({ people, tasks }, today);
    console.log(`${plan.count} open task(s) need attention; ${plan.emails.length} e-mail(s) to send.`);
    for (const e of plan.emails) {
      try { await send({ to: e.to, subject: e.subject, html: dailyHtml(e), text: dailyText(e) }); console.log(`Sent to ${e.name}`); }
      catch (err) { failures++; console.error(`E-mail to ${e.name} failed: ${err.message}`); }
    }
  }
  if (failures) { console.error(`${failures} e-mail(s) failed.`); process.exit(1); }
}

main().catch(err => { console.error(err.message); process.exit(1); });
