import { test } from 'node:test';
import assert from 'node:assert/strict';
import { attentionReason, planMonday, planSummary, dailyScore } from '../scripts/lib/plan.mjs';

const today = '2026-12-14'; // a Monday
const people = [
  { id: 'a', name: 'Dinesh', role: 'admin', email: 'admin@test.local' },
  { id: 'd', name: 'Devi', role: 'member', email: 'devi@test.local', working_days: [1, 2, 3, 4, 5, 6] },
  { id: 's', name: 'Seema', role: 'member', email: 'seema@test.local', working_days: [1, 2, 3] },
  { id: 'x', name: 'Gone', role: 'member', email: 'gone@test.local', active: false },
];
const T = (id, owner_id, extra = {}) => ({ id, title: id, owner_id, status: 'Not started', created_at: '2026-12-13T10:00:00Z', ...extra });

test('attention: late, old, weekly switch, fresh, done', () => {
  assert.match(attentionReason(T('late', 'd', { deadline: '2026-12-10' }), today), /deadline was 10 Dec \(4 days ago\)/);
  assert.match(attentionReason(T('old', 'd', { created_at: '2026-12-01T00:00:00Z' }), today), /open for 13 days/);
  assert.match(attentionReason(T('wk', 'd', { remind_weekly: true }), today), /weekly reminder/);
  assert.equal(attentionReason(T('fresh', 'd'), today), null);
  assert.equal(attentionReason(T('done', 'd', { status: 'Done', deadline: '2026-12-01' }), today), null);
});

test('Monday: member gets own list, admin gets one combined e-mail, inactive people skipped', () => {
  const tasks = [T('late', 'd', { deadline: '2026-12-10' }), T('fresh', 'd'), T('wk', 's', { remind_weekly: true }),
    T('mine', 'a', { deadline: '2026-12-01' }), T('ghost', 'x', { deadline: '2026-12-01' })];
  const { emails, count } = planMonday({ people, tasks }, today);
  assert.equal(count, 3);
  const devi = emails.find(e => e.to === 'devi@test.local');
  assert.deepEqual(devi.sections[0].lines.map(l => l.split(' – ')[0]), ['late']);
  assert.ok(emails.find(e => e.to === 'seema@test.local'));
  const admin = emails.filter(e => e.to === 'admin@test.local');
  assert.equal(admin.length, 1);
  assert.deepEqual(admin[0].sections.map(s => s.title), ['Devi (1)', 'Dinesh (1)', 'Seema (1)']);
  assert.ok(!emails.some(e => e.to === 'gone@test.local'));
});

test('Monday: nothing open → no e-mails', () => {
  assert.deepEqual(planMonday({ people, tasks: [T('fresh', 'd')] }, today).emails, []);
});

test('daily score respects working days and leave', () => {
  const data = {
    dailyItems: [{ id: 'i1', person_id: 's' }, { id: 'i2', person_id: 's' }, { id: 'i3', person_id: 's', active: false }],
    dailyChecks: [{ person_id: 's', day: '2026-12-08' }, { person_id: 's', day: '2026-12-08' }, { person_id: 's', day: '2026-12-09' }, { person_id: 's', day: '2026-12-10' }],
    leaveDays: [{ person_id: 's', day: '2026-12-09' }],
  };
  // 8–14 Dec: Seema works Mon–Wed → Tue 8, Wed 9 (on leave), Mon 14 → 2 work days × 2 active items = 4.
  // Ticks: two on the 8th count; the 9th is leave and the 10th (Thu) is not a working day.
  const s = dailyScore(people[2], data, '2026-12-08', today);
  assert.deepEqual(s, { expected: 4, done: 2, workDays: 2, leaveCount: 1, pct: 50 });
});

test('Sunday summary lists people with activity', () => {
  const data = { people, tasks: [T('fin', 'd', { status: 'Done', completed_at: '2026-12-12T09:00:00Z', done_note: 'sent' }), T('late', 'd', { deadline: '2026-12-10' })],
    dailyItems: [], dailyChecks: [], leaveDays: [] };
  const s = planSummary(data, today);
  assert.equal(s.sections.length, 1);
  assert.equal(s.sections[0].title, 'Devi');
  assert.match(s.sections[0].summary, /1 one-time done · 1 open · 1 late/);
  assert.deepEqual(s.sections[0].groups[0].lines, ['fin – “sent”']);
});
