// Business rules shared by the web app AND the daily e-mail job (scripts/notify.mjs).
// Pure functions only: no browser or database code here. Dates are 'YYYY-MM-DD' strings.

export const STUCK_DAYS = 14;
export const REMIND_DAYS_BEFORE = 3;
export const ESCALATE_AFTER_DAYS = 3;

export function diffDays(from, to) {
  const a = Date.UTC(+from.slice(0, 4), +from.slice(5, 7) - 1, +from.slice(8, 10));
  const b = Date.UTC(+to.slice(0, 4), +to.slice(5, 7) - 1, +to.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

/** What (if anything) should be said about a task today. */
export function taskAlert(task, today) {
  if (task.status === 'Done' || !task.deadline) return null;
  const d = diffDays(today, task.deadline);      // >0 future, 0 today, <0 overdue
  if (d === REMIND_DAYS_BEFORE) return { kind: 'due_in_3', ref_date: task.deadline, days: d };
  if (d === 0) return { kind: 'due_today', ref_date: task.deadline, days: 0 };
  if (d < 0) return { kind: 'overdue', ref_date: task.deadline, days: -d, escalate: -d > ESCALATE_AFTER_DAYS };
  return null;
}

/** Launch-tracker alerts for one Team Academy product. */
export function productAlerts(p, today) {
  if (p.stage === 'Launched') return [];
  const out = [];
  if (p.target_launch_date) {
    const d = diffDays(today, p.target_launch_date);
    if (d < 0) out.push({ kind: 'target_missed', ref_date: p.target_launch_date, days: -d, text: `Target launch date missed by ${-d} day(s)` });
    else if (d === 0) out.push({ kind: 'target_today', ref_date: p.target_launch_date, days: 0, text: 'Target launch is today' });
    else if (d === REMIND_DAYS_BEFORE) out.push({ kind: 'target_in_3', ref_date: p.target_launch_date, days: d, text: `Target launch in ${d} days` });
  }
  if (p.next_action_due) {
    const d = diffDays(today, p.next_action_due);
    if (d < 0) out.push({ kind: 'next_action_missed', ref_date: p.next_action_due, days: -d, text: `Next action overdue by ${-d} day(s)${p.next_action ? ': ' + p.next_action : ''}` });
    else if (d === 0) out.push({ kind: 'next_action_today', ref_date: p.next_action_due, days: 0, text: `Next action due today${p.next_action ? ': ' + p.next_action : ''}` });
  }
  if (p.stage_entered_at) {
    const since = p.stage_entered_at.slice(0, 10);
    const d = diffDays(since, today);
    if (d > STUCK_DAYS) out.push({ kind: 'stuck', ref_date: since, days: d, text: `In "${p.stage}" for ${d} days (limit ${STUCK_DAYS})` });
  }
  return out;
}

/** Next due milestone for a product: the soonest open date among next-stage due, next action, target launch. */
export function nextMilestone(p, stages) {
  if (p.stage === 'Launched') return null;
  const ordered = [...stages].sort((a, b) => a.sort - b.sort);
  const idx = ordered.findIndex(s => s.name === p.stage);
  const cands = [];
  const sd = p.stage_due || {};
  for (const s of ordered.slice(idx + 1)) {
    if (sd[s.name]) { cands.push({ date: sd[s.name], label: `Reach "${s.name}"` }); break; }
  }
  if (p.next_action_due) cands.push({ date: p.next_action_due, label: p.next_action || 'Next action' });
  if (p.target_launch_date) cands.push({ date: p.target_launch_date, label: 'Target launch' });
  cands.sort((a, b) => a.date.localeCompare(b.date));
  return cands[0] || null;
}

export function pctDone(tasks) {
  if (!tasks.length) return 0;
  return Math.round(tasks.reduce((s, t) => s + (t.status === 'Done' ? 100 : (t.pct_complete || 0)), 0) / tasks.length);
}
