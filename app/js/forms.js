// Edit sheets for tasks, initiatives and templates, plus the shared comments/activity panel.
import { api } from './api.js';
import { S, isAdmin, canWrite, canEditTask, domain, personName, person, upsertLocal, removeLocal, activePeople, canChangeStatus } from './state.js';
import { esc, openSheet, toast, formData, confirmBox, today, addDays, fmtDateTime, safeUrl, STATUSES, PRIORITIES, RECURRENCE, $, $$ } from './util.js';
import { pctDone } from './rules.js';
import { taskList, progressBar } from './components.js';

export const changed = () => window.dispatchEvent(new Event('cc:changed'));

const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;

export function domainOptions(sel) { return S.domains.map(d => opt(d.id, d.name, sel)).join(''); }
export function categoryOptions(domainId, sel) {
  return opt('', '— none —', sel) + S.categories.filter(c => c.domain_id === domainId).map(c => opt(c.id, c.name, sel)).join('');
}
export function peopleOptions(sel, { blank = true } = {}) {
  return (blank ? opt('', '— choose —', sel) : '') + activePeople().map(p => opt(p.id, p.name + (p.is_external ? ' (external)' : ''), sel)).join('');
}
function initiativeOptions(domainId, sel) {
  return opt('', '— none —', sel) + S.initiatives.filter(i => !domainId || i.domain_id === domainId).map(i => opt(i.id, i.title, sel)).join('');
}

// ---------------------------------------------------------------- comments + activity
const FIELD_LABELS = { title: 'Title', owner_id: 'Owner', status: 'Status', deadline: 'Deadline', priority: 'Priority', start_date: 'Start', notes: 'Notes',
  domain_id: 'Domain', category_id: 'Category', initiative_id: 'Initiative', links: 'Links', recurrence: 'Repeats', stage: 'Stage', target_launch_date: 'Target launch',
  next_action: 'Next action', next_action_due: 'Next action due', extra: 'Tracker fields', archived: 'Archived', description: 'Description', target_date: 'Target date', name: 'Name' };
function describeChange(k, [a, b]) {
  const show = v => {
    if (v === null || v === undefined || v === '') return '—';
    if (k.endsWith('owner_id')) return personName(v);
    if (typeof v === 'object') return '…';
    return String(v).slice(0, 40);
  };
  return `${FIELD_LABELS[k] || k}: ${show(a)} → ${show(b)}`;
}

export async function renderDiscussion(el, entityType, entityId) {
  el.innerHTML = `<p class="muted small">Loading comments…</p>`;
  try {
    const [comments, acts] = await Promise.all([api.comments(entityType, entityId), api.activity(entityType, entityId)]);
    el.innerHTML = `
      <h3>Comments</h3>
      <ul class="comments">${comments.map(c => `<li><b>${esc(personName(c.author_id))}</b> <span class="muted small">${esc(fmtDateTime(c.created_at))}</span><div>${esc(c.body)}</div></li>`).join('') || '<li class="muted">No comments yet.</li>'}</ul>
      ${canWrite() ? `<form class="comment-form row gap"><input name="body" placeholder="Write a comment…" maxlength="4000" required><button class="btn">Post</button></form>` : ''}
      <details class="activity"><summary>Activity log (${acts.length})</summary>
        <ul>${acts.map(a => `<li><span class="muted small">${esc(fmtDateTime(a.created_at))}</span> <b>${esc(personName(a.actor_id) === '—' ? 'System' : personName(a.actor_id))}</b> ${esc(a.action)}
          ${a.action === 'updated' && a.changes ? `<div class="small">${Object.entries(a.changes).map(([k, v]) => esc(describeChange(k, v))).join('<br>')}</div>` : ''}</li>`).join('')}</ul>
      </details>`;
    const f = $('.comment-form', el);
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const body = f.body.value.trim(); if (!body) return;
      try { await api.addComment(entityType, entityId, body); renderDiscussion(el, entityType, entityId); }
      catch (err) { toast(err.message, 'err'); }
    });
  } catch (err) { el.innerHTML = `<p class="muted small">Could not load comments: ${esc(err.message)}</p>`; }
}

