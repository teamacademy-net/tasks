// Decides WHO gets WHICH e-mail. Pure functions (no network) so they can be unit-tested.
import { taskAlert, productAlerts, diffDays, ESCALATE_AFTER_DAYS } from '../../app/js/rules.js';

const SECTION_ORDER = [
  'overdue', 'due_today', 'due_in_3', 'academy', 'team_due_today', 'team_new_overdue', 'escalation', 'setup',
];
export const SECTION_TITLES = {
  overdue: '🔴 Overdue – please finish or update the deadline',
  due_today: '📅 Due today',
  due_in_3: '⏳ Due in 3 days',
  academy: '🎓 Team Academy product alerts',
  team_due_today: '📅 Team: due today',
  team_new_overdue: '🔴 Team: newly overdue',
  escalation: `🚨 Escalation: overdue more than ${ESCALATE_AFTER_DAYS} days`,
  setup: '⚙️ Setup',
};
export const TRACKER_LABEL = { course: 'Course', master_program: 'Master Program', certification: 'Certification', exam_simulator: 'Exam Simulator' };

const key = (type, id, kind, ref) => `${type}|${id}|${kind}|${ref}`;

/**
 * @param data { people, domains, tasks, products, sentKeys:Set<string> }
 * @returns { emails: [{ to, name, subject, sections: {title, lines[]}[], logKeys[] }], logRows: [] , skipped: [] }
 */
export function planDaily(data, today) {
  const { people, domains, tasks, products, sentKeys = new Set() } = data;
  const byId = Object.fromEntries(people.map(p => [p.id, p]));
  const dom = Object.fromEntries(domains.map(d => [d.id, d]));
  const admins = people.filter(p => p.role === 'admin' && p.active !== false);
  const box = new Map(); // personId -> { sectionKey -> lines[] , logKeys:Set }
  const add = (personId, section, line, logKey) => {
    if (!personId) return;
    if (!box.has(personId)) box.set(personId, { sections: {}, logKeys: new Set() });
    const b = box.get(personId);
    (b.sections[section] ||= []).push(line);
    if (logKey) b.logKeys.add(logKey);
  };
  const logRows = new Map();
  const owner = id => byId[id]?.name || 'Unassigned';
  const tLine = (t, extra) => `${t.title} — ${dom[t.domain_id]?.name || t.domain_id} · ${owner(t.owner_id)} · deadline ${t.deadline}${extra ? ' · ' + extra : ''} · ${t.priority}`;

  for (const t of tasks) {
    const a = taskAlert(t, today);
    if (!a) continue;
    const k = key('task', t.id, a.kind, a.ref_date);
    const fresh = !sentKeys.has(k);
    if (a.kind === 'due_in_3' && fresh) {
      add(t.owner_id, 'due_in_3', tLine(t), k);
    } else if (a.kind === 'due_today' && fresh) {
      add(t.owner_id, 'due_today', tLine(t), k);
      admins.filter(x => x.id !== t.owner_id).forEach(x => add(x.id, 'team_due_today', tLine(t), k));
    } else if (a.kind === 'overdue') {
      if (fresh) {
        add(t.owner_id, 'overdue', tLine(t, `${a.days} day(s) overdue`), k);
        admins.filter(x => x.id !== t.owner_id).forEach(x => add(x.id, 'team_new_overdue', tLine(t, `${a.days} day(s) overdue`), k));
      }
      if (a.escalate) admins.forEach(x => add(x.id, 'escalation', tLine(t, `${a.days} days overdue`)));
    }
    if (fresh) logRows.set(k, { entity_type: 'task', entity_id: t.id, kind: a.kind, ref_date: a.ref_date });
  }

  for (const p of products) {
    if (p.archived) continue;
    for (const a of productAlerts(p, today)) {
      const k = key('product', p.id, a.kind, a.ref_date);
      const kind = a.kind.split(':')[0];
      const who = a.assignee_id ? ` · stage owner ${owner(a.assignee_id)}` : '';
      const line = `${TRACKER_LABEL[p.tracker] || p.tracker}: ${p.name}${p.product_code ? ' (' + p.product_code + ')' : ''} · product owner ${owner(p.owner_id)}${who} · ${a.text}`;
      if (!sentKeys.has(k)) {
        const to = new Set();
        if (kind === 'stage_due_in_3' || kind === 'stage_due_today') to.add(a.assignee_id || p.owner_id);
        else if (kind === 'stage_overdue') { to.add(a.assignee_id); to.add(p.owner_id); admins.forEach(x => to.add(x.id)); }
        else if (['target_missed', 'next_action_missed', 'stuck'].includes(kind)) { to.add(p.owner_id); admins.forEach(x => to.add(x.id)); }
        else to.add(p.owner_id);
        if (!p.owner_id && !a.assignee_id) admins.forEach(x => to.add(x.id)); // unowned products go to the admin
        to.forEach(id => add(id, 'academy', line, k));
        logRows.set(k, { entity_type: 'product', entity_id: p.id, kind: a.kind, ref_date: a.ref_date });
      }
      if ((kind === 'target_missed' || kind === 'stage_overdue') && a.days > ESCALATE_AFTER_DAYS) admins.forEach(x => add(x.id, 'escalation', line));
    }
  }

  const emails = []; const skipped = [];
  for (const [pid, b] of box) {
    const p = byId[pid];
    if (!p || !p.email || p.active === false) { skipped.push(p?.name || pid); continue; }
    emails.push({ to: p.email, name: p.name, personId: pid, subject: '', sections: SECTION_ORDER.filter(s => b.sections[s]).map(s => ({ key: s, title: SECTION_TITLES[s], lines: b.sections[s] })), logKeys: [...b.logKeys] });
  }
  if (skipped.length) {
    for (const ad of admins) {
      let e = emails.find(x => x.personId === ad.id);
      if (!e && ad.email) { e = { to: ad.email, name: ad.name, personId: ad.id, sections: [], logKeys: [] }; emails.push(e); }
      if (e) e.sections.push({ key: 'setup', title: SECTION_TITLES.setup, lines: [`No email address for: ${[...new Set(skipped)].join(', ')}. Their reminders could not be sent — add emails under More → Team.`] });
    }
  }
  for (const e of emails) {
    const n = e.sections.filter(s => s.key !== 'setup').reduce((s, x) => s + x.lines.length, 0);
    const od = e.sections.filter(s => ['overdue', 'team_new_overdue', 'escalation'].includes(s.key)).reduce((s, x) => s + x.lines.length, 0);
    e.subject = `${od ? '🔴 ' : ''}Command Centre: ${n} item(s) need attention – ${today}`;
  }
  return { emails, logRows: [...logRows.entries()].map(([k, v]) => ({ ...v, _key: k })), skipped };
}

