// Admin pages: Overview (team at a glance), Tasks (To do / Working on it / Done), Daily history.
import { S, isAdmin, person, personName, domain, todayFor, dayStatus, dailyItemsOf, checksOf, ymdIn, isWorkingDay } from '../state.js';
import { esc, fmtDate, fmtDateTime, today, localDay, $, $$ } from '../util.js';
import { isPending, dueText, avatar, openTaskForm, openTaskDetail, proofList, bindProof, statusKey, STATUS_LABEL, openDays } from '../work.js';
import { exportRows } from '../importExport.js';

const team = () => S.people.filter(p => p.active !== false && !p.is_external && p.role === 'member').sort((a, b) => (a.role === 'admin') - (b.role === 'admin') || a.name.localeCompare(b.name));
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dayChip = st => st.state === 'leave' ? '<span class="chip-s leave">On leave</span>'
  : st.state === 'off' ? '<span class="chip-s off">Day off</span>'
  : st.state === 'none' ? '<span class="chip-s off">No daily tasks</span>'
  : `<span class="chip-s ${st.done === st.total ? 'ok' : st.done ? 'part' : 'zero'}">${st.done}/${st.total} daily work</span>`;

// ---------------------------------------------------------------- Today
export function renderOverview(el, rerender, params) {
  const view = params?.get('view') === 'updates' ? 'updates' : 'team';
  const people = team();
  const todo = S.tasks.filter(t => statusKey(t) === 'todo');
  const working = S.tasks.filter(t => statusKey(t) === 'working');
  const doneToday = S.tasks.filter(t => t.status === 'Done' && localDay(t.completed_at) === today());
  const atWork = people.map(p => ({ p, st: dayStatus(p, todayFor(p)) })).filter(x => x.st.state === 'work');
  const dailyDone = atWork.reduce((s, x) => s + x.st.done, 0), dailyTotal = atWork.reduce((s, x) => s + x.st.total, 0);

  el.innerHTML = `
    <header class="page-head"><div><h1>Overview</h1><p class="sub">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p></div>
      <div class="row gap"><button class="btn ghost" data-refresh title="Load the latest">↻ Refresh</button>${isAdmin() ? '<button class="btn primary" data-assign>＋ Assign task</button>' : ''}</div></header>
    <div class="stats">
      <div class="stat"><b>${dailyTotal ? Math.round(100 * dailyDone / dailyTotal) : 0}%</b><span>Checklists done today<br><small>${dailyDone} of ${dailyTotal} items</small></span></div>
      <a class="stat" href="#/tasks?show=todo"><b>${todo.length}</b><span>Tasks to do</span></a>
      <a class="stat" href="#/tasks?show=working"><b>${working.length}</b><span>Working on it</span></a>
      <a class="stat good" href="#/tasks?show=done"><b>${doneToday.length}</b><span>Finished today</span></a>
    </div>
    <div class="tabs ov-tabs"><a class="${view === 'team' ? 'on' : ''}" href="#/">Team today</a><a class="${view === 'updates' ? 'on' : ''}" href="#/?view=updates">Updates <span class="count">${S.updates.filter(u => localDay(u.created_at) === today()).length}</span></a></div>
    ${view === 'updates' ? updatesFeed(params) : `
    <section class="panel"><div class="panel-head"><h2>Team today</h2><a class="small" href="#/history">Daily history →</a></div>
      <div class="people-grid">${people.map(p => {
        const d = todayFor(p), st = dayStatus(p, d);
        const mine = S.tasks.filter(t => t.owner_id === p.id && isPending(t));
        const wN = mine.filter(t => statusKey(t) === 'working').length;
        const tasksToday = S.tasks.filter(t => t.owner_id === p.id && (t.status !== 'Done' || localDay(t.completed_at) === today()))
          .sort((a, b) => (a.status === 'Done') - (b.status === 'Done') || (a.created_at || '').localeCompare(b.created_at || ''));
        const items = dailyItemsOf(p), checks = checksOf(p, d);
        return `<button class="pcard" data-person-view="${p.id}">
          <div class="row gap">${avatar(p)}<div class="grow"><b>${esc(p.name)}</b><div class="small muted">${st.state === 'work' ? `${st.done} of ${st.total} daily items done` : st.state === 'leave' ? 'On leave today' : st.state === 'off' ? 'Day off' : 'No daily items set'}</div></div>${dayChip(st)}</div>
          ${st.state === 'work' ? `<div class="mini-bar"><span style="width:${Math.round(100 * st.done / st.total)}%"></span></div>` : ''}
          <ul class="mini-list">${st.state === 'work' ? items.map(i => { const c = checks.find(x => x.item_id === i.id); return `<li class="${c?.done_at ? 'ok' : c ? 'started' : ''}">${c?.done_at ? '✓' : c ? '▶' : '○'} ${esc(i.title)}</li>`; }).join('') : ''}
            ${tasksToday.map(t => `<li class="${t.status === 'Done' ? 'ok' : statusKey(t) === 'working' ? 'started' : ''}">${t.status === 'Done' ? '✓' : statusKey(t) === 'working' ? '▶' : '○'} ${esc(t.title)} <span class="mini-tag">${t.status === 'Done' ? 'finished' : t.created_by === t.owner_id ? 'own task' : 'task'}</span></li>`).join('')}</ul>
        </button>`;
      }).join('') || '<p class="empty">No team members yet. Add them under Team.</p>'}</div>
    </section>
    <section class="panel"><div class="panel-head"><h2>Finished today</h2></div>
      ${doneToday.length ? `<ul class="tlist">${doneToday.map(doneRow).join('')}</ul>` : '<p class="empty">Nothing finished yet today.</p>'}</section>`}`;
  const uw = $('[data-upd-who]', el); if (uw) uw.onchange = () => (location.hash = '#/?view=updates' + (uw.value ? '&who=' + uw.value : ''));
  bindProof(el);
  const as = $('[data-assign]', el); if (as) as.onclick = () => openTaskForm();
  const rf = $('[data-refresh]', el); if (rf) rf.onclick = () => window.dispatchEvent(new Event('cc:refresh'));
  $$('[data-person-view]', el).forEach(b => b.onclick = () => (location.hash = `#/tasks?who=${b.dataset.personView}`));
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button.link')) openTaskDetail(r.dataset.open); });
}

