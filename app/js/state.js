// In-memory copy of the data the signed-in user is allowed to see.
import { api } from './api.js';

export const S = {
  me: null,
  domains: [], categories: [], people: [],
  initiatives: [], tasks: [], products: [], templates: [],
  productStages: [], stageTemplates: [], candidates: [], accessRequests: [],
  filters: JSON.parse(localStorage.getItem('cc_filters') || '{"domain":"","owner":"","priority":""}'),
};

export async function loadAll() {
  Object.assign(S, await api.loadAll());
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
