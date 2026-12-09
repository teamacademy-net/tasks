// Dashboard and My Day.
import { S, applyFilters, domain, isAdmin, personName, FEATURES } from '../state.js';
import { esc, today, fmtDate, isOverdue, isDueThisWeek, isDueToday, isOpen, byDeadline } from '../util.js';
import { filterBar, bindFilterBar, taskList, progressBar, domainDot } from '../components.js';
import { productAlerts, pctDone } from '../rules.js';

export function renderDashboard(el, rerender) {
  const tasks = applyFilters(S.tasks);
  const overdue = tasks.filter(isOverdue).sort(byDeadline);
  const week = tasks.filter(isDueThisWeek);
  const blocked = tasks.filter(t => t.status === 'Blocked');
  const productIssues = !FEATURES.academy ? [] : S.products.filter(p => !p.archived && (!S.filters.owner || p.owner_id === S.filters.owner) && productAlerts(p, today()).some(a => !a.kind.startsWith('stage_due')));
  const name = S.me?.name ? S.me.name.split(' ')[0] : '';
  const hour = new Date().getHours();

  el.innerHTML = `
    <header class="page-head"><div><p class="muted small">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p>
      <h1>${hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}${name ? ', ' + esc(name) : ''}</h1></div></header>
    ${filterBar()}
    <section class="kpis">
      <a class="kpi red" href="#/tasks?show=overdue"><b>${overdue.length}</b><span>Overdue</span></a>
      <a class="kpi amber" href="#/tasks?show=week"><b>${week.length}</b><span>Due this week</span></a>
      <a class="kpi orange" href="#/tasks?show=blocked"><b>${blocked.length}</b><span>Blocked</span></a>
      ${FEATURES.academy ? `<a class="kpi teal" href="#/academy"><b>${productIssues.length}</b><span>Academy alerts</span></a>` : ''}
    </section>

    <section class="card">
      <div class="row between"><h2>🔴 Overdue</h2>${overdue.length > 6 ? `<a href="#/tasks?show=overdue" class="small">See all ${overdue.length} →</a>` : ''}</div>
      ${taskList(overdue.slice(0, 6), 'No overdue tasks. 🎉')}
    </section>

    <section class="card">
      <h2>Progress by domain</h2>
      <div class="domains">${S.domains.map(d => {
        const dt = S.tasks.filter(t => t.domain_id === d.id && (!S.filters.owner || t.owner_id === S.filters.owner) && (!S.filters.priority || t.priority === S.filters.priority));
        const open = dt.filter(isOpen).length, od = dt.filter(isOverdue).length;
        return `<button class="domain-card ${S.filters.domain === d.id ? 'on' : ''}" data-filter="domain" data-val="${esc(d.id)}" style="--cc:${esc(d.color)}">
          <div class="row between"><b>${domainDot(d.id)} ${esc(d.name)}</b><b>${pctDone(dt)}%</b></div>
          ${progressBar(pctDone(dt), d.color)}
          <div class="small muted">${dt.length} tasks · ${open} open · <span class="${od ? 'red' : ''}">${od} overdue</span></div>
        </button>`;
      }).join('')}</div>
    </section>

    <section class="card">
      <div class="row between"><h2>Due in the next 7 days</h2><a href="#/tasks?show=week" class="small">Open list →</a></div>
      ${taskList(week.sort(byDeadline).slice(0, 8), 'Nothing due this week.')}
    </section>

    ${blocked.length ? `<section class="card"><h2>🚧 Blocked</h2>${taskList(blocked.sort(byDeadline))}</section>` : ''}

    ${productIssues.length ? `<section class="card"><div class="row between"><h2>🎓 Academy launch alerts</h2><a href="#/academy" class="small">Trackers →</a></div>
      <ul class="plain">${productIssues.slice(0, 8).map(p => `<li data-product="${p.id}" class="clickable"><b>${esc(p.name)}</b> <span class="muted small">${esc(personName(p.owner_id))}</span><br>
        <span class="small red">${productAlerts(p, today()).filter(a => !a.kind.startsWith('stage_due')).map(a => esc(a.text)).join(' · ')}</span></li>`).join('')}</ul></section>` : ''}

    ${initiativeStrip()}
  `;
  bindFilterBar(el, rerender);
}

