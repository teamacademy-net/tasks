// Initiatives: cards + timeline (Gantt).
import { S, domain, personName, canWrite } from '../state.js';
import { esc, today, fmtDate, parseYmd, ymd, $ } from '../util.js';
import { progressBar, domainDot, statusPill } from '../components.js';
import { pctDone } from '../rules.js';
import { exportRows } from '../importExport.js';

export function renderInitiatives(el, rerender, params) {
  const view = params.get('view') || 'timeline';
  const dom = S.filters.domain;
  const list = S.initiatives.filter(i => !dom || i.domain_id === dom)
    .sort((a, b) => (a.status === 'Done') - (b.status === 'Done') || (a.target_date || '9').localeCompare(b.target_date || '9'));

  el.innerHTML = `
    <header class="page-head"><h1>Initiatives</h1>
      <div class="seg small-seg"><a class="${view === 'timeline' ? 'on' : ''}" href="#/initiatives?view=timeline">Timeline</a><a class="${view === 'cards' ? 'on' : ''}" href="#/initiatives?view=cards">Cards</a></div></header>
    <div class="chips scroll-x">
      <button class="chip ${!dom ? 'on' : ''}" data-dom="">All</button>
      ${S.domains.map(d => `<button class="chip ${dom === d.id ? 'on' : ''}" data-dom="${esc(d.id)}">${domainDot(d.id)}${esc(d.name)}</button>`).join('')}
    </div>
    <div class="row gap toolbar">${canWrite() ? '<button class="btn primary small" data-new-initiative>+ Initiative</button>' : ''}<button class="btn ghost small" data-export>⇩ Excel</button></div>
    <div data-body></div>`;

  const body = $('[data-body]', el);
  if (!list.length) body.innerHTML = '<p class="empty">No initiatives yet. An initiative is a bigger goal with a target date, made up of tasks.</p>';
  else if (view === 'cards') body.innerHTML = `<div class="cards">${list.map(i => {
    const ts = S.tasks.filter(t => t.initiative_id === i.id);
    const late = i.status !== 'Done' && i.target_date && i.target_date < today();
    return `<article class="card clickable" data-initiative="${i.id}" style="border-top:4px solid ${esc(domain(i.domain_id).color)}">
      <div class="row between"><b>${esc(i.title)}</b>${statusPill(i.status)}</div>
      <div class="small muted">${esc(personName(i.owner_id))} · ${ts.length} tasks · <span class="${late ? 'red' : ''}">target ${esc(fmtDate(i.target_date))}</span></div>
      ${progressBar(pctDone(ts), domain(i.domain_id).color)}</article>`;
  }).join('')}</div>`;
  else body.innerHTML = gantt(list);

  el.querySelectorAll('[data-dom]').forEach(b => b.onclick = () => { S.filters.domain = b.dataset.dom; rerender(); });
  $('[data-export]', el).onclick = () => exportRows(`initiatives-${today()}`, list.map(i => {
    const ts = S.tasks.filter(t => t.initiative_id === i.id);
    return { Initiative: i.title, Domain: domain(i.domain_id).name, Owner: personName(i.owner_id), Status: i.status, 'Start date': i.start_date, 'Target date': i.target_date, Tasks: ts.length, '% done': pctDone(ts), Description: i.description };
  }));
}

function gantt(list) {
  const dates = list.flatMap(i => [i.start_date || i.created_at?.slice(0, 10), i.target_date]).filter(Boolean).concat(today());
  const min = parseYmd(dates.reduce((a, b) => (a < b ? a : b)));
  const max = parseYmd(dates.reduce((a, b) => (a > b ? a : b)));
  min.setDate(1); max.setMonth(max.getMonth() + 1, 0);
  const span = (max - min) / 86400000 + 1;
  const pos = s => ((parseYmd(s) - min) / 86400000 / span) * 100;
  const months = [];
  for (let d = new Date(min); d <= max; d.setMonth(d.getMonth() + 1)) months.push(new Date(d));
  const width = Math.max(100, months.length * 22); // % of viewport; scrolls sideways on phones
  return `<div class="gantt-wrap"><div class="gantt" style="width:${width}%">
    <div class="g-months">${months.map(m => `<span style="left:${pos(ymd(m))}%">${esc(m.toLocaleDateString('en-GB', { month: 'short', year: 'numeric' }))}</span>`).join('')}</div>
    <div class="g-today" style="left:${pos(today())}%" title="Today"></div>
    ${list.map(i => {
      const st = i.start_date || i.created_at?.slice(0, 10) || today();
      const en = i.target_date || st;
      const ts = S.tasks.filter(t => t.initiative_id === i.id);
      const pct = pctDone(ts);
      const late = i.status !== 'Done' && en < today();
      const c = domain(i.domain_id).color;
      return `<div class="g-row clickable" data-initiative="${i.id}">
        <div class="g-bar ${late ? 'late' : ''}" style="left:${pos(st)}%;width:${Math.max(1.5, pos(en) - pos(st))}%;--cc:${esc(c)}">
          <span class="g-fill" style="width:${pct}%"></span><span class="g-label">${esc(i.title)} · ${pct}%</span></div></div>`;
    }).join('')}
  </div></div><p class="muted small">Bars run from start to target date; the fill is % of tasks done; red outline = past target. The teal line is today.</p>`;
}