// ---------------------------------------------------------------- links editor
function linksEditor(links, readOnly) {
  const rows = (links || []).map((l, i) => `<li class="row gap">
      ${safeUrl(l.url) ? `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a>` : `<span>${esc(l.label || l.url)}</span>`}
      ${readOnly ? '' : `<button type="button" class="icon-btn small" data-rm-link="${i}" aria-label="Remove link">✕</button>`}</li>`).join('');
  return `<ul class="links">${rows || '<li class="muted small">No links yet.</li>'}</ul>
    ${readOnly ? '' : `<div class="row gap"><input data-link-label placeholder="Label (optional)"><input data-link-url type="url" placeholder="https://… (OneDrive, Drive, SharePoint)"><button type="button" class="btn ghost" data-add-link>Add</button></div>`}`;
}
function bindLinks(root, state) {
  const box = $('[data-links]', root);
  const draw = () => { box.innerHTML = linksEditor(state.links, state.readOnly); bind(); };
  const bind = () => {
    $$('[data-rm-link]', box).forEach(b => b.onclick = () => { state.links.splice(+b.dataset.rmLink, 1); draw(); });
    const add = $('[data-add-link]', box);
    if (add) add.onclick = () => {
      const url = $('[data-link-url]', box).value.trim();
      if (!safeUrl(url)) return toast('Enter a link starting with https://', 'err');
      state.links.push({ label: $('[data-link-label]', box).value.trim(), url }); draw();
    };
  };
  draw();
}

