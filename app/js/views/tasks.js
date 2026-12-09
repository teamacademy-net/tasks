// Tasks: list, Kanban board and calendar.
import { S, applyFilters, domain, personName, canEditTask, upsertLocal, canChangeStatus } from '../state.js';
import { api } from '../api.js';
import { esc, today, ymd, parseYmd, fmtDate, isOverdue, isDueThisWeek, isOpen, byDeadline, relDue, STATUSES, toast, $, $$ } from '../util.js';
import { filterBar, bindFilterBar, taskList, prioPill } from '../components.js';
import { changed } from '../forms.js';
import { exportRows, taskExportRows } from '../importExport.js';

const SHOW = {
  open: ['Open', isOpen], overdue: ['Overdue', isOverdue], week: ['Due this week', isDueThisWeek],
  blocked: ['Blocked', t => t.status === 'Blocked'], done: ['Done', t => t.status === 'Done'], all: ['All', () => true],
};

export function renderTasks(el, rerender, params) {
  const view = params.get('view') || (params.get('show') ? 'list' : localStorage.getItem('cc_task_view')) || 'list';
  localStorage.setItem('cc_task_view', view);
  const show = SHOW[params.get('show')] ? params.get('show') : 'open';
  const q = (params.get('q') || '').toLowerCase();
  const link = (k, v) => { const p = new URLSearchParams(params); p.set(k, v); return '#/tasks?' + p.toString(); };

  let tasks = applyFilters(S.tasks).filter(t => !q || t.title.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q));
  const listTasks = tasks.filter(SHOW[show][1]).sort(byDeadline);

  el.innerHTML = `
    <header class="page-head"><h1>Tasks</h1>
      <div class="seg small-seg">${['list', 'board', 'calendar'].map(v => `<a class="${view === v ? 'on' : ''}" href="${link('view', v)}">${{ list: '☰ List', board: '▥ Board', calendar: '▦ Calendar' }[v]}</a>`).join('')}</div>
    </header>
    ${filterBar()}
    <div class="row gap wrap toolbar">
      <input type="search" class="search" placeholder="Search tasks…" value="${esc(params.get('q') || '')}" data-search>
      ${view === 'list' ? `<div class="chips">${Object.entries(SHOW).map(([k, [label, fn]]) =>
        `<a class="chip ${show === k ? 'on' : ''}" href="${link('show', k)}">${label} <small>${tasks.filter(fn).length}</small></a>`).join('')}</div>` : ''}
      <button class="btn ghost small" data-export>⇩ Excel</button>
    </div>
    <div data-body></div>`;

  const body = $('[data-body]', el);
  if (view === 'board') renderBoard(body, tasks.filter(t => t.status !== 'Done' || (t.completed_at || '') >= ymdDaysAgo(14)));
  else if (view === 'calendar') renderCalendar(body, tasks, params, link);
  else body.innerHTML = `<p class="muted small">${listTasks.length} ${SHOW[show][0].toLowerCase()} task(s)</p>` + taskList(listTasks, 'No tasks match.');

  bindFilterBar(el, rerender);
  const s = $('[data-search]', el);
  s.addEventListener('change', () => { const p = new URLSearchParams(params); p.set('q', s.value); location.hash = '#/tasks?' + p.toString(); });
  $('[data-export]', el).onclick = () => exportRows(`tasks-${view}-${today()}`, taskExportRows(view === 'list' ? listTasks : tasks.sort(byDeadline)));
}

const ymdDaysAgo = n => { const d = new Date(); d.setDate(d.getDate() - n); return d.toISOString(); };

