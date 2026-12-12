// In-memory copy of the data the signed-in user is allowed to see.
import { api } from './api.js';

export const S = {
  me: null,
  domains: [], categories: [], people: [],
  initiatives: [], tasks: [], products: [], templates: [],
  productStages: [], stageTemplates: [], candidates: [], accessRequests: [],
  dailyItems: [], dailyChecks: [], leaveDays: [], notifications: [], updates: [],
  filters: JSON.parse(localStorage.getItem('cc_filters') || '{"domain":"","owner":"","priority":""}'),
};

export async function loadAll() {
  await api.refreshNotifications?.().catch(() => null);   // creates any reminders that are due
  const [all, notes, updates] = await Promise.all([api.loadAll(), api.notifications ? api.notifications().catch(() => []) : [],
    api.updates ? api.updates().catch(() => []) : []]);
  Object.assign(S, all, { notifications: notes.filter(n => n.kind !== 'done'), updates });
  S.accessRequests = S.me?.role === 'admin' ? await api.accessRequests().catch(() => []) : [];
  linkStages();
}

// Attach each product's pipeline stages (sorted) as p.stages, used by the rules and screens.
export function linkStages() {
  const by = {};
  for (const st of S.productStages) (by[st.product_id] ||= []).push(st);
  for (const p of S.products) p.stages = (by[p.id] || []).sort((a, b) => a.sort - b.sort);
}

// Reload one product and its stages from the database (after stage changes).
export async function refreshProduct(id) {
  const [p, stages] = await Promise.all([api.refetchProduct(id), api.productStages(id)]);
  S.productStages = S.productStages.filter(s => s.product_id !== id).concat(stages);
  upsertLocal('products', p);
  linkStages();
  return S.products.find(x => x.id === id);
}

export function saveFilters() { localStorage.setItem('cc_filters', JSON.stringify(S.filters)); }

// The Academy product tracker is switched off (decision 9 Dec 2026). Its data stays in the
// database; set academy: true here (and ACADEMY=1 for the e-mail job) to bring it back.
export const FEATURES = { academy: false };

// ---------- days ----------
export const ymdIn = (tz, d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** Today's date (YYYY-MM-DD) in a person's own time zone. */
export const todayFor = p => ymdIn(p?.time_zone);
export const dow = d => { const x = new Date(d + 'T00:00:00Z').getUTCDay(); return x === 0 ? 7 : x; }; // 1=Mon … 7=Sun
export const workingDays = p => (p?.working_days?.length ? p.working_days : [1, 2, 3, 4, 5, 6]);
export const isWorkingDay = (p, d) => workingDays(p).includes(dow(d));
export const onLeave = (p, d) => S.leaveDays.some(l => l.person_id === p?.id && l.day === d);
export const dailyItemsOf = p => p?.contract ? [] : S.dailyItems.filter(i => i.person_id === p?.id && i.active !== false).sort((a, b) => a.sort - b.sort || (a.created_at || '').localeCompare(b.created_at || ''));
export const checksOf = (p, d) => S.dailyChecks.filter(c => c.person_id === p?.id && c.day === d);
/** { state: 'off' | 'leave' | 'none' | 'work', done, total } for a person on a day */
export function dayStatus(p, d) {
  const items = dailyItemsOf(p);
  if (onLeave(p, d)) return { state: 'leave', done: 0, total: items.length };
  if (!isWorkingDay(p, d)) return { state: 'off', done: 0, total: items.length };
  if (!items.length) return { state: 'none', done: 0, total: 0 };
  const ids = new Set(items.map(i => i.id));
  return { state: 'work', done: checksOf(p, d).filter(c => ids.has(c.item_id) && c.done_at).length, total: items.length };
}

export const unreadCount = () => S.notifications.filter(n => !n.read_at).length;
export const isAdmin = () => S.me?.role === 'admin';
export const canWrite = () => ['admin', 'member'].includes(S.me?.role);
export const canEditTask = t => isAdmin() || (canWrite() && (!t.id || t.owner_id === S.me.id || t.created_by === S.me.id));
export const canEditProduct = p => isAdmin() || (canWrite() && (!p.id || p.owner_id === S.me.id || p.created_by === S.me.id));
export const canChangeStatus = t => canWrite() && (!t.id || t.owner_id === S.me?.id);
export const canEditStage = (p, st) => canEditProduct(p) || (canWrite() && st.assignee_id && st.assignee_id === S.me?.id);

export const domain = id => S.domains.find(d => d.id === id) || { id, name: id || '—', color: '#8795A1' };
export const person = id => S.people.find(p => p.id === id);
export const personName = id => person(id)?.name || '—';
export const category = id => S.categories.find(c => c.id === id);
export const initiative = id => S.initiatives.find(i => i.id === id);
export const activePeople = () => S.people.filter(p => p.active);

// Replace or add one row in a cached list after a save.
export function upsertLocal(listName, row) {
  const list = S[listName];
  const i = list.findIndex(r => r.id === row.id);
  if (i >= 0) list[i] = row; else list.push(row);
}
export function removeLocal(listName, id) { S[listName] = S[listName].filter(r => r.id !== id); }

export function applyFilters(tasks, f = S.filters) {
  return tasks.filter(t => (!f.domain || t.domain_id === f.domain) && (!f.owner || t.owner_id === f.owner) && (!f.priority || t.priority === f.priority));
}

/** Today's check for a daily item, or one started on an earlier day and never finished
 *  (unfinished work stays "in progress" until it's finished). carried: true for the latter. */
export function openDailyCheck(p, item, d = todayFor(p)) {
  const mine = S.dailyChecks.filter(c => c.item_id === item.id);
  const now = mine.find(c => c.day === d);
  if (now) return now;
  const prev = mine.filter(c => c.day < d).sort((a, b) => b.day.localeCompare(a.day))[0];
  return prev && !prev.done_at ? { ...prev, carried: true } : null;
}
