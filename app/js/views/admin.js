// Admin pages: Today (team at a glance), Tasks (Pending / Done), Daily history.
import { S, isAdmin, person, personName, domain, todayFor, dayStatus, dailyItemsOf, checksOf, ymdIn, isWorkingDay } from '../state.js';
import { esc, fmtDate, fmtDateTime, today, $, $$ } from '../util.js';
import { isPending, isLate, dueText, avatar, openTaskForm, openTaskDetail, proofList, bindProof } from '../work.js';
import { exportRows } from '../importExport.js';

const team = () => S.people.filter(p => p.active !== false && !p.is_external && p.role !== 'viewer').sort((a, b) => (a.role === 'admin') - (b.role === 'admin') || a.name.localeCompare(b.name));
const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dayChip = st => st.state === 'leave' ? '<span class="chip-s leave">On leave</span>'
  : st.state === 'off' ? '<span class="chip-s off">Day off</span>'
  : st.state === 'none' ? '<span class="chip-s off">No daily tasks</span>'
  : `<span class="chip-s ${st.done === st.total ? 'ok' : st.done ? 'part' : 'zero'}">${st.done}/${st.total} daily</span>`;

// ---------------------------------------------------------------- Today
export function renderOverview(el) {
  const people = team();
  const pending = S.tasks.filter(isPending);
  const late = pending.filter(isLate);
  const doneToday = S.tasks.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) === today());
  const working = people.map(p => ({ p, st: dayStatus(p, todayFor(p)) })).filter(x => x.st.state === 'work');
  const dailyDone = working.reduce((s, x) => s + x.st.done, 0), dailyTotal = working.reduce((s, x) => s + x.st.total, 0);

  el.innerHTML = `
    <header class="page-head"><div><h1>Today</h1><p class="sub">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}</p></div>
      ${isAdmin() ? '<button class="btn primary" data-assign>＋ Assign task</button>' : ''}</header>
    <div class="stats">
      <div class="stat"><b>${dailyTotal ? Math.round(100 * dailyDone / dailyTotal) : 0}%</b><span>Daily tasks done today<br><small>${dailyDone} of ${dailyTotal}</small></span></div>
      <a class="stat" href="#/tasks?show=pending"><b>${pending.length}</b><span>Pending tasks</span></a>
      <a class="stat ${late.length ? 'bad' : ''}" href="#/tasks?show=late"><b>${late.length}</b><span>Late</span></a>
      <a class="stat good" href="#/tasks?show=done"><b>${doneToday.length}</b><span>Finished today</span></a>
    </div>
    <section class="panel"><div class="panel-head"><h2>Team</h2><a class="small" href="#/history">Daily history →</a></div>
      <div class="people-grid">${people.map(p => {
        const d = todayFor(p), st = dayStatus(p, d);
        const mine = S.tasks.filter(t => t.owner_id === p.id && isPending(t));
        const lateN = mine.filter(isLate).length;
        const items = dailyItemsOf(p), checks = checksOf(p, d);
        return `<button class="pcard" data-person-view="${p.id}">
          <div class="row gap">${avatar(p)}<div class="grow"><b>${esc(p.name)}</b><div class="small muted">${mine.length} pending${lateN ? ` · <span class="red">${lateN} late</span>` : ''}</div></div>${dayChip(st)}</div>
          ${st.state === 'work' ? `<div class="mini-bar"><span style="width:${Math.round(100 * st.done / st.total)}%"></span></div>
            <ul class="mini-list">${items.map(i => `<li class="${checks.some(c => c.item_id === i.id) ? 'ok' : ''}">${checks.some(c => c.item_id === i.id) ? '✓' : '○'} ${esc(i.title)}</li>`).join('')}</ul>` : ''}
        </button>`;
      }).join('') || '<p class="empty">No team members yet. Add them under Team.</p>'}</div>
    </section>
    <section class="panel"><div class="panel-head"><h2>Finished today</h2></div>
      ${doneToday.length ? `<ul class="tlist">${doneToday.map(doneRow).join('')}</ul>` : '<p class="empty">Nothing finished yet today.</p>'}</section>`;
  bindProof(el);
  const as = $('[data-assign]', el); if (as) as.onclick = () => openTaskForm();
  $$('[data-person-view]', el).forEach(b => b.onclick = () => (location.hash = `#/tasks?who=${b.dataset.personView}`));
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button.link')) openTaskDetail(r.dataset.open); });
}

const doneRow = t => `<li class="trow" data-open="${t.id}">${avatar(person(t.owner_id), 'sm')}
  <div class="grow"><div class="tt">${esc(t.title)}</div><div class="tm muted">${esc(personName(t.owner_id))} · ${esc(fmtDateTime(t.completed_at))}${t.done_note ? ` · “${esc(t.done_note)}”` : ''}</div>${proofList(t.proof)}</div>
  <span class="pill pill-done">Done</span></li>`;

