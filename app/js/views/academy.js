// Team Academy product trackers (4 separate trackers).
import { S, canWrite } from '../state.js';
import { esc, today, $ } from '../util.js';
import { productCard, progressBar } from '../components.js';
import { TRACKERS } from '../trackers.js';
import { productAlerts } from '../rules.js';
import { exportProducts } from '../importExport.js';

export function renderAcademy(el, rerender, params) {
  const tracker = TRACKERS[params.get('t')] ? params.get('t') : localStorage.getItem('cc_tracker') || 'course';
  localStorage.setItem('cc_tracker', tracker);
  const stageFilter = params.get('stage') || '';
  const alertsOnly = params.get('alerts') === '1';
  const all = S.products.filter(p => p.tracker === tracker);
  const list = all.filter(p => (!stageFilter || p.stage === stageFilter) && (!alertsOnly || productAlerts(p, today()).length))
    .sort((a, b) => (a.stage === 'Launched') - (b.stage === 'Launched') || (a.target_launch_date || '9').localeCompare(b.target_launch_date || '9'));
  const avg = all.length ? Math.round(all.reduce((s, p) => s + (p.pct_complete || 0), 0) / all.length) : 0;
  const nAlerts = all.filter(p => productAlerts(p, today()).length).length;
  const tr = TRACKERS[tracker];
  const href = (k, v) => { const p = new URLSearchParams(params); p.set('t', tracker); v === '' ? p.delete(k) : p.set(k, v); return '#/academy?' + p; };

  el.innerHTML = `
    <header class="page-head"><h1>Team Academy</h1></header>
    <nav class="tabs scroll-x">${Object.entries(TRACKERS).map(([k, t]) => {
      const n = S.products.filter(p => p.tracker === k).length;
      return `<a class="${k === tracker ? 'on' : ''}" href="#/academy?t=${k}">${t.icon} ${esc(t.label)} <small>${n}</small></a>`;
    }).join('')}</nav>
    <section class="card flat">
      <div class="row between"><b>${esc(tr.label)}: ${all.length} · average ${avg}%</b>
        <a class="small ${nAlerts ? 'red' : 'muted'}" href="${href('alerts', alertsOnly ? '' : '1')}">${alertsOnly ? 'Show all' : `⚠ ${nAlerts} need attention`}</a></div>
      ${progressBar(avg)}
      <div class="stage-strip scroll-x">${S.stages.map(s => {
        const n = all.filter(p => p.stage === s.name).length;
        return `<a class="${stageFilter === s.name ? 'on' : ''}" href="${href('stage', stageFilter === s.name ? '' : s.name)}"><b>${n}</b><span>${esc(s.name)}</span></a>`;
      }).join('')}</div>
    </section>
    <div class="row gap toolbar">${canWrite() ? `<button class="btn primary small" data-new-product="${tracker}">+ ${esc(tr.singular)}</button>` : ''}
      <button class="btn ghost small" data-export>⇩ Excel (this tracker)</button></div>
    ${list.length ? `<div class="cards">${list.map(productCard).join('')}</div>` : `<p class="empty">No ${esc(tr.label.toLowerCase())} ${stageFilter || alertsOnly ? 'match this filter' : 'yet — add one or import your Excel sheet (More → Import)'}.</p>`}
  `;
  $('[data-export]', el).onclick = () => exportProducts(tracker, list);
}