// ---------------------------------------------------------------- task sheet
export function openTask(idOrDefaults = {}) {
  const existing = typeof idOrDefaults === 'string' ? S.tasks.find(t => t.id === idOrDefaults) : null;
  const t = existing ? { ...existing } : {
    domain_id: S.filters.domain || S.domains[0]?.id, priority: 'P2', status: 'Not started', recurrence: 'none',
    owner_id: S.me?.id, start_date: today(), deadline: addDays(today(), 7), pct_complete: 0, links: [], ...idOrDefaults,
  };
  const ro = !canEditTask(t);
  const dis = ro ? 'disabled' : '';
  const state = { links: [...(t.links || [])], readOnly: ro };

  const s = openSheet(existing ? 'Task' : 'New task', `
    <form class="form" novalidate>
      ${!existing && S.templates.length ? `<label>Start from a template<select data-template>${opt('', '— blank task —')}${S.templates.map(x => opt(x.id, x.name)).join('')}</select></label>` : ''}
      <label>Title<input name="title" required value="${esc(t.title)}" ${dis} maxlength="300"></label>
      <div class="seg" role="radiogroup" aria-label="Domain">${S.domains.map(d =>
        `<label class="seg-item" style="--cc:${esc(d.color)}"><input type="radio" name="domain_id" value="${esc(d.id)}" ${t.domain_id === d.id ? 'checked' : ''} ${dis}><span>${esc(d.name)}</span></label>`).join('')}</div>
      <div class="grid2">
        <label>Category<select name="category_id" ${dis}>${categoryOptions(t.domain_id, t.category_id)}</select></label>
        <label>Initiative<select name="initiative_id" ${dis}>${initiativeOptions(t.domain_id, t.initiative_id)}</select></label>
        <label>Owner<select name="owner_id" required ${dis}>${peopleOptions(t.owner_id)}</select></label>
        <label>Priority<select name="priority" ${dis}>${PRIORITIES.map(p => opt(p, { P1: 'P1 – High', P2: 'P2 – Medium', P3: 'P3 – Low' }[p], t.priority)).join('')}</select></label>
        <label>Status<select name="status" ${dis || (canChangeStatus(t) ? '' : 'disabled title="Only the person doing the task updates its status"')}>${STATUSES.map(x => opt(x, x, t.status)).join('')}</select></label>
        <label>Repeats<select name="recurrence" ${dis}>${Object.entries(RECURRENCE).map(([k, v]) => opt(k, v, t.recurrence)).join('')}</select></label>
        <label>Start date<input type="date" name="start_date" value="${esc(t.start_date)}" ${dis}></label>
        <label>Deadline<input type="date" name="deadline" required value="${esc(t.deadline)}" ${dis}></label>
      </div>
      <label><span>% complete: <output>${t.pct_complete || 0}</output>%</span><input type="range" min="0" max="100" step="5" name="pct_complete" value="${t.pct_complete || 0}" ${dis || (canChangeStatus(t) ? '' : 'disabled')}></label>
      <label>Notes<textarea name="notes" rows="3" ${dis}>${esc(t.notes)}</textarea></label>
      <div><span class="label">Attachments / links</span><div data-links></div></div>
      ${existing ? `<p class="muted small">Created by ${esc(personName(t.created_by))} · last updated ${esc(fmtDateTime(t.updated_at))}${t.updated_by ? ' by ' + esc(personName(t.updated_by)) : ''}</p>` : ''}
      ${ro ? '<p class="muted small">You can view this task but not edit it.</p>' : `<div class="row gap end sticky-actions">
        ${existing && (isAdmin() || t.created_by === S.me?.id) ? '<button type="button" class="btn danger ghost" data-delete>Delete</button>' : ''}
        <button class="btn primary">${existing ? 'Save' : 'Create task'}</button></div>`}
    </form>
    ${existing ? '<section class="discussion" data-discussion></section>' : ''}`);

  const form = $('form', s.body);
  bindLinks(s.body, state);
  const range = form.pct_complete; range.oninput = () => ($('output', form).value = range.value);
  $$('input[name=domain_id]', form).forEach(r => r.onchange = () => {
    form.category_id.innerHTML = categoryOptions(r.value, '');
    form.initiative_id.innerHTML = initiativeOptions(r.value, '');
  });
  const tpl = $('[data-template]', form);
  if (tpl) tpl.onchange = () => {
    const x = S.templates.find(y => y.id === tpl.value); if (!x) return;
    form.title.value = x.title;
    if (x.domain_id) { $(`input[name=domain_id][value="${x.domain_id}"]`, form).checked = true; form.category_id.innerHTML = categoryOptions(x.domain_id, x.category_id); form.initiative_id.innerHTML = initiativeOptions(x.domain_id, ''); }
    form.priority.value = x.priority; form.recurrence.value = x.recurrence;
    form.deadline.value = addDays(form.start_date.value || today(), x.duration_days || 7);
    if (x.notes) form.notes.value = x.notes;
  };
  if (existing) renderDiscussion($('[data-discussion]', s.body), 'task', t.id);

  const del = $('[data-delete]', form);
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`Delete "${t.title}"? This cannot be undone.`))) return;
    try { await api.remove('task', t.id); removeLocal('tasks', t.id); s.close(); toast('Task deleted'); changed(); }
    catch (err) { toast(err.message, 'err'); }
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (ro) return;
    const d = formData(form);
    d.domain_id = $('input[name=domain_id]:checked', form)?.value;
    if (!d.title || !d.owner_id || !d.deadline || !d.domain_id) return toast('Title, domain, owner and deadline are required', 'err');
    if (d.start_date && d.start_date > d.deadline) return toast('Start date is after the deadline', 'err');
    d.category_id = d.category_id ? Number(d.category_id) : null;
    d.links = state.links;
    if (!canChangeStatus(t)) { delete d.status; delete d.pct_complete; }
    const row = { ...d, id: existing?.id };
    try {
      const saved = await api.save('task', row);
      upsertLocal('tasks', saved);
      // a recurring task finished → the next one was created by the database
      if (saved.status === 'Done' && saved.recurrence !== 'none' && existing?.status !== 'Done') S.tasks = await api.refetch('task');
      s.close(); toast(existing ? 'Saved' : 'Task created'); changed();
    } catch (err) { toast(err.message, 'err'); }
  });
  return s;
}