/** Sunday digest per domain: done last 7 days, overdue now, due next 7 days (+ Academy pipeline). */
export function planDigest(data, today) {
  const { people, domains, tasks, products } = data;
  const byId = Object.fromEntries(people.map(p => [p.id, p]));
  const owner = id => byId[id]?.name || 'Unassigned';
  const weekAgo = (() => { const d = new Date(today + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 7); return d.toISOString().slice(0, 10); })();
  const sections = [];
  for (const d of domains) {
    const ts = tasks.filter(t => t.domain_id === d.id);
    const done = ts.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) > weekAgo);
    const overdue = ts.filter(t => t.status !== 'Done' && t.deadline < today).sort((a, b) => a.deadline.localeCompare(b.deadline));
    const next = ts.filter(t => t.status !== 'Done' && t.deadline >= today && diffDays(today, t.deadline) <= 7).sort((a, b) => a.deadline.localeCompare(b.deadline));
    const open = ts.filter(t => t.status !== 'Done').length;
    sections.push({
      key: 'domain', color: d.color, title: d.name,
      summary: `${done.length} done this week · ${overdue.length} overdue · ${next.length} due next week · ${open} open in total`,
      groups: [
        { title: '✅ Done this week', lines: done.map(t => `${t.title} · ${owner(t.owner_id)}`) },
        { title: '🔴 Overdue', lines: overdue.map(t => `${t.title} · ${owner(t.owner_id)} · ${diffDays(t.deadline, today)} day(s) late`) },
        { title: '📅 Due next week', lines: next.map(t => `${t.title} · ${owner(t.owner_id)} · ${t.deadline}`) },
      ],
    });
  }
  const live = products.filter(p => !p.archived);
  if (live.length) {
    const groups = Object.entries(TRACKER_LABEL).map(([k, label]) => {
      const ps = live.filter(p => p.tracker === k);
      if (!ps.length) return null;
      const launched = ps.filter(p => p.pct_complete === 100).length;
      const alerts = ps.flatMap(p => productAlerts(p, today).filter(a => !a.kind.startsWith('stage_due')).map(a => `${p.name}: ${a.text}`));
      return { title: `${label}s: ${ps.length} total · ${launched} fully deployed · average ${Math.round(ps.reduce((s, p) => s + (p.pct_complete || 0), 0) / ps.length)}%`, lines: alerts };
    }).filter(Boolean);
    sections.push({ key: 'academy', color: '#0FA3A3', title: 'Team Academy products', summary: '', groups });
  }
  return { subject: `Command Centre weekly digest – week ending ${today}`, sections };
}