// ---------------------------------------------------------------- Tasks (Pending / Done)
export function renderTasksAdmin(el, rerender, params) {
  const show = params.get('show') || 'pending';
  const who = params.get('who') || '';
  const q = (params.get('q') || '').toLowerCase();
  const link = (k, v) => { const p = new URLSearchParams(params); v ? p.set(k, v) : p.delete(k); return '#/tasks?' + p; };
  let list = S.tasks.filter(t => (!who || t.owner_id === who) && (!q || t.title.toLowerCase().includes(q)));
  const counts = { pending: list.filter(isPending).length, late: list.filter(isLate).length, done: list.filter(t => t.status === 'Done').length };
  list = show === 'done' ? list.filter(t => t.status === 'Done').sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''))
    : list.filter(show === 'late' ? isLate : isPending).sort((a, b) => (isLate(b) - isLate(a)) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  const p = who ? person(who) : null;

  el.innerHTML = `
    <header class="page-head"><div><h1>${p ? esc(p.name) + "'s tasks" : 'Tasks'}</h1><p class="sub">One-time tasks for the whole team</p></div>
      ${isAdmin() ? '<button class="btn primary" data-assign>＋ Assign task</button>' : ''}</header>
    <div class="toolbar">
      <div class="tabs">${[['pending', 'Pending'], ['late', 'Late'], ['done', 'Done']].map(([k, l]) => `<a class="${show === k ? 'on' : ''}" href="${link('show', k)}">${l} <span class="count">${counts[k]}</span></a>`).join('')}</div>
      <select data-who aria-label="Person"><option value="">Everyone</option>${team().map(x => `<option value="${x.id}" ${x.id === who ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <input type="search" data-q placeholder="Search…" value="${esc(params.get('q') || '')}">
      <button class="btn ghost small" data-export>⇩ Excel</button>
    </div>
    ${p ? personStrip(p) : ''}
    <section class="panel flush">
      ${list.length ? `<table class="table"><thead><tr><th>Task</th><th>Person</th><th>${show === 'done' ? 'Finished' : 'Deadline'}</th><th>${show === 'done' ? 'Note / proof' : 'Added'}</th></tr></thead><tbody>
        ${list.map(t => `<tr data-open="${t.id}" class="${isLate(t) ? 'late' : ''}">
          <td><b>${esc(t.title)}</b>${t.remind_weekly ? ' <span class="muted small" title="Weekly reminder">⏰</span>' : ''}<div class="small muted">${esc(domain(t.domain_id).name)}</div></td>
          <td><span class="row gap">${avatar(person(t.owner_id), 'sm')}${esc(personName(t.owner_id))}</span></td>
          <td class="${isLate(t) ? 'red' : ''}">${esc(show === 'done' ? fmtDateTime(t.completed_at) : dueText(t))}</td>
          <td>${show === 'done' ? `${t.done_note ? `<div class="small">“${esc(t.done_note)}”</div>` : ''}${proofList(t.proof) || (t.done_note ? '' : '<span class="muted small">—</span>')}`
            : `<span class="small muted">${esc(fmtDate((t.created_at || '').slice(0, 10)))}${t.created_by === t.owner_id ? ' · self' : ''}</span>`}</td></tr>`).join('')}
      </tbody></table>` : `<p class="empty">${show === 'done' ? 'Nothing finished yet.' : 'Nothing pending. 🎉'}</p>`}
    </section>`;
  bindProof(el);
  const as = $('[data-assign]', el); if (as) as.onclick = () => openTaskForm(null, who ? { owner_id: who } : {});
  $('[data-who]', el).onchange = e => (location.hash = link('who', e.target.value));
  const qi = $('[data-q]', el); qi.onchange = () => (location.hash = link('q', qi.value.trim()));
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button.link')) openTaskDetail(r.dataset.open); });
  $('[data-export]', el).onclick = () => exportRows(`tasks-${show}-${today()}`, list.map(t => ({
    Task: t.title, Person: personName(t.owner_id), Business: domain(t.domain_id).name, Status: t.status === 'Done' ? 'Done' : 'Pending',
    Deadline: t.deadline || '', Added: (t.created_at || '').slice(0, 10), 'Added by': personName(t.created_by), Finished: (t.completed_at || '').slice(0, 10),
    'Completion note': t.done_note || '', Proof: (t.proof || []).map(x => x.url || x.label).join(' | '), Details: t.notes || '' })));
}

function personStrip(p) {
  const d = todayFor(p);
  const days = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6));
  return `<section class="panel"><div class="panel-head"><h2>Daily tasks · last 7 days</h2><a class="small" href="#/team?edit=${p.id}">Edit ${esc(p.name)}'s daily list →</a></div>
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
          ${people.map(p => { const st = dayStatus(p, d); const missed = st.state === 'work' ? dailyItemsOf(p).filter(i => !checksOf(p, d).some(c => c.item_id === i.id)).map(i => i.title) : [];
            return `<td title="${esc(missed.length ? 'Missed: ' + missed.join(', ') : '')}">${dayChip(st)}${missed.length && missed.length < st.total && d < end ? `<div class="tiny muted">missed: ${esc(missed.join(', '))}</div>` : ''}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table>` : '<p class="empty">No one has daily tasks yet. Set them under Team.</p>'}
    </section>
    <p class="small muted">Missed days stay recorded here; they never pile up on the person's list.</p>`;
}