function initiativeStrip() {
  const list = S.initiatives.filter(i => i.status !== 'Done' && (!S.filters.domain || i.domain_id === S.filters.domain))
    .sort((a, b) => (a.target_date || '9').localeCompare(b.target_date || '9')).slice(0, 5);
  if (!list.length) return '';
  return `<section class="card"><div class="row between"><h2>Initiatives</h2><a href="#/initiatives" class="small">Timeline →</a></div>
    <ul class="plain">${list.map(i => {
      const ts = S.tasks.filter(t => t.initiative_id === i.id);
      const late = i.target_date && i.target_date < today();
      return `<li class="clickable" data-initiative="${i.id}">${domainDot(i.domain_id)} <b>${esc(i.title)}</b>
        <span class="small ${late ? 'red' : 'muted'}">· target ${esc(fmtDate(i.target_date))}</span>${progressBar(pctDone(ts), domain(i.domain_id).color)}</li>`;
    }).join('')}</ul></section>`;
}

export function renderMyDay(el, rerender, params) {
  const everyone = isAdmin() && params.get('who') === 'all';
  const mine = S.tasks.filter(t => everyone || t.owner_id === S.me?.id);
  const overdue = mine.filter(isOverdue).sort(byDeadline);
  const todayList = mine.filter(isDueToday).sort(byDeadline);
  const doing = mine.filter(t => isOpen(t) && t.status === 'In progress' && t.deadline > today()).sort(byDeadline);
  const todo = mine.filter(t => isOpen(t) && t.status !== 'In progress' && t.deadline > today()).sort(byDeadline);
  const doneToday = mine.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) === today());
  const myStages = S.products.filter(p => !p.archived).flatMap(p => (p.stages || [])
    .filter(st => !['Done', 'Not applicable'].includes(st.status) && st.due_date && st.due_date <= today() && (everyone || st.assignee_id === S.me?.id || (!st.assignee_id && p.owner_id === S.me?.id)))
    .map(st => ({ p, st }))).sort((a, b) => a.st.due_date.localeCompare(b.st.due_date));

  el.innerHTML = `
    <header class="page-head"><div><h1>My Day</h1><p class="muted small">${esc(new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }))}</p></div>
      ${isAdmin() ? `<div class="seg small-seg"><a class="${everyone ? '' : 'on'}" href="#/myday">Me</a><a class="${everyone ? 'on' : ''}" href="#/myday?who=all">Everyone</a></div>` : ''}</header>
    ${!S.me?.id ? '<p class="card">Your login is not linked to a team member yet, so there is nothing assigned to you.</p>' : ''}
    <section class="card"><h2>🔴 Overdue <span class="count">${overdue.length}</span></h2>${taskList(overdue, 'Nothing overdue. 👏')}</section>
    <section class="card"><h2>📅 Due today <span class="count">${todayList.length}</span></h2>${taskList(todayList, 'Nothing due today.')}</section>
    ${myStages.length ? `<section class="card"><h2>🎓 Product stages due <span class="count">${myStages.length}</span></h2><ul class="plain">${myStages.map(({ p, st }) =>
      `<li class="clickable" data-product="${p.id}"><b>${esc(st.name)}</b> <span class="small muted">${esc(p.name)}</span> <span class="small ${st.due_date < today() ? 'red' : 'amber'}">· ${st.due_date < today() ? 'overdue since' : 'due'} ${esc(fmtDate(st.due_date))}</span></li>`).join('')}</ul></section>` : ''}
    <section class="card"><h2>▶ In progress <span class="count">${doing.length}</span></h2>${taskList(doing, 'Nothing else in progress.')}</section>
    <section class="card"><h2>📥 To do – assigned to ${everyone ? 'the team' : 'me'} <span class="count">${todo.length}</span></h2><p class="small muted">Tap <b>▶ Start</b> when you begin a task, and the circle when it's done.</p>${taskList(todo, 'Nothing waiting. 🎉')}</section>
    ${doneToday.length ? `<section class="card"><h2>✓ Done today <span class="count">${doneToday.length}</span></h2>${taskList(doneToday)}</section>` : ''}
  `;
}