// Quick "mark done" from a list (with undo-free confirm for recurring tasks)
export async function toggleDone(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (!canEditTask(t)) return toast('You can only update your own tasks', 'err');
  try {
    const saved = await api.save('task', { id, status: t.status === 'Done' ? 'In progress' : 'Done' });
    upsertLocal('tasks', saved);
    if (saved.status === 'Done' && saved.recurrence !== 'none') { S.tasks = await api.refetch('task'); toast('Done — next occurrence created'); }
    else toast(saved.status === 'Done' ? 'Marked done ✓' : 'Re-opened');
    changed();
  } catch (err) { toast(err.message, 'err'); }
}

export async function startTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  if (!canEditTask(t)) return toast('You can only update your own tasks', 'err');
  try {
    const saved = await api.save('task', { id, status: 'In progress', start_date: t.start_date || today() });
    upsertLocal('tasks', saved); toast('Started – moved to In progress'); changed();
  } catch (err) { toast(err.message, 'err'); }
}

// ---------------------------------------------------------------- initiative sheet
export function openInitiative(id) {
  const existing = id ? S.initiatives.find(i => i.id === id) : null;
  const it = existing ? { ...existing } : { domain_id: S.filters.domain || S.domains[0]?.id, status: 'Not started', owner_id: S.me?.id, start_date: today() };
  const ro = !(isAdmin() || (canWrite() && (!existing || it.owner_id === S.me?.id || it.created_by === S.me?.id)));
  const dis = ro ? 'disabled' : '';
  const tasks = existing ? S.tasks.filter(t => t.initiative_id === it.id) : [];
  const s = openSheet(existing ? 'Initiative' : 'New initiative', `
    <form class="form">
      <label>Title<input name="title" required value="${esc(it.title)}" ${dis}></label>
      <div class="grid2">
        <label>Domain<select name="domain_id" ${dis}>${domainOptions(it.domain_id)}</select></label>
        <label>Category<select name="category_id" ${dis}>${categoryOptions(it.domain_id, it.category_id)}</select></label>
        <label>Owner<select name="owner_id" ${dis}>${peopleOptions(it.owner_id)}</select></label>
        <label>Status<select name="status" ${dis}>${STATUSES.map(x => opt(x, x, it.status)).join('')}</select></label>
        <label>Start date<input type="date" name="start_date" value="${esc(it.start_date)}" ${dis}></label>
        <label>Target date<input type="date" name="target_date" required value="${esc(it.target_date)}" ${dis}></label>
      </div>
      <label>Description / goal<textarea name="description" rows="3" ${dis}>${esc(it.description)}</textarea></label>
      ${ro ? '' : `<div class="row gap end">${existing && isAdmin() ? '<button type="button" class="btn danger ghost" data-delete>Delete</button>' : ''}<button class="btn primary">${existing ? 'Save' : 'Create initiative'}</button></div>`}
    </form>
    ${existing ? `<section><div class="row between"><h3>Tasks (${tasks.length}) · ${pctDone(tasks)}% done</h3>${canWrite() ? '<button class="btn ghost" data-add-task>+ Task</button>' : ''}</div>
      ${progressBar(pctDone(tasks), domain(it.domain_id).color)}${taskList([...tasks].sort((a, b) => a.deadline.localeCompare(b.deadline)), 'No tasks linked yet.')}</section>
      <section class="discussion" data-discussion></section>` : ''}`);
  const form = $('form', s.body);
  form.domain_id.onchange = () => (form.category_id.innerHTML = categoryOptions(form.domain_id.value, ''));
  if (existing) {
    renderDiscussion($('[data-discussion]', s.body), 'initiative', it.id);
    const add = $('[data-add-task]', s.body);
    if (add) add.onclick = () => { s.close(); openTask({ initiative_id: it.id, domain_id: it.domain_id, category_id: it.category_id }); };
    s.body.addEventListener('click', e => { const r = e.target.closest('[data-task]'); if (r && !e.target.closest('[data-done]')) { s.close(); openTask(r.dataset.task); } });
  }
  const del = $('[data-delete]', form);
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`Delete initiative "${it.title}"? Its tasks are kept (unlinked).`))) return;
    try { await api.remove('initiative', it.id); removeLocal('initiatives', it.id); S.tasks = await api.refetch('task'); s.close(); changed(); }
    catch (err) { toast(err.message, 'err'); }
  };
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (ro) return;
    const d = formData(form);
    if (!d.title || !d.target_date) return toast('Title and target date are required', 'err');
    d.category_id = d.category_id ? Number(d.category_id) : null;
    try { upsertLocal('initiatives', await api.save('initiative', { ...d, id: existing?.id })); s.close(); toast('Saved'); changed(); }
    catch (err) { toast(err.message, 'err'); }
  });
}