// Progress updates and completion notes from everyone, newest first.
function updatesFeed(params) {
  const who = params?.get('who') || '';
  const list = S.updates.filter(u => !who || u.person_id === who);
  const dayLabel = d => d === today() ? 'Today' : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  let last = '';
  return `<section class="panel">
    <div class="panel-head"><h2>Updates</h2><select data-upd-who aria-label="Person"><option value="">Everyone</option>${team().map(x => `<option value="${x.id}" ${x.id === who ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
    <p class="small muted">What people wrote when they pressed Finish: progress updates on work that's still going on, and notes when they finished.</p>
    ${list.length ? `<ul class="upd-feed">${list.map(u => { const d = localDay(u.created_at); const head = d !== last ? `<li class="upd-day">${esc(dayLabel(d))}</li>` : ''; last = d;
      return head + `<li class="upd" ${u.task_id ? `data-open="${u.task_id}"` : ''}>${avatar(person(u.person_id), 'sm')}
        <div class="grow"><div><b>${esc(personName(u.person_id))}</b> <span class="muted">·</span> ${esc(u.title)} <span class="pill ${u.finished ? 'pill-done' : 'pill-working'}">${u.finished ? 'Finished' : 'In progress'}</span></div>
          ${u.body ? `<div class="upd-text">${esc(u.body)}</div>` : ''}${proofList(u.proof)}</div>
        <span class="small muted nowrap">${esc(new Date(u.created_at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }))}</span></li>`; }).join('')}</ul>`
      : '<p class="empty">No updates yet. They appear here when someone presses Finish and writes what they did.</p>'}
  </section>`;
}

const doneRow = t => `<li class="trow" data-open="${t.id}">${avatar(person(t.owner_id), 'sm')}
  <div class="grow"><div class="tt">${esc(t.title)}</div><div class="tm muted">${esc(personName(t.owner_id))} · ${esc(fmtDateTime(t.completed_at))}${t.done_note ? ` · “${esc(t.done_note)}”` : ''}</div>${proofList(t.proof)}</div>
  <span class="pill pill-done">Done</span></li>`;

// ---------------------------------------------------------------- Tasks (To do / Working on it / Done)
export function renderTasksAdmin(el, rerender, params) {
  const show = ['todo', 'working', 'done'].includes(params.get('show')) ? params.get('show') : 'todo';
  const who = params.get('who') || '';
  const q = (params.get('q') || '').toLowerCase();
  const link = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); return '#/tasks?' + p; };
  let list = S.tasks.filter(t => (!who || t.owner_id === who) && (!q || t.title.toLowerCase().includes(q)));
  const counts = { todo: 0, working: 0, done: 0 }; list.forEach(t => counts[statusKey(t)]++);
  list = list.filter(t => statusKey(t) === show).sort(show === 'done'
    ? (a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')
    : (a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const p = who ? person(who) : null;

  el.innerHTML = `
    <header class="page-head"><div><h1>${p ? esc(p.name) + "'s tasks" : 'Tasks'}</h1><p class="sub">One-time tasks · reminders go out after 3 days, then weekly</p></div>
      <div class="row gap">${isAdmin() ? '<a class="btn ghost" href="#/import">⇪ Import</a><button class="btn primary" data-assign>＋ Assign task</button>' : ''}</div></header>
    <div class="toolbar">
      <div class="tabs">${[['todo', 'To do'], ['working', 'Working on it'], ['done', 'Done']].map(([k, l]) => `<a class="${show === k ? 'on' : ''}" href="${link('show', k)}">${l} <span class="count">${counts[k]}</span></a>`).join('')}</div>
      <select data-who aria-label="Person"><option value="">Everyone</option>${team().map(x => `<option value="${x.id}" ${x.id === who ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <input type="search" data-q placeholder="Search…" value="${esc(params.get('q') || '')}">
      <button class="btn ghost small" data-export>⇩ Excel</button>
    </div>
    ${p ? personStrip(p) : ''}
    <section class="panel flush">
      ${list.length ? `<table class="table"><thead><tr><th>Task</th><th>Person</th><th>${show === 'done' ? 'Finished' : 'Open for'}</th><th>${show === 'done' ? 'Note / proof' : 'Added by'}</th></tr></thead><tbody>
        ${list.map(t => { const d = openDays(t); return `<tr data-open="${t.id}">
          <td><b>${esc(t.title)}</b>${show === 'working' && t.started_at ? `<div class="small muted">${esc(dueText(t))}</div>` : ''}</td>
          <td><span class="row gap">${avatar(person(t.owner_id), 'sm')}${esc(personName(t.owner_id))}</span></td>
          <td class="${show !== 'done' && d >= 7 ? 'red' : ''}">${show === 'done' ? esc(fmtDateTime(t.completed_at)) : `${d} day${d === 1 ? '' : 's'}${d >= 7 ? ' ⚠️' : ''}`}</td>
          <td>${show === 'done' ? `${t.done_note ? `<div class="small">“${esc(t.done_note)}”</div>` : ''}${proofList(t.proof) || (t.done_note ? '' : '<span class="muted small">—</span>')}`
            : `<span class="small muted">${t.created_by === t.owner_id ? 'Self' : esc(personName(t.created_by))}</span>`}</td></tr>`; }).join('')}
      </tbody></table>` : `<p class="empty">${show === 'done' ? 'Nothing finished yet.' : show === 'working' ? 'Nobody has started a task yet.' : 'Nothing waiting. 🎉'}</p>`}
    </section>`;
  bindProof(el);
  const as = $('[data-assign]', el); if (as) as.onclick = () => openTaskForm(null, who ? { owner_id: who } : {});
  $('[data-who]', el).onchange = e => (location.hash = link('who', e.target.value));
  const qi = $('[data-q]', el); qi.onchange = () => (location.hash = link('q', qi.value.trim()));
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button.link')) openTaskDetail(r.dataset.open); });
  $('[data-export]', el).onclick = () => exportRows(`tasks-${show}-${today()}`, list.map(t => ({
    Task: t.title, Person: personName(t.owner_id), Status: STATUS_LABEL[t.status] || t.status,
    Added: (t.created_at || '').slice(0, 10), 'Added by': personName(t.created_by), Started: (t.started_at || '').slice(0, 10), Finished: (t.completed_at || '').slice(0, 10),
    'Completion note': t.done_note || '', Proof: (t.proof || []).map(x => x.url || x.label).join(' | '), Details: t.notes || '' })));
}

function personStrip(p) {
  const d = todayFor(p);
  const days = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6));
  return `<section class="panel"><div class="panel-head"><h2>Daily checklist · last 7 days</h2><a class="small" href="#/team?edit=${p.id}">Edit ${esc(p.name)}'s daily list →</a></div>
    <div class="week">${days.map(x => { const st = dayStatus(p, x); return `<div class="wd"><span class="small muted">${esc(new Date(x + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</span>${dayChip(st)}</div>`; }).join('')}</div>
    ${dailyItemsOf(p).length ? '' : '<p class="small muted">No daily tasks set.</p>'}</section>`;
}

// ---------------------------------------------------------------- Daily history
export function renderHistory(el, rerender, params) {
  const span = Number(params.get('days') || 14);
  const end = ymdIn('Asia/Kolkata');
  const days = Array.from({ length: span }, (_, i) => addDays(end, i - span + 1)).reverse();
  const people = team().filter(p => dailyItemsOf(p).length);
  el.innerHTML = `
    <header class="page-head"><div><h1>Daily history</h1><p class="sub">Daily tasks ticked per person and day</p></div>
      <div class="tabs">${[7, 14, 30].map(n => `<a class="${span === n ? 'on' : ''}" href="#/history?days=${n}">${n} days</a>`).join('')}</div></header>
    <section class="panel flush scroll-x">
      ${people.length ? `<table class="table grid"><thead><tr><th>Day</th>${people.map(p => `<th>${avatar(p, 'sm')} ${esc(p.name)}</th>`).join('')}</tr></thead><tbody>
        ${days.map(d => `<tr><td class="nowrap">${esc(new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }))}</td>
          ${people.map(p => { const st = dayStatus(p, d); const missed = st.state === 'work' ? dailyItemsOf(p).filter(i => !checksOf(p, d).some(c => c.item_id === i.id && c.done_at)).map(i => i.title) : [];
            return `<td title="${esc(missed.length ? 'Missed: ' + missed.join(', ') : '')}">${dayChip(st)}${missed.length && missed.length < st.total && d < end ? `<div class="tiny muted">missed: ${esc(missed.join(', '))}</div>` : ''}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table>` : '<p class="empty">No one has daily tasks yet. Set them under Team.</p>'}
    </section>
    <p class="small muted">Missed days stay recorded here; they never pile up on the person's list.</p>`;
}
