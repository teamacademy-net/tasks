// Unit tests for the reminder / escalation / digest rules.  Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { planDaily, planDigest } from '../scripts/lib/plan.mjs';
import { taskAlert, productAlerts, nextMilestone } from '../app/js/rules.js';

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

test('product alerts: target missed, next action missed, stuck > 14 days', () => {
  const p = { id: 'p', tracker: 'course', name: 'C', owner_id: 'm', stage: 'Review & QA', target_launch_date: '2027-01-08', next_action_due: '2027-01-09', stage_entered_at: '2026-12-20T09:00:00Z' };
  assert.deepEqual(productAlerts(p, today).map(a => a.kind), ['target_missed', 'next_action_missed', 'stuck']);
  assert.deepEqual(productAlerts({ ...p, stage: 'Launched' }, today), []);
  assert.deepEqual(productAlerts({ ...p, stage_entered_at: '2026-12-27T09:00:00Z', target_launch_date: null, next_action_due: null }, today), []); // exactly 14 days is fine
  const { emails } = planDaily({ people, domains, tasks: [], products: [p] }, today);
  assert.equal(emails.length, 2);
});

test('next milestone picks the soonest date', () => {
  const stages = ['Idea', 'Curriculum outline', 'Content development', 'Review & QA', 'LMS setup', 'Shopify & marketing', 'Launched'].map((name, i) => ({ name, sort: i }));
  const p = { stage: 'Content development', stage_due: { 'Review & QA': '2027-02-01' }, next_action_due: '2027-01-20', next_action: 'Send outline', target_launch_date: '2027-03-01' };
  assert.equal(nextMilestone(p, stages).label, 'Send outline');
  assert.equal(nextMilestone({ ...p, next_action_due: null }, stages).label, 'Reach "Review & QA"');
});

test('weekly digest per domain', () => {
  const tasks = [task(1, '2027-01-05'), task(2, '2027-01-14'), task(3, '2027-01-08', { status: 'Done', completed_at: '2027-01-08T10:00:00Z' })];
  const d = planDigest({ people, domains, tasks, products: [] }, today);
  const g = d.sections[0].groups;
  assert.equal(g[0].lines.length, 1); assert.equal(g[1].lines.length, 1); assert.equal(g[2].lines.length, 1);
});