// ---------------------------------------------------------------- template sheet (admin)
export function openTemplate(id) {
  const existing = id ? S.templates.find(x => x.id === id) : null;
  const x = existing ? { ...existing } : { priority: 'P2', duration_days: 7, recurrence: 'none', domain_id: S.domains[0]?.id };
  const s = openSheet(existing ? 'Task template' : 'New task template', `
    <form class="form">
      <label>Template name<input name="name" required value="${esc(x.name)}" placeholder="e.g. Monthly invoice run"></label>
      <label>Task title<input name="title" required value="${esc(x.title)}"></label>
      <div class="grid2">
        <label>Domain<select name="domain_id">${domainOptions(x.domain_id)}</select></label>
        <label>Category<select name="category_id">${categoryOptions(x.domain_id, x.category_id)}</select></label>
        <label>Priority<select name="priority">${PRIORITIES.map(p => opt(p, p, x.priority)).join('')}</select></label>
        <label>Repeats<select name="recurrence">${Object.entries(RECURRENCE).map(([k, v]) => opt(k, v, x.recurrence)).join('')}</select></label>
        <label>Days to complete<input type="number" min="0" name="duration_days" value="${esc(x.duration_days)}"></label>
      </div>
      <label>Notes / checklist<textarea name="notes" rows="4">${esc(x.notes)}</textarea></label>
      <div class="row gap end">${existing ? '<button type="button" class="btn danger ghost" data-delete>Delete</button>' : ''}<button class="btn primary">Save template</button></div>
    </form>`);
  const form = $('form', s.body);
  form.domain_id.onchange = () => (form.category_id.innerHTML = categoryOptions(form.domain_id.value, ''));
  const del = $('[data-delete]', form);
  if (del) del.onclick = async () => { await api.remove('template', x.id); removeLocal('templates', x.id); s.close(); changed(); };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const d = formData(form); d.category_id = d.category_id ? Number(d.category_id) : null;
    try { upsertLocal('templates', await api.save('template', { ...d, id: existing?.id })); s.close(); toast('Template saved'); changed(); }
    catch (err) { toast(err.message, 'err'); }
  });
}

export function openPerson(id) {
  const existing = id ? person(id) : null;
  const p = existing ? { ...existing } : { role: 'member', active: true, is_external: false };
  const s = openSheet(existing ? 'Team member' : 'Add team member', `
    <form class="form">
      <label>Name<input name="name" required value="${esc(p.name)}"></label>
      <label>Email (used to log in and for reminders)<input type="email" name="email" value="${esc(p.email)}"></label>
      <div class="grid2">
        <label>Role<select name="role">${['admin', 'member', 'viewer'].map(r => opt(r, { admin: 'Admin – sees & edits everything', member: 'Member – own tasks', viewer: 'Viewer – read only' }[r], p.role)).join('')}</select></label>
        <label class="check-label"><input type="checkbox" name="is_external" ${p.is_external ? 'checked' : ''}> External</label>
        <label class="check-label"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}> Active</label>
      </div>
      <p class="muted small">${p.user_id ? '✓ Has signed in.' : 'Not signed in yet. After saving, give them access in Supabase → Authentication → Users → Add user (or they use "Email me a sign-in link" if e-mail login is set up).'}</p>
      <div class="row gap end"><button class="btn primary">Save</button></div>
    </form>`);
  $('form', s.body).addEventListener('submit', async e => {
    e.preventDefault();
    const d = formData(e.target);
    if (d.email) d.email = d.email.trim().toLowerCase();
    try { upsertLocal('people', await api.save('person', { ...d, id: existing?.id })); s.close(); toast('Saved'); changed(); }
    catch (err) { toast(err.message, 'err'); }
  });
}
