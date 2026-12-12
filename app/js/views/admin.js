// Admin pages: Overview (team at a glance), Person (everything one person has), Tasks (in progress + done), Daily history.
import { S, isAdmin, person, personName, domain, todayFor, dayStatus, dailyItemsOf, checksOf, ymdIn, isWorkingDay, openDailyCheck } from '../state.js';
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
      <a class="stat" href="#/tasks"><b>${working.length}</b><span>Tasks in progress</span></a>
      <a class="stat good" href="#/tasks"><b>${doneToday.length}</b><span>Tasks finished today</span></a>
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
          <div class="row gap">${avatar(p)}<div class="grow"><b>${esc(p.name)}</b><div class="small muted">${p.contract ? 'Contract · assigned tasks only' : st.state === 'work' ? `${st.done} of ${st.total} daily items done` : st.state === 'leave' ? 'On leave today' : st.state === 'off' ? 'Day off' : 'No daily items set'}</div></div>${p.contract ? '' : dayChip(st)}</div>
          ${st.state === 'work' ? `<div class="mini-bar"><span style="width:${Math.round(100 * st.done / st.total)}%"></span></div>` : ''}
          <ul class="mini-list">${st.state === 'work' ? items.map(i => { const c = openDailyCheck(p, i, d); return `<li class="${c?.done_at ? 'ok' : c ? 'started' : ''}">${c?.done_at ? '✓' : c ? '▶' : '○'} ${esc(i.title)}</li>`; }).join('') : ''}
            ${tasksToday.map(t => `<li class="${t.status === 'Done' ? 'ok' : statusKey(t) === 'working' ? 'started' : ''}">${t.status === 'Done' ? '✓' : statusKey(t) === 'working' ? '▶' : '○'} ${esc(t.title)} <span class="mini-tag">${t.status === 'Done' ? 'finished' : 'assigned'}</span></li>`).join('')}</ul>
        </button>`;
      }).join('') || '<p class="empty">No team members yet. Add them under Team.</p>'}</div>
    </section>
    <section class="panel"><div class="panel-head"><h2>Finished today</h2></div>
      ${doneToday.length ? `<ul class="tlist">${doneToday.map(doneRow).join('')}</ul>` : '<p class="empty">Nothing finished yet today.</p>'}</section>`}`;
  const uw = $('[data-upd-who]', el); if (uw) uw.onchange = () => (location.hash = '#/?view=updates' + (uw.value ? '&who=' + uw.value : ''));
  bindProof(el);
  const as = $('[data-assign]', el); if (as) as.onclick = () => openTaskForm();
  const rf = $('[data-refresh]', el); if (rf) rf.onclick = () => window.dispatchEvent(new Event('cc:refresh'));
  $$('[data-person-view]', el).forEach(b => b.onclick = () => (location.hash = `#/person?id=${b.dataset.personView}`));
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

// ---------------------------------------------------------------- shared rows
const hm = iso => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
const dayLabel = d => d === today() ? 'Today' : d === addDays(today(), -1) ? 'Yesterday' : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = d => !d ? '' : new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
const latest = (key, since) => S.updates.find(u => (u.task_id === key || u.item_id === key) && (!since || u.created_at >= since));

