#!/usr/bin/env node
// Daily reminders / escalations and the Sunday digest. Run by .github/workflows/reminders.yml.
//
// Environment (GitHub Secrets / Variables):
//   SUPABASE_URL, SUPABASE_SERVICE_KEY   – database (service key bypasses row-level security; keep it secret)
//   MAIL_PROVIDER  smtp | brevo | resend  (default smtp)
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS     – for smtp (e.g. Gmail app password, Brevo SMTP)
//   BREVO_API_KEY / RESEND_API_KEY                 – for the HTTP providers
//   MAIL_FROM      e.g. "Command Centre <reminders@yourdomain.com>"
//   APP_URL        link to the web app, e.g. https://<user>.github.io/command-centre/
//   DIGEST_EXTRA_TO  optional comma-separated extra recipients for the Sunday digest
//   MODE           daily | digest | auto (auto = digest on Sunday 08:00 run, else daily)
//   DRY_RUN=1      print the e-mails instead of sending them
import { planDaily, planDigest } from './lib/plan.mjs';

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
  </div><p style="color:#8795A1;font-size:11px;text-align:center">Sent automatically every day at 07:00 Qatar time.</p></div></body></html>`;

function dailyHtml(e) {
  return wrap(`Hi ${e.name}, here is what needs attention`, e.sections.map(s => `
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
    const hour = Number(new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(now));
    mode = env.SCHEDULE === '0 5 * * 0' || (weekday === 'Sun' && hour >= 8) ? 'digest' : 'daily';
  }
  console.log(`Mode: ${mode} · today (Qatar): ${today} · dry run: ${DRY}`);

  const [people, domains, tasks, products, stages] = await Promise.all([
    select('people', '&order=name'), select('domains', '&order=sort'), select('tasks', '&limit=10000'),
    select('products', '&archived=eq.false&limit=10000'), select('product_stages', '&order=sort&limit=50000'),
  ]);
  // Academy product tracker is off unless ACADEMY=1 (decision 9 Dec 2026).
  if (process.env.ACADEMY !== '1') products.length = 0;
  for (const p of products) p.stages = stages.filter(s => s.product_id === p.id);
  const data = { people, domains, tasks, products };
  let failures = 0;

  if (mode === 'digest') {
    const d = planDigest(data, today);
    const to = new Set(people.filter(p => p.role === 'admin' && p.active !== false && p.email).map(p => p.email));
    (env.DIGEST_EXTRA_TO || '').split(',').map(s => s.trim()).filter(Boolean).forEach(x => to.add(x));
    if (!to.size) console.warn('No admin e-mail address set – digest not sent.');
    for (const addr of to) {
      try { await send({ to: addr, subject: d.subject, html: digestHtml(d), text: digestText(d) }); console.log(`Digest sent to ${addr}`); }
      catch (err) { failures++; console.error(`Digest to ${addr} failed: ${err.message}`); }
    }
  } else {
    const sinceLog = new Date(Date.now() - 120 * 86400000).toISOString();
    const log = await select('notification_log', `&sent_at=gte.${sinceLog}&limit=50000`);
    data.sentKeys = new Set(log.map(r => `${r.entity_type}|${r.entity_id}|${r.kind}|${r.ref_date}`));
    const plan = planDaily(data, today);
    console.log(`${plan.emails.length} e-mail(s) to send; ${plan.logRows.length} new alert(s).`);
    const sentKeys = new Set();
    for (const e of plan.emails) {
      try { await send({ to: e.to, subject: e.subject, html: dailyHtml(e), text: dailyText(e) }); e.logKeys.forEach(k => sentKeys.add(k)); console.log(`Sent to ${e.name}`); }
      catch (err) { failures++; console.error(`E-mail to ${e.name} failed: ${err.message}`); }
    }
    if (!DRY) await insertLog(plan.logRows.filter(r => sentKeys.has(r._key)).map(({ _key, ...r }) => r));
  }
  if (failures) { console.error(`${failures} e-mail(s) failed.`); process.exit(1); }
}

main().catch(err => { console.error(err.message); process.exit(1); });
