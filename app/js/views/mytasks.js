// "My tasks": the one simple screen a team member uses (the admin has it too, for his own tasks).
// Only the signed-in person's tasks. One obvious button per task: Start → Mark done.
import { S, domain, category, personName } from '../state.js';
import { api } from '../api.js';
import { esc, today, fmtDate, relDue, isOverdue, isOpen, byDeadline, openSheet, toast, safeUrl, $, $$ } from '../util.js';
import { upsertLocal } from '../state.js';
import { changed, renderDiscussion } from '../forms.js';

const PRIO = { P1: ['High', 'prio-P1'], P2: ['Medium', 'prio-P2'], P3: ['Low', 'prio-P3'] };
const doneRecently = t => t.status === 'Done' && (t.completed_at || t.updated_at || '').slice(0, 10) >= new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);

function actionButton(t) {
  if (t.status === 'Done') return `<button class="btn ghost small" data-act="reopen" data-id="${t.id}">↺ Not done yet</button>`;
  if (t.status === 'In progress') return `<button class="btn primary act-btn" data-act="done" data-id="${t.id}">✓ Mark done</button>`;
  return `<button class="btn teal act-btn" data-act="start" data-id="${t.id}">▶ Start</button>`;
}

function card(t) {
  const due = relDue(t.deadline, t.status);
  const [plabel, pcls] = PRIO[t.priority] || ['', ''];
  const cat = category(t.category_id);
  return `<li class="my-card ${isOverdue(t) ? 'overdue' : ''} ${t.status === 'Done' ? 'done' : ''}" style="--dc:${esc(domain(t.domain_id).color)}">
    <div class="my-main" data-open="${t.id}">
      <div class="my-title">${esc(t.title)}</div>
      <div class="my-meta"><span class="due ${due.cls}">${t.status === 'Done' ? 'Done' : isOverdue(t) ? esc(due.text) : 'Due ' + esc(fmtDate(t.deadline))}</span>
        ${plabel ? `<span class="pill ${pcls}">${plabel}</span>` : ''}${t.status === 'Blocked' ? '<span class="pill st-bl">Stuck</span>' : ''}
        <span class="muted">${esc(cat?.name || domain(t.domain_id).name)}${t.recurrence !== 'none' ? ' · repeats ' + esc(t.recurrence) : ''}</span></div>
      ${t.notes ? `<div class="my-notes">${esc(t.notes.length > 140 ? t.notes.slice(0, 140) + '…' : t.notes)}</div>` : ''}
    </div>
    <div class="my-act">${actionButton(t)}</div>
  </li>`;
}

const section = (title, list, empty, cls = '') => `<section class="my-sec ${cls}"><h2>${title} <span class="count">${list.length}</span></h2>
  ${list.length ? `<ul class="my-list">${list.map(card).join('')}</ul>` : `<p class="empty">${esc(empty)}</p>`}</section>`;

export function renderMyTasks(el) {
  const mine = S.tasks.filter(t => t.owner_id === S.me?.id);
  const overdue = mine.filter(isOverdue).sort(byDeadline);
  const doing = mine.filter(t => isOpen(t) && !isOverdue(t) && t.status === 'In progress').sort(byDeadline);
  const todo = mine.filter(t => isOpen(t) && !isOverdue(t) && t.status !== 'In progress').sort(byDeadline);
  const done = mine.filter(doneRecently).sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''));
  const first = (S.me?.name || '').split(' ')[0];

  el.innerHTML = `
    <header class="page-head"><div><h1>Hi ${esc(first)} 👋</h1>
      <p class="muted small">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))} ·
      ${overdue.length + todo.length + doing.length} open task${overdue.length + todo.length + doing.length === 1 ? '' : 's'}</p></div></header>
    ${overdue.length ? section('🔴 Late', overdue, '', 'late') : ''}
    ${section('▶ Working on', doing, 'Nothing started yet. Tap ▶ Start on a task below when you begin.')}
    ${section('📥 To do', todo, 'Nothing waiting for you. 🎉')}
    ${done.length ? `<details class="my-sec"><summary><h2>✓ Done recently <span class="count">${done.length}</span></h2></summary><ul class="my-list">${done.map(card).join('')}</ul></details>` : ''}`;

  $$('[data-act]', el).forEach(b => b.onclick = e => { e.stopPropagation(); act(b.dataset.id, b.dataset.act); });
  $$('[data-open]', el).forEach(c => c.onclick = () => openMyTask(c.dataset.open));
}

async function act(id, what, sheet) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const row = { id, status: { start: 'In progress', done: 'Done', reopen: 'In progress', stuck: 'Blocked' }[what] };
  if (what === 'start' && !t.start_date) row.start_date = today();
  try {
    const saved = await api.save('task', row);
    upsertLocal('tasks', saved);
    if (saved.status === 'Done' && saved.recurrence !== 'none') S.tasks = await api.refetch('task');
    toast({ start: 'Started 👍', done: saved.recurrence !== 'none' ? 'Done ✓ – next one added' : 'Done ✓', reopen: 'Moved back to Working on', stuck: 'Marked as stuck – Dinesh can see it' }[what]);
    sheet?.close(); changed();
  } catch (err) { toast(err.message, 'err'); }
}

// Simple read-only view of a task + the same action button + a message box to the admin.
function openMyTask(id) {
  const t = S.tasks.find(x => x.id === id); if (!t) return;
  const links = (t.links || []).filter(l => safeUrl(l.url));
  const s = openSheet('Task', `
    <div class="my-detail">
      <h3>${esc(t.title)}</h3>
      <dl class="kv">
        <dt>Due</dt><dd>${esc(fmtDate(t.deadline, true))} <span class="${relDue(t.deadline, t.status).cls}">(${esc(relDue(t.deadline, t.status).text)})</span></dd>
        <dt>Priority</dt><dd>${esc((PRIO[t.priority] || [t.priority])[0])}</dd>
        <dt>Area</dt><dd>${esc(domain(t.domain_id).name)}${category(t.category_id) ? ' · ' + esc(category(t.category_id).name) : ''}</dd>
        <dt>Status</dt><dd>${esc(t.status === 'Blocked' ? 'Stuck' : t.status)}</dd>
        <dt>Assigned by</dt><dd>${esc(personName(t.created_by))}</dd>
      </dl>
      ${t.notes ? `<p class="my-notes full">${esc(t.notes)}</p>` : ''}
      ${links.length ? `<p>${links.map(l => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">🔗 ${esc(l.label || l.url)}</a>`).join('<br>')}</p>` : ''}
      <div class="row gap">${actionButton(t)}${t.status !== 'Done' && t.status !== 'Blocked' ? `<button class="btn ghost small" data-act="stuck" data-id="${t.id}">⚠ I'm stuck</button>` : ''}</div>
      <p class="small muted">Questions or updates? Write them below. Dinesh sees them on the task.</p>
    </div>
    <section class="discussion" data-discussion></section>`);
  $$('[data-act]', s.body).forEach(b => b.onclick = () => act(t.id, b.dataset.act, s));
  renderDiscussion($('[data-discussion]', s.body), 'task', t.id);
}