/** Everything a person has in progress and has finished (daily items + tasks). */
function workOf(p, days = 14) {
  const d = todayFor(p), from = addDays(d, -days + 1);
  const items = dailyItemsOf(p), allItems = S.dailyItems.filter(i => i.person_id === p.id);
  const itemTitle = id => allItems.find(i => i.id === id)?.title || 'Daily item';
  const inProgress = [
    ...items.map(i => ({ i, c: openDailyCheck(p, i, d) })).filter(x => x.c && !x.c.done_at).map(({ i, c }) => {
      const u = latest(i.id, c.day);
      return { p, kind: 'daily', title: i.title, since: c.carried ? `Since ${shortDay(c.day)}` : `Since ${hm(c.started_at || c.created_at)}`, note: u?.body, proof: u?.proof || [] };
    }),
    ...S.tasks.filter(t => t.owner_id === p.id && statusKey(t) === 'working').map(t => {
      const u = latest(t.id);
      return { p, kind: t.created_by === t.owner_id ? 'own' : 'task', title: t.title, open: t.id, since: t.started_at ? `Since ${shortDay(localDay(t.started_at))}` : '', note: u?.body, proof: u?.proof || [], desc: t.notes };
    }),
  ];
  const notStarted = S.tasks.filter(t => t.owner_id === p.id && statusKey(t) === 'todo')
    .map(t => ({ p, kind: t.created_by === t.owner_id ? 'own' : 'task', title: t.title, open: t.id, since: t.created_at ? `Added ${shortDay(localDay(t.created_at))}` : '', desc: t.notes }));
  const done = [
    ...S.dailyChecks.filter(c => c.person_id === p.id && c.done_at && c.day >= from)
      .map(c => ({ p, kind: 'daily', title: itemTitle(c.item_id), at: c.done_at, day: c.day, note: c.note, proof: c.proof || [] })),
    ...S.tasks.filter(t => t.owner_id === p.id && t.status === 'Done' && localDay(t.completed_at) >= from)
      .map(t => ({ p, kind: t.created_by === t.owner_id ? 'own' : 'task', title: t.title, open: t.id, at: t.completed_at, day: localDay(t.completed_at), note: t.done_note, proof: t.proof || [], desc: t.notes })),
  ].sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  return { inProgress, notStarted, done };
}
const KIND = { daily: 'Daily ops', own: 'Assigned task', task: 'Assigned task' };
const workRow = (x, { who = false, state } = {}) => `<li class="wk ${state}" ${x.open ? `data-open="${x.open}"` : ''}>
    <span class="wk-dot" aria-hidden="true">${state === 'done' ? '✓' : state === 'working' ? '▶' : ''}</span>
    <div class="grow">
      <div class="wk-title">${who ? `<b>${esc(x.p.name)}</b> · ` : ''}${esc(x.title)} <span class="mini-tag">${KIND[x.kind]}</span></div>
      ${(state === 'done' ? hm(x.at) : x.since) ? `<div class="wk-sub">${state === 'done' ? 'Done ' + esc(hm(x.at)) : esc(x.since)}</div>` : ''}
      ${x.desc ? `<div class="wk-desc">${esc(x.desc)}</div>` : ''}
      ${x.note ? `<div class="wk-note">${state === 'done' ? '' : '<span class="muted">Latest update: </span>'}${esc(x.note)}</div>` : ''}
      ${proofList(x.proof)}
    </div></li>`;
const doneGroups = (list, who) => { let last = ''; return list.map(x => { const h = x.day !== last ? `<li class="upd-day">${esc(dayLabel(x.day))}</li>` : ''; last = x.day; return h + workRow(x, { who, state: 'done' }); }).join(''); };

// ---------------------------------------------------------------- Person (click a card on the Overview)
export function renderPerson(el, rerender, params) {
  const p = person(params.get('id') || params.get('who'));
  if (!p) { el.innerHTML = '<p class="empty">Person not found. <a href="#/">Back to Overview</a></p>'; return; }
  const d = todayFor(p), st = dayStatus(p, d);
  const items = dailyItemsOf(p);
  const w = workOf(p);
  el.innerHTML = `
    <header class="page-head"><div class="row gap">${avatar(p)}<div><h1>${esc(p.name)}</h1><p class="sub">${p.contract ? 'Contract staff · assigned tasks only, no reminders' : st.state === 'work' ? `${st.done} of ${st.total} daily items done today` : st.state === 'leave' ? 'On leave today' : st.state === 'off' ? 'Day off today' : 'No daily items set'}</p></div></div>
      <div class="row gap"><a class="btn ghost" href="#/">← Overview</a><button class="btn primary" data-assign>＋ Assign task</button></div></header>

    ${p.contract ? '' : `<section class="panel"><div class="panel-head"><h2>Daily ops · today</h2><a class="small" href="#/team?edit=${p.id}">Edit list →</a></div>
      ${items.length ? `<ul class="wk-list">${items.map(i => { const c = openDailyCheck(p, i, d); const s = c?.done_at ? 'done' : c ? 'working' : 'todo';
        const u = s === 'working' ? latest(i.id, c.day) : null;
        const label = s === 'done' ? 'Done ' + hm(c.done_at) : s === 'working' ? (c.carried ? 'In progress since ' + shortDay(c.day) : 'In progress') : st.state === 'work' ? 'Not started' : '';
        return `<li class="wk ${s}"><span class="wk-dot">${s === 'done' ? '✓' : s === 'working' ? '▶' : ''}</span><div class="grow"><div class="wk-title">${esc(i.title)}</div>
          ${label ? `<div class="wk-sub ${s}">${esc(label)}</div>` : ''}
          ${s === 'done' && c.note ? `<div class="wk-note">${esc(c.note)}</div>` : ''}${u?.body ? `<div class="wk-note"><span class="muted">Latest update: </span>${esc(u.body)}</div>` : ''}${proofList(s === 'done' ? c.proof : u?.proof)}</div></li>`; }).join('')}</ul>`
        : '<p class="empty">No daily items set.</p>'}
      ${st.state !== 'work' && items.length ? `<p class="small muted">${st.state === 'leave' ? 'On leave today.' : 'Not a working day.'}</p>` : ''}
    </section>`}

    <section class="panel"><div class="panel-head"><h2>Assigned tasks · in progress</h2><span class="muted small">${w.inProgress.filter(x => x.kind !== 'daily').length}</span></div>
      ${w.inProgress.filter(x => x.kind !== 'daily').length ? `<ul class="wk-list">${w.inProgress.filter(x => x.kind !== 'daily').map(x => workRow(x, { state: 'working' })).join('')}</ul>` : '<p class="empty">None in progress.</p>'}
      ${w.notStarted.length ? `<h3 class="sub-h">Not started yet</h3><ul class="wk-list">${w.notStarted.map(x => workRow(x, { state: 'todo' })).join('')}</ul>` : ''}
    </section>

    <section class="panel"><div class="panel-head"><h2>Done · last 14 days</h2><span class="muted small">${w.done.length}</span></div>
      ${w.done.length ? `<ul class="wk-list">${doneGroups(w.done)}</ul>` : '<p class="empty">Nothing finished yet.</p>'}
    </section>
    ${p.contract ? '' : personStrip(p)}`;
  bindProof(el);
  $('[data-assign]', el).onclick = () => openTaskForm(null, { owner_id: p.id });
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button')) openTaskDetail(r.dataset.open); });
}

