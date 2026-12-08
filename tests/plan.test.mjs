// Unit tests for the reminder / escalation / digest rules.  Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { planDaily, planDigest } from '../scripts/lib/plan.mjs';
import { taskAlert, productAlerts, nextMilestone, stageProgress, currentStage } from '../app/js/rules.js';

const today = '2027-01-10';
const people = [
  { id: 'a', name: 'Admin', email: 'admin@x.test', role: 'admin', active: true },
  { id: 'm', name: 'Member', email: 'member@x.test', role: 'member', active: true },
  { id: 'n', name: 'NoEmail', email: null, role: 'member', active: true },
];
const domains = [{ id: 'TS', name: 'Team Solutions', color: '#2563EB' }];
const task = (id, deadline, extra = {}) => ({ id, title: 'T' + id, domain_id: 'TS', owner_id: 'm', priority: 'P2', status: 'In progress', deadline, ...extra });

test('task alert kinds', () => {
  assert.equal(taskAlert(task(1, '2027-01-13'), today).kind, 'due_in_3');
  assert.equal(taskAlert(task(1, '2027-01-12'), today), null);
  assert.equal(taskAlert(task(1, '2027-01-10'), today).kind, 'due_today');
  const od = taskAlert(task(1, '2027-01-09'), today);
  assert.equal(od.kind, 'overdue'); assert.equal(od.days, 1); assert.equal(od.escalate, false);
  assert.equal(taskAlert(task(1, '2027-01-06'), today).escalate, true);
  assert.equal(taskAlert(task(1, '2027-01-01', { status: 'Done' }), today), null);
});

test('3 days before → owner only; deadline day → owner + admin; missed → owner + admin', () => {
  const tasks = [task(1, '2027-01-13'), task(2, '2027-01-10'), task(3, '2027-01-09')];
  const { emails, logRows } = planDaily({ people, domains, tasks, products: [] }, today);
  const m = emails.find(e => e.to === 'member@x.test');
  const a = emails.find(e => e.to === 'admin@x.test');
  assert.deepEqual(m.sections.map(s => s.key), ['overdue', 'due_today', 'due_in_3']);
  assert.deepEqual(a.sections.map(s => s.key), ['team_due_today', 'team_new_overdue']);
  assert.equal(logRows.length, 3);
});

test('missed-deadline e-mail is sent once; escalation summary keeps going to admin after 3 days', () => {
  const t = task(9, '2027-01-05');
  const sentKeys = new Set(['task|9|overdue|2027-01-05']);
  const { emails } = planDaily({ people, domains, tasks: [t], products: [], sentKeys }, today);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].to, 'admin@x.test');
  assert.deepEqual(emails[0].sections.map(s => s.key), ['escalation']);
});

test('owner without e-mail is reported to admin', () => {
  const { emails, skipped } = planDaily({ people, domains, tasks: [task(5, '2027-01-13', { owner_id: 'n' })], products: [] }, today);
  assert.deepEqual(skipped, ['NoEmail']);
  assert.ok(emails.find(e => e.to === 'admin@x.test').sections.some(s => s.key === 'setup'));
});

const stg = (sort, status, extra = {}) => ({ id: 's' + sort, sort, name: 'Stage ' + sort, status, ...extra });
const prod = (stages, extra = {}) => ({ id: 'p', tracker: 'course', name: 'C', owner_id: 'm', stages, current_stage_since: '2027-01-05T09:00:00Z', ...extra });

test('progress counts only applicable stages; Not applicable is ignored', () => {
  const p = prod([stg(1, 'Done'), stg(2, 'Not applicable'), stg(3, 'In progress'), stg(4, 'Not started')]);
  assert.equal(stageProgress(p), 33);
  assert.equal(currentStage(p).name, 'Stage 3');
  assert.equal(stageProgress(prod([stg(1, 'Done'), stg(2, 'Not applicable')])), 100);
});

test('product alerts: target missed, next action missed, overdue stage, stuck > 14 days', () => {
  const p = prod([stg(1, 'Done'), stg(2, 'In progress', { due_date: '2027-01-08', assignee_id: 'n' }), stg(3, 'Not started', { due_date: '2027-01-13' })],
    { target_launch_date: '2027-01-08', next_action_due: '2027-01-09', current_stage_since: '2026-12-20T09:00:00Z' });
  assert.deepEqual(productAlerts(p, today).map(a => a.kind.split(':')[0]), ['target_missed', 'next_action_missed', 'stage_overdue', 'stage_due_in_3', 'stuck']);
  assert.deepEqual(productAlerts({ ...p, archived: true }, today), []);
  assert.deepEqual(productAlerts(prod([stg(1, 'Done'), stg(2, 'Not applicable')], { target_launch_date: '2027-01-01' }), today), []); // fully deployed
  assert.deepEqual(productAlerts(prod([stg(1, 'In progress')], { current_stage_since: '2026-12-27T09:00:00Z' }), today), []); // exactly 14 days is fine
});

test('stage alerts go to the stage assignee; overdue stage also to owner + admin', () => {
  const p = prod([stg(1, 'In progress', { due_date: '2027-01-09', assignee_id: 'm' }), stg(2, 'Not started', { due_date: '2027-01-13', assignee_id: 'a' })], { owner_id: 'a' });
  const { emails } = planDaily({ people, domains, tasks: [], products: [p] }, today);
  const m = emails.find(e => e.to === 'member@x.test'); const a = emails.find(e => e.to === 'admin@x.test');
  assert.equal(m.sections[0].lines.length, 1); assert.match(m.sections[0].lines[0], /overdue/);
  assert.equal(a.sections[0].lines.length, 2); // overdue stage (as owner/admin) + its own stage due in 3 days
});

test('next milestone = current stage and its due date', () => {
  const p = prod([stg(1, 'Done'), stg(2, 'Not applicable', { due_date: '2027-01-01' }), stg(3, 'Blocked', { due_date: '2027-02-01' })]);
  assert.deepEqual(nextMilestone(p), { label: 'Stage 3', date: '2027-02-01', assignee_id: null });
  assert.equal(nextMilestone(prod([], { target_launch_date: '2027-03-01' })).label, 'Target launch');
  assert.equal(nextMilestone(prod([stg(1, 'Done')])), null);
});

test('weekly digest per domain', () => {
  const tasks = [task(1, '2027-01-05'), task(2, '2027-01-14'), task(3, '2027-01-08', { status: 'Done', completed_at: '2027-01-08T10:00:00Z' })];
  const d = planDigest({ people, domains, tasks, products: [] }, today);
  const g = d.sections[0].groups;
  assert.equal(g[0].lines.length, 1); assert.equal(g[1].lines.length, 1); assert.equal(g[2].lines.length, 1);
});
