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

/** Applicable stages (Not applicable excluded) in pipeline order. */
export function applicableStages(p) {
  return [...(p.stages || [])].filter(s => s.status !== 'Not applicable').sort((a, b) => a.sort - b.sort);
}
/** % complete = Done ÷ applicable stages (same formula as the database). */
export function stageProgress(p) {
  const st = applicableStages(p);
  return st.length ? Math.round((100 * st.filter(s => s.status === 'Done').length) / st.length) : 0;
}
export function currentStage(p) { return applicableStages(p).find(s => s.status !== 'Done') || null; }
export function overdueStages(p, today) {
  return applicableStages(p).filter(s => s.status !== 'Done' && s.due_date && s.due_date < today);
}

/** Alerts for one Team Academy product. p.stages = its pipeline stages. */
export function productAlerts(p, today) {
  if (p.archived) return [];
  const st = applicableStages(p);
  if (st.length && st.every(s => s.status === 'Done')) return [];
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
  for (const s of st) {
    if (s.status === 'Done' || !s.due_date) continue;
    const d = diffDays(today, s.due_date);
    const base = { stage: s.name, stage_id: s.id, assignee_id: s.assignee_id || null, ref_date: s.due_date };
    if (d < 0) out.push({ ...base, kind: 'stage_overdue:' + s.id, days: -d, text: `Stage "${s.name}" overdue by ${-d} day(s)` });
    else if (d === 0) out.push({ ...base, kind: 'stage_due_today:' + s.id, days: 0, text: `Stage "${s.name}" due today` });
    else if (d === REMIND_DAYS_BEFORE) out.push({ ...base, kind: 'stage_due_in_3:' + s.id, days: d, text: `Stage "${s.name}" due in ${d} days` });
  }
  const cur = currentStage(p);
  const since = p.current_stage_since?.slice(0, 10);
  if (cur && since) {
    const d = diffDays(since, today);
    if (d > STUCK_DAYS) out.push({ kind: 'stuck', ref_date: since, days: d, text: `In stage "${cur.name}" for ${d} days (limit ${STUCK_DAYS})` });
  }
  return out;
}

/** Next milestone: the current (first open, applicable) stage and its due date; else target launch. */
export function nextMilestone(p) {
  if (p.archived) return null;
  const cur = currentStage(p);
  if (cur) return { label: cur.name, date: cur.due_date || null, assignee_id: cur.assignee_id || null };
  if (!applicableStages(p).length && p.target_launch_date) return { label: 'Target launch', date: p.target_launch_date };
  return null;
}

export function pctDone(tasks) {
  if (!tasks.length) return 0;
  return Math.round(tasks.reduce((s, t) => s + (t.status === 'Done' ? 100 : (t.pct_complete || 0)), 0) / tasks.length);
}