function card(t) {
  const due = relDue(t.deadline, t.status);
  return `<div class="kcard" draggable="${canChangeStatus(t)}" data-task="${t.id}" style="--dc:${esc(domain(t.domain_id).color)}">
    <div class="title">${esc(t.title)}</div>
    <div class="row between small"><span class="muted">${esc(personName(t.owner_id))}</span><span class="due ${due.cls}">${esc(due.text)}</span></div>
    <div class="row between small">${prioPill(t.priority)}
      ${canChangeStatus(t) ? `<select class="mini" data-move="${t.id}" aria-label="Move to">${STATUSES.map(s => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select>` : ''}</div>
  </div>`;
}

async function moveTask(id, status) {
  const t = S.tasks.find(x => x.id === id);
  if (!t || t.status === status) return;
  try {
    const saved = await api.save('task', { id, status });
    upsertLocal('tasks', saved);
    if (status === 'Done' && saved.recurrence !== 'none') S.tasks = await api.refetch('task');
    changed();
  } catch (err) { toast(err.message, 'err'); }
}

function renderBoard(el, tasks) {
  el.innerHTML = `<div class="board">${STATUSES.map(s => {
    const col = tasks.filter(t => t.status === s).sort(byDeadline);
    return `<section class="col" data-col="${s}"><h3>${s} <span class="count">${col.length}</span></h3>${col.map(card).join('') || '<p class="muted small">—</p>'}</section>`;
  }).join('')}</div><p class="muted small">Each person moves their own tasks; this board shows you where everything stands. Done shows the last 14 days.</p>`;
  $$('[data-move]', el).forEach(sel => {
    sel.addEventListener('click', e => e.stopPropagation());
    sel.addEventListener('change', () => moveTask(sel.dataset.move, sel.value));
  });
  $$('.kcard', el).forEach(c => c.addEventListener('dragstart', e => e.dataTransfer.setData('text/plain', c.dataset.task)));
  $$('.col', el).forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', e => { e.preventDefault(); col.classList.remove('drop'); moveTask(e.dataTransfer.getData('text/plain'), col.dataset.col); });
  });
}

function renderCalendar(el, tasks, params, link) {
  const month = params.get('month') || today().slice(0, 7);
  const first = parseYmd(month + '-01');
  const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7)); // Monday-start grid
  const prev = new Date(first); prev.setMonth(prev.getMonth() - 1);
  const next = new Date(first); next.setMonth(next.getMonth() + 1);
  const sel = params.get('day') || (month === today().slice(0, 7) ? today() : month + '-01');
  const byDay = {};
  tasks.forEach(t => (byDay[t.deadline] = byDay[t.deadline] || []).push(t));
  const days = [];
  for (let i = 0; i < 42; i++) { const d = new Date(start); d.setDate(start.getDate() + i); days.push(ymd(d)); }
  el.innerHTML = `
    <div class="row between cal-head">
      <a class="btn ghost small" href="${link('month', ymd(prev).slice(0, 7))}">‹</a>
      <b>${esc(first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }))}</b>
      <a class="btn ghost small" href="${link('month', ymd(next).slice(0, 7))}">›</a></div>
    <div class="cal">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<div class="dow">${d}</div>`).join('')}
      ${days.map(d => {
        const list = byDay[d] || [];
        const p = new URLSearchParams(params); p.set('day', d); p.set('month', month);
        return `<a href="#/tasks?${p}" class="day ${d.slice(0, 7) !== month ? 'other' : ''} ${d === today() ? 'today' : ''} ${d === sel ? 'sel' : ''}">
          <span class="n">${+d.slice(8)}</span>
          <span class="marks">${list.slice(0, 4).map(t => `<i class="${isOverdue(t) ? 'od' : ''} ${t.status === 'Done' ? 'dn' : ''}" style="background:${esc(domain(t.domain_id).color)}"></i>`).join('')}${list.length > 4 ? '<small>+</small>' : ''}</span>
          <span class="titles">${list.slice(0, 3).map(t => `<span style="--dc:${esc(domain(t.domain_id).color)}">${esc(t.title)}</span>`).join('')}</span></a>`;
      }).join('')}</div>
    <h3>${esc(fmtDate(sel, true))}</h3>${taskList((byDay[sel] || []).sort(byDeadline), 'No deadlines on this day.')}`;
}
