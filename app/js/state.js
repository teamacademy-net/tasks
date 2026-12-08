// In-memory copy of the data the signed-in user is allowed to see.
import { api } from './api.js';

export const S = {
  me: null,
  domains: [], categories: [], stages: [], people: [],
  initiatives: [], tasks: [], products: [], templates: [],
  filters: JSON.parse(localStorage.getItem('cc_filters') || '{"domain":"","owner":"","priority":""}'),
};

export async function loadAll() {
  Object.assign(S, await api.loadAll());
}

export function saveFilters() { localStorage.setItem('cc_filters', JSON.stringify(S.filters)); }

export const isAdmin = () => S.me?.role === 'admin';
export const canWrite = () => ['admin', 'member'].includes(S.me?.role);
export const canEditTask = t => isAdmin() || (canWrite() && (!t.id || t.owner_id === S.me.id || t.created_by === S.me.id));
export const canEditProduct = p => isAdmin() || (canWrite() && (!p.id || p.owner_id === S.me.id || p.created_by === S.me.id));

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
