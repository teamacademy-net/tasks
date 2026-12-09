// Who gets which e-mail (pure logic, unit-tested in tests/plan.test.mjs).
//
// Version 2 (10 Dec 2026): no daily e-mails.
//   Monday  → planMonday: one e-mail to each person with an open one-time task that
//             needs attention, and one combined e-mail to the admin(s).
//             A task needs attention when it is past its deadline, has been open for
//             7 days or more, or has "Remind me weekly" switched on.
//   Sunday  → planSummary: the admin's weekly summary per person
//             (daily-task completion, one-time tasks finished, still open, late).

export const OPEN_DAYS = 7;
const DOW = d => { const x = new Date(d + 'T00:00:00Z').getUTCDay(); return x === 0 ? 7 : x; }; // 1=Mon … 7=Sun
export const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const isOpen = t => t.status !== 'Done';
const fmt = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** Why an open task should be in Monday's reminder, or null. */
export function attentionReason(t, today) {
  if (!isOpen(t)) return null;
  if (t.deadline && t.deadline < today) return `deadline was ${fmt(t.deadline)} (${daysBetween(t.deadline, today)} days ago)`;
  const age = daysBetween((t.created_at || today).slice(0, 10), today);
  if (age >= OPEN_DAYS) return `open for ${age} days${t.deadline ? `, due ${fmt(t.deadline)}` : ''}`;
  if (t.remind_weekly) return `weekly reminder${t.deadline ? `, due ${fmt(t.deadline)}` : ''}`;
  return null;
}

export function planMonday({ people, tasks }, today) {
  const active = people.filter(p => p.active !== false);
  const byId = Object.fromEntries(people.map(p => [p.id, p]));
  const admins = active.filter(p => p.role === 'admin' && p.email);
  const items = tasks.map(t => ({ t, why: attentionReason(t, today) })).filter(x => x.why && byId[x.t.owner_id]?.active !== false);
  const emails = [];
  const byOwner = {};
  for (const x of items) (byOwner[x.t.owner_id] ||= []).push(x);
  for (const [ownerId, list] of Object.entries(byOwner)) {
    const p = byId[ownerId];
    if (!p?.email || p.role === 'admin') continue; // the admin's own items are in the admin e-mail
    emails.push({ to: p.email, name: p.name, subject: `Reminder: ${list.length} open task${list.length > 1 ? 's' : ''} need${list.length > 1 ? '' : 's'} attention`,
      sections: [{ title: 'Please finish these, or post an update on them', lines: list.map(x => `${x.t.title} – ${x.why}`) }] });
  }
  if (items.length) {
    const sections = Object.entries(byOwner)
      .sort(([a], [b]) => (byId[a]?.name || '').localeCompare(byId[b]?.name || ''))
      .map(([ownerId, list]) => ({ title: `${byId[ownerId]?.name || 'Unknown'} (${list.length})`, lines: list.map(x => `${x.t.title} – ${x.why}`) }));
    for (const a of admins) emails.push({ to: a.email, name: a.name, subject: `Monday check: ${items.length} open task${items.length > 1 ? 's' : ''} need attention`, sections });
  }
  return { emails, count: items.length };
}

/** Expected vs done daily ticks for one person over [from, to]. */
export function dailyScore(person, { dailyItems, dailyChecks, leaveDays }, from, to) {
  const items = dailyItems.filter(i => i.person_id === person.id && i.active !== false);
  const work = person.working_days?.length ? person.working_days : [1, 2, 3, 4, 5, 6];
  const leave = new Set(leaveDays.filter(l => l.person_id === person.id).map(l => l.day));
  let expected = 0, workDays = 0, leaveCount = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!work.includes(DOW(d))) continue;
    if (leave.has(d)) { leaveCount++; continue; }
    workDays++; expected += items.length;
  }
  const done = dailyChecks.filter(c => c.person_id === person.id && c.day >= from && c.day <= to && !leave.has(c.day) && work.includes(DOW(c.day))).length;
  return { expected, done: Math.min(done, expected), workDays, leaveCount, pct: expected ? Math.round(100 * Math.min(done, expected) / expected) : null };
}

export function planSummary(data, today) {
  const { people, tasks } = data;
  const from = addDays(today, -6);
  const rows = people.filter(p => p.active !== false && !p.is_external).map(p => {
    const s = dailyScore(p, data, from, today);
    const mine = tasks.filter(t => t.owner_id === p.id);
    const doneWeek = mine.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) >= from);
    const open = mine.filter(isOpen);
    const late = open.filter(t => t.deadline && t.deadline < today);
    return { name: p.name, daily: s, doneWeek, open, late };
  }).filter(r => r.daily.expected || r.doneWeek.length || r.open.length);
  const sections = rows.map(r => ({
    title: r.name,
    summary: [r.daily.expected ? `Daily tasks: ${r.daily.done}/${r.daily.expected} done (${r.daily.pct}%)` : 'No daily tasks set',
      r.daily.leaveCount ? `${r.daily.leaveCount} leave day(s)` : '', `${r.doneWeek.length} one-time done`, `${r.open.length} open`, r.late.length ? `${r.late.length} late` : ''].filter(Boolean).join(' · '),
    groups: [
      { title: 'Finished this week', lines: r.doneWeek.map(t => t.title + (t.done_note ? ` – “${t.done_note}”` : '')) },
      { title: 'Late', lines: r.late.map(t => `${t.title} – due ${fmt(t.deadline)}`) },
    ].filter(g => g.lines.length),
  }));
  return { subject: `Weekly summary · ${fmt(from)} – ${fmt(today)}`, sections };
}