// ---------------------------------------------------------------- Tasks (everyone: in progress + done)
export function renderTasksAdmin(el, rerender, params) {
  if (params.get('who')) return renderPerson(el, rerender, params);
  const people = team();
  const all = people.map(p => workOf(p, 7));
  const inProgress = all.flatMap(w => w.inProgress);
  const notStarted = all.flatMap(w => w.notStarted);
  const done = all.flatMap(w => w.done).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  el.innerHTML = `
    <header class="page-head"><div><h1>Tasks</h1><p class="sub">Everyone's work: in progress and done</p></div>
      <button class="btn primary" data-assign>＋ Assign task</button></header>
    <div class="bar-row"><select data-who aria-label="Person"><option value="">See one person…</option>${people.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
      <span class="grow"></span><button class="btn ghost small" data-export>⇩ Excel</button><a class="btn ghost small" href="#/import">⇪ Import</a></div>
    <section class="panel"><div class="panel-head"><h2>In progress</h2><span class="muted small">${inProgress.length}</span></div>
      ${inProgress.length ? `<ul class="wk-list">${inProgress.map(x => workRow(x, { who: true, state: 'working' })).join('')}</ul>` : '<p class="empty">Nothing in progress.</p>'}
      ${notStarted.length ? `<h3 class="sub-h">Not started yet</h3><ul class="wk-list">${notStarted.map(x => workRow(x, { who: true, state: 'todo' })).join('')}</ul>` : ''}</section>
    <section class="panel"><div class="panel-head"><h2>Done · last 7 days</h2><span class="muted small">${done.length}</span></div>
      ${done.length ? `<ul class="wk-list">${doneGroups(done, true)}</ul>` : '<p class="empty">Nothing finished yet.</p>'}</section>`;
  bindProof(el);
  $('[data-assign]', el).onclick = () => openTaskForm();
  $('[data-who]', el).onchange = e => { if (e.target.value) location.hash = '#/person?id=' + e.target.value; };
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button')) openTaskDetail(r.dataset.open); });
  $('[data-export]', el).onclick = () => exportRows(`tasks-${today()}`, S.tasks.map(t => ({
    Task: t.title, Person: personName(t.owner_id), Status: STATUS_LABEL[t.status] || t.status,
    Added: (t.created_at || '').slice(0, 10), 'Added by': personName(t.created_by), Started: (t.started_at || '').slice(0, 10), Finished: (t.completed_at || '').slice(0, 10),
    'Completion note': t.done_note || '', Proof: (t.proof || []).map(x => x.url || x.label).join(' | '), Note: t.notes || '' })));
}

function personStrip(p) {
  const d = todayFor(p);
  const days = Array.from({ length: 7 }, (_, i) => addDays(d, i - 6));
  return `<section class="panel"><div class="panel-head"><h2>Daily ops · last 7 days</h2><a class="small" href="#/team?edit=${p.id}">Edit list →</a></div>
    <div class="week">${days.map(x => { const st = dayStatus(p, x); return `<div class="wd"><span class="small muted">${esc(new Date(x + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' }))}</span>${st.state === 'work' ? `<span class="chip-s ${st.done === st.total ? 'ok' : st.done ? 'part' : 'zero'}">${st.done}/${st.total}</span>` : `<span class="chip-s off">${st.state === 'leave' ? 'Leave' : 'Off'}</span>`}</div>`; }).join('')}</div>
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
