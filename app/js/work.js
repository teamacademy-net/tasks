// Task system v3: one-time tasks (To do → Working on it → Done, no deadlines) and daily ticks.
// Shared by the team member's "My day" page and the admin pages.
import { api } from './api.js';
import { S, isAdmin, canWrite, person, personName, domain, upsertLocal, removeLocal, todayFor, activePeople } from './state.js';
import { esc, openSheet, toast, confirmBox, fmtDate, fmtDateTime, relDue, safeUrl, today, $, $$ } from './util.js';

export const changed = () => window.dispatchEvent(new Event('cc:changed'));
export const isPending = t => t.status !== 'Done';
export const isLate = () => false;   // no deadlines since v3; reminders handle long-open tasks
export const STATUS_LABEL = { 'Not started': 'To do', 'In progress': 'Working on it', Blocked: 'To do', Done: 'Done' };
export const statusKey = t => (t.status === 'Done' ? 'done' : t.status === 'In progress' ? 'working' : 'todo');
export const openDays = t => Math.max(0, Math.floor((Date.now() - new Date(t.created_at || Date.now())) / 864e5));
const ago = n => (n === 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);
export const initials = name => (name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
export const avatar = (p, size = '') => `<span class="avatar ${size}" style="--h:${[...(p?.name || '?')].reduce((h, c) => h + c.charCodeAt(0), 0) % 360}">${esc(initials(p?.name))}</span>`;
const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;

export function dueText(t) {
  if (t.status === 'Done') return `Finished ${fmtDate((t.completed_at || '').slice(0, 10))}`;
  if (t.status === 'In progress' && t.started_at) return `Started ${ago(Math.floor((Date.now() - new Date(t.started_at)) / 864e5))}`;
  return `Added ${ago(openDays(t))}`;
}
/** The one button a person sees on their own task. */
export const actionButton = t => t.status === 'Done' ? '<span class="pill pill-done">✓ Done</span>'
  : t.status === 'In progress' ? `<button class="btn primary small" data-finish="${t.id}">✓ Finish</button>`
  : `<button class="btn start small" data-start="${t.id}">▶ Start</button>`;

// ---------------------------------------------------------------- proof
export function proofList(items = []) {
  if (!items?.length) return '';
  return `<ul class="proof">${items.map((x, i) => x.path
    ? `<li><button type="button" class="link" data-proof-path="${esc(x.path)}">📎 ${esc(x.label || 'file')}</button></li>`
    : `<li><a href="${esc(safeUrl(x.url) || '#')}" target="_blank" rel="noopener">🔗 ${esc(x.label || x.url)}</a></li>`).join('')}</ul>`;
}
export function bindProof(el) {
  $$('[data-proof-path]', el).forEach(b => b.onclick = async () => {
    try { window.open(await api.proofUrl(b.dataset.proofPath), '_blank', 'noopener'); } catch (err) { toast(err.message, 'err'); }
  });
}

/** Finish sheet: optional note + optional file/link, then either
 *  "✓ Mark as done" or "Save update – still in progress".
 *  Resolves { note, proof, done } or null if cancelled. */
export function askDone(title, heading = 'Finish or post an update') {
  return new Promise(resolve => {
    let settled = false;
    const s = openSheet(heading, `
      <form class="form">
        <p class="strong">${esc(title)}</p>
        <label>What did you do? <span class="muted">(optional)</span><textarea name="note" rows="3" maxlength="1000" placeholder="e.g. 42 calls taken, 23 connected · Search feature added · Sent to the client"></textarea></label>
        <div class="proof-pick">
          <span class="label">Proof <span class="muted">(optional)</span></span>
          <label class="btn ghost small file-btn">📎 Attach a file<input type="file" name="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip" hidden></label>
          <span class="small muted" data-file-name></span>
          <input type="url" name="url" placeholder="or paste a link (Drive, OneDrive…)">
        </div>
        <div class="finish-choice">
          <button type="submit" class="btn ghost" value="update" data-update>Save update · still in progress</button>
          <button type="submit" class="btn primary" value="done">✓ Mark as done</button>
        </div>
      </form>`, { onClose: () => { if (!settled) resolve(null); } });
    const f = $('form', s.body);
    let choice = 'done';
    $$('button[type=submit]', f).forEach(b => b.onclick = () => { choice = b.value; });
    f.file.onchange = () => { const x = f.file.files[0]; $('[data-file-name]', s.body).textContent = x ? `${x.name} (${Math.round(x.size / 1024)} KB)` : ''; };
    f.onsubmit = async e => {
      e.preventDefault();
      if (choice === 'update' && !f.note.value.trim() && !f.file.files[0] && !f.url.value.trim()) return toast('Write what you did so far', 'err');
      const proof = [];
      const file = f.file.files[0];
      try {
        if (file) {
          if (file.size > 10 * 1024 * 1024) return toast('That file is over 10 MB. Share it as a link instead.', 'err');
          $$('button', f).forEach(b => (b.disabled = true));
          proof.push(await api.uploadProof(S.me.id, file));
        }
        const url = f.url.value.trim();
        if (url) { if (!safeUrl(url)) return toast('Links must start with https://', 'err'); proof.push({ label: url.replace(/^https?:\/\//, '').slice(0, 60), url }); }
      } catch (err) { $$('button', f).forEach(b => (b.disabled = false)); return toast('Upload failed: ' + err.message, 'err'); }
      settled = true; s.close();
      resolve({ note: f.note.value.trim() || null, proof, done: choice !== 'update' });
    };
  });
}

/** Save a progress / completion note to the Updates feed (ignored if the table isn't there yet). */
async function logUpdate(row, r) {
  if (!r.note && !r.proof.length) return;
  try { const u = await api.addUpdate({ ...row, body: r.note, proof: r.proof, finished: r.done }); if (u) S.updates.unshift(u); } catch { /* 14_work_updates.sql not run yet */ }
}
export const latestUpdate = (key, since) => S.updates.find(u => (u.task_id === key || u.item_id === key) && (!since || u.created_at >= since));

// ---------------------------------------------------------------- one-time tasks
export async function markDone(t) {
  const r = await askDone(t.title); if (!r) return;
  try {
    if (r.done) {
      const saved = await api.save('task', { id: t.id, status: 'Done', done_note: r.note, proof: r.proof });
      upsertLocal('tasks', saved); toast('Finished ✓ Well done!');
    } else {
      if (t.status !== 'In progress') upsertLocal('tasks', await api.save('task', { id: t.id, status: 'In progress' }));
      toast('Update saved. Still in progress.');
    }
    await logUpdate({ task_id: t.id, title: t.title }, r);
    changed();
  } catch (err) { toast(err.message, 'err'); }
}
export async function startTask(t) {
  try { const saved = await api.save('task', { id: t.id, status: 'In progress' }); upsertLocal('tasks', saved); toast('Started. Finish it when done.'); changed(); }
  catch (err) { toast(err.message, 'err'); }
}
export async function reopen(t) {
  try { const saved = await api.save('task', { id: t.id, status: 'In progress' }); upsertLocal('tasks', saved); toast('Moved back to "Working on it"'); changed(); }
  catch (err) { toast(err.message, 'err'); }
}

/** Admin: assign to anyone. Team member: add a task for themselves. Also used to edit. */
export function openTaskForm(id, defaults = {}) {
  const existing = id ? S.tasks.find(t => t.id === id) : null;
  const admin = isAdmin();
  const t = existing ? { ...existing } : { owner_id: admin ? (defaults.owner_id || '') : S.me.id, domain_id: S.domains[0]?.id || 'TA', remind_weekly: false, ...defaults };
  const s = openSheet(existing ? 'Edit task' : admin ? 'Assign a task' : "Add an admin's service", `
    <form class="form" novalidate>
      <label>Task name<input name="title" required maxlength="300" value="${esc(t.title)}" placeholder="e.g. Power BI report"></label>
      ${admin ? `<label>For<select name="owner_id" required>${opt('', '— choose a person —', t.owner_id)}${activePeople().filter(p => p.role === 'member').map(p => opt(p.id, p.name, t.owner_id)).join('')}</select></label>
      <label>Note <span class="muted">(optional)</span><textarea name="notes" rows="2" maxlength="4000">${esc(t.notes)}</textarea></label>` : ''}
      <p class="small muted">${admin ? 'They get a reminder if it isn’t finished in 3 days.' : 'You’ll get a reminder if it isn’t finished in 3 days.'}</p>
      <div class="row gap end">
        ${existing && (admin || existing.created_by === S.me?.id) ? '<button type="button" class="btn danger ghost" data-delete>Delete</button>' : ''}
        <button class="btn primary">${existing ? 'Save' : admin ? 'Assign task' : 'Add'}</button></div>
    </form>`);
  const f = $('form', s.body);
  const del = $('[data-delete]', s.body);
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`Delete "${t.title}"? Use this only for tasks added by mistake – finished tasks should be marked done so the record is kept.`))) return;
    try { await api.remove('task', t.id); removeLocal('tasks', t.id); s.close(); toast('Deleted'); changed(); } catch (err) { toast(err.message, 'err'); }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const row = { title: f.title.value.trim() };
    if (f.notes) row.notes = f.notes.value.trim() || null;
    if (!existing) row.domain_id = t.domain_id || 'TA';
    if (admin) row.owner_id = f.owner_id.value; else if (!existing) row.owner_id = S.me.id;
    if (!row.title) return toast('Write the task name', 'err');
    if (admin && !row.owner_id) return toast('Choose who it is for', 'err');
    try {
      const saved = await api.save('task', existing ? { id: existing.id, ...row } : { ...row, status: 'Not started', priority: 'P2' });
      upsertLocal('tasks', saved); s.close();
      toast(existing ? 'Saved' : admin ? `Assigned to ${personName(saved.owner_id)}` : 'Task added'); changed();
    } catch (err) { toast(err.message, 'err'); }
  };
  return s;
}

/** Read-only details + done note/proof + updates thread. */
export function openTaskDetail(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const mine = t.owner_id === S.me?.id;
  const canEdit = isAdmin() || (canWrite() && t.created_by === S.me?.id && mine);
  const s = openSheet('Task', `
    <div class="detail">
      <div class="row between"><h3>${esc(t.title)}</h3><span class="pill pill-${statusKey(t)}">${STATUS_LABEL[t.status] || t.status}</span></div>
      <dl class="kv">
        <dt>For</dt><dd>${esc(personName(t.owner_id))}</dd>
        <dt>Added</dt><dd>${esc(fmtDate((t.created_at || '').slice(0, 10), true))} by ${esc(personName(t.created_by))}${t.created_by === t.owner_id ? ' (self)' : ''}</dd>
        ${t.started_at ? `<dt>Started</dt><dd>${esc(fmtDateTime(t.started_at))}</dd>` : ''}
        ${t.status === 'Done' ? `<dt>Finished</dt><dd>${esc(fmtDateTime(t.completed_at))}</dd>` : `<dt>Open for</dt><dd>${openDays(t)} day${openDays(t) === 1 ? '' : 's'}</dd>`}
      </dl>
      ${t.notes ? `<div class="notes">${esc(t.notes)}</div>` : ''}
      ${t.status === 'Done' && (t.done_note || t.proof?.length) ? `<div class="done-box"><b>Completion note</b>${t.done_note ? `<p>${esc(t.done_note)}</p>` : ''}${proofList(t.proof)}</div>` : ''}
      <div class="row gap wrap">
        ${mine && statusKey(t) === 'todo' ? '<button class="btn start" data-start>▶ Start</button>' : ''}
        ${mine && statusKey(t) === 'working' ? '<button class="btn primary" data-done>✓ Finish</button>' : ''}
        ${mine && t.status === 'Done' ? '<button class="btn ghost small" data-reopen>↺ Not finished yet</button>' : ''}
        ${canEdit ? '<button class="btn ghost small" data-edit>✎ Edit</button>' : ''}
      </div>
    </div>
    <section class="updates"><h4>Updates</h4><ul class="plain" data-updates><li class="muted small">Loading…</li></ul>
      ${canWrite() ? `<form class="row gap" data-update-form><input name="body" maxlength="2000" placeholder="${mine ? 'Post a progress update…' : 'Write a comment…'}" required><button class="btn primary small">Post</button></form>` : ''}</section>`);
  bindProof(s.body);
  const on = (sel, fn) => { const b = $(sel, s.body); if (b) b.onclick = fn; };
  on('[data-done]', () => { s.close(); markDone(t); });
  on('[data-start]', () => { s.close(); startTask(t); });
  on('[data-reopen]', () => { s.close(); reopen(t); });
  on('[data-edit]', () => { s.close(); openTaskForm(t.id); });
  const list = $('[data-updates]', s.body);
  const load = async () => {
    try {
      const rows = await api.comments('task', t.id);
      list.innerHTML = rows.map(c => `<li><div class="row gap">${avatar(person(c.author_id), 'sm')}<b>${esc(personName(c.author_id))}</b><span class="small muted">${esc(fmtDateTime(c.created_at))}</span></div><div class="upd-body">${esc(c.body)}</div></li>`).join('') || '<li class="muted small">No updates yet.</li>';
    } catch (err) { list.innerHTML = `<li class="red small">${esc(err.message)}</li>`; }
  };
  load();
  const uf = $('[data-update-form]', s.body);
  if (uf) uf.onsubmit = async e => {
    e.preventDefault();
    try { await api.addComment('task', t.id, uf.body.value.trim()); uf.reset(); load(); } catch (err) { toast(err.message, 'err'); }
  };
}

// ---------------------------------------------------------------- daily checklist: Start → Finish
const checkFor = (item, p) => S.dailyChecks.find(c => c.item_id === item.id && c.day === todayFor(p));
const putCheck = saved => { S.dailyChecks = S.dailyChecks.filter(c => c.id !== saved.id).concat(saved); };
// Without supabase/11 the database still treats "started" as "finished" (done_at can't be empty).
const dbMsg = err => (/done_at|null value|not-null/i.test(err.message) ? 'The database needs an update: the admin must run supabase/16_catch_up.sql in Supabase.' : err.message);
export async function startDaily(item, p) {
  if (checkFor(item, p)) return;
  try {
    const saved = await api.save('check', { item_id: item.id, person_id: p.id, day: todayFor(p), done_at: null });
    if (saved?.done_at) { await api.remove('check', saved.id).catch(() => {}); return toast(dbMsg({ message: 'done_at' }), 'err'); }
    putCheck(saved); toast('Started. Press Finish when done.'); changed();
  } catch (err) { toast(dbMsg(err), 'err'); }
}
export async function finishDaily(item, p) {
  const r = await askDone(item.title); if (!r) return;
  const c = checkFor(item, p);
  const row = r.done ? { done_at: new Date().toISOString(), note: r.note, proof: [...(c?.proof || []), ...r.proof] } : {};
  try {
    if (r.done || !c) putCheck(await api.save('check', c ? { id: c.id, ...row } : { item_id: item.id, person_id: p.id, day: todayFor(p), ...row }));
    await logUpdate({ item_id: item.id, title: item.title }, r);
    toast(r.done ? 'Finished ✓ Well done!' : 'Update saved. Still in progress.'); changed();
  } catch (err) { toast(dbMsg(err), 'err'); }
}
export async function undoDaily(item, p) {
  const c = checkFor(item, p); if (!c) return;
  try { putCheck(await api.save('check', { id: c.id, done_at: null })); toast('Moved back to To do'); changed(); }
  catch (err) { toast(dbMsg(err), 'err'); }
}
