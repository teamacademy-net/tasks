// Team Academy: 4 product trackers + website-research review + default stage settings.
import { S, canWrite, isAdmin } from '../state.js';
import { esc, today, $ } from '../util.js';
import { productCard, progressBar } from '../components.js';
import { TRACKERS } from '../trackers.js';
import { productAlerts } from '../rules.js';
import { exportProducts } from '../importExport.js';
import { renderReview, renderStageTemplates } from './catalogue.js';

export function renderAcademy(el, rerender, params) {
  const pending = S.candidates.filter(c => c.review_status === 'pending').length;
  const t = params.get('t');
  const tab = t === 'review' || t === 'stages' ? t : TRACKERS[t] ? t : localStorage.getItem('cc_tracker') || 'course';
  if (TRACKERS[tab]) localStorage.setItem('cc_tracker', tab);

  el.innerHTML = `
    <header class="page-head"><h1>Team Academy</h1></header>
    <nav class="tabs scroll-x">${Object.entries(TRACKERS).map(([k, tr]) => {
      const n = S.products.filter(p => p.tracker === k && !p.archived).length;
      return `<a class="${k === tab ? 'on' : ''}" href="#/academy?t=${k}">${tr.icon} ${esc(tr.label)} <small>${n}</small></a>`;
    }).join('')}
      ${isAdmin() ? `<a class="${tab === 'review' ? 'on' : ''}" href="#/academy?t=review">🔎 Review research ${pending ? `<b class="badge-inline">${pending}</b>` : ''}</a>
      <a class="${tab === 'stages' ? 'on' : ''}" href="#/academy?t=stages">⚙ Stages</a>` : ''}
    </nav>
    <div data-body></div>`;
  const body = $('[data-body]', el);
  if (tab === 'review') return renderReview(body, rerender, params);
  if (tab === 'stages') return renderStageTemplates(body, rerender);
  renderTracker(body, tab, params);
}

function renderTracker(el, tracker, params) {
  const showArchived = params.get('archived') === '1';
  const stageFilter = params.get('stage') || '';
  const alertsOnly = params.get('alerts') === '1';
  const all = S.products.filter(p => p.tracker === tracker && (showArchived ? p.archived : !p.archived));
  const hasAlert = p => productAlerts(p, today()).some(a => !a.kind.startsWith('stage_due'));
  const list = all.filter(p => (!stageFilter || p.current_stage === stageFilter) && (!alertsOnly || hasAlert(p)))
    .sort((a, b) => (a.pct_complete === 100) - (b.pct_complete === 100) || (a.target_launch_date || '9').localeCompare(b.target_launch_date || '9') || a.name.localeCompare(b.name));
  const avg = all.length ? Math.round(all.reduce((s, p) => s + (p.pct_complete || 0), 0) / all.length) : 0;
  const nAlerts = all.filter(hasAlert).length;
  const tr = TRACKERS[tracker];
  const href = (k, v) => { const p = new URLSearchParams(params); p.set('t', tracker); v === '' ? p.delete(k) : p.set(k, v); return '#/academy?' + p; };
  const stageNames = [...new Set(all.map(p => p.current_stage).filter(Boolean))];

  el.innerHTML = `
    <section class="card flat">
      <div class="row between"><b>${esc(tr.label)}${showArchived ? ' (archived)' : ''}: ${all.length} · average ${avg}%</b>
        <a class="small ${nAlerts ? 'red' : 'muted'}" href="${href('alerts', alertsOnly ? '' : '1')}">${alertsOnly ? 'Show all' : `⚠ ${nAlerts} need attention`}</a></div>
      ${progressBar(avg)}
      ${stageNames.length ? `<div class="small muted">Products by current stage (tap to filter)</div><div class="stage-strip scroll-x">${stageNames.map(n =>
        `<a class="${stageFilter === n ? 'on' : ''}" href="${href('stage', stageFilter === n ? '' : n)}"><b>${all.filter(p => p.current_stage === n).length}</b><span>${esc(n)}</span></a>`).join('')}</div>` : ''}
    </section>
    <div class="row gap toolbar wrap">${canWrite() && !showArchived ? `<button class="btn primary small" data-new-product="${tracker}">+ ${esc(tr.singular)}</button>` : ''}
      <button class="btn ghost small" data-export>⇩ Excel</button>
      <a class="btn ghost small" href="${href('archived', showArchived ? '' : '1')}">${showArchived ? '← Active products' : '🗄 Archived'}</a></div>
    ${list.length ? `<div class="cards">${list.map(productCard).join('')}</div>` : `<p class="empty">No ${esc(tr.label.toLowerCase())} ${stageFilter || alertsOnly ? 'match this filter' : showArchived ? 'archived' : 'yet.'}${!showArchived && !stageFilter && !alertsOnly && isAdmin() ? ' Approve products in “Review research”, or add one with the + button.' : ''}</p>`}
  `;
  $('[data-export]', el).onclick = () => exportProducts(tracker, list);
}
