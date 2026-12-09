// Re-usable bits of HTML.
import { S, domain, personName, category, activePeople, saveFilters, canChangeStatus } from './state.js';
import { esc, relDue, statusClass, PRIORITIES, isOverdue } from './util.js';
import { productAlerts, nextMilestone, overdueStages } from './rules.js';
import { today, fmtDate } from './util.js';

export const domainDot = id => `<span class="dot" style="background:${esc(domain(id).color)}"></span>`;
export const statusPill = s => `<span class="pill ${statusClass(s)}">${esc(s)}</span>`;
export const prioPill = p => `<span class="pill prio-${esc(p)}">${esc(p)}</span>`;

export function progressBar(pct, color = 'var(--teal)') {
  const v = Math.max(0, Math.min(100, pct || 0));
  return `<div class="bar" role="progressbar" aria-valuenow="${v}" aria-valuemin="0" aria-valuemax="100"><span style="width:${v}%;background:${esc(color)}"></span></div>`;
}

export function taskRow(t) {
  const due = relDue(t.deadline, t.status);
  const cat = category(t.category_id);
  return `<li class="task-row ${isOverdue(t) ? 'overdue' : ''} ${t.status === 'Done' ? 'done' : ''}" data-task="${t.id}" style="--dc:${esc(domain(t.domain_id).color)}">
    ${canChangeStatus(t) ? `<button class="check" data-done="${t.id}" aria-label="Mark done" title="Mark done">${t.status === 'Done' ? '✓' : ''}</button>` : `<span class="check ro ${t.status === 'Done' ? 'is-done' : ''}" aria-hidden="true">${t.status === 'Done' ? '✓' : ''}</span>`}
    <div class="grow">
      <div class="title">${esc(t.title)}</div>
      <div class="meta">${esc(personName(t.owner_id))}${cat ? ' · ' + esc(cat.name) : ''}${t.recurrence !== 'none' ? ' · ↻' : ''}</div>
    </div>
    <div class="right">
      <span class="due ${due.cls}">${esc(due.text)}</span>
      ${t.status === 'Not started' && canChangeStatus(t) ? `<button class="btn small start-btn" data-start="${t.id}" title="Start working on this">▶ Start</button>` : ''}
      <span class="pills">${prioPill(t.priority)}${t.status !== 'Done' && (t.status !== 'Not started' || !canChangeStatus(t)) ? statusPill(t.status) : ''}</span>
    </div>
  </li>`;
}

export function taskList(tasks, empty = 'Nothing here 🎉') {
  if (!tasks.length) return `<p class="empty">${esc(empty)}</p>`;
  return `<ul class="task-list">${tasks.map(taskRow).join('')}</ul>`;
}

// One-tap filters: domain chips, priority chips, owner select.
export function filterBar({ showOwner = true } = {}) {
  const f = S.filters;
  const chip = (key, val, label, color) =>
    `<button class="chip ${f[key] === val ? 'on' : ''}" data-filter="${key}" data-val="${esc(val)}" ${color ? `style="--cc:${esc(color)}"` : ''}>${label}</button>`;
  return `<div class="filters">
    <div class="chips scroll-x">
      ${chip('domain', '', 'All')}
      ${S.domains.map(d => chip('domain', d.id, `${domainDot(d.id)}${esc(d.name)}`, d.color)).join('')}
      <span class="sep"></span>
      ${PRIORITIES.map(p => chip('priority', p, p)).join('')}
      ${showOwner ? `<select class="chip-select" data-filter-owner aria-label="Owner filter">
        <option value="">All owners</option>
        ${S.me?.id ? `<option value="${S.me.id}" ${f.owner === S.me.id ? 'selected' : ''}>Me</option>` : ''}
        ${activePeople().map(p => `<option value="${p.id}" ${f.owner === p.id ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}
      </select>` : ''}
    </div></div>`;
}

export function bindFilterBar(root, rerender) {
  root.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
    const k = b.dataset.filter, v = b.dataset.val;
    S.filters[k] = S.filters[k] === v && v !== '' ? '' : v;
    saveFilters(); rerender();
  }));
  const sel = root.querySelector('[data-filter-owner]');
  if (sel) sel.addEventListener('change', () => { S.filters.owner = sel.value; saveFilters(); rerender(); });
}

export function pipelineBar(p) {
  const st = p.stages || [];
  return `<ol class="pipeline" aria-label="Pipeline">${st.map(x => {
    const od = x.status !== 'Done' && x.status !== 'Not applicable' && x.due_date && x.due_date < today();
    const cls = { Done: 'past', 'In progress': 'now', Blocked: 'blocked', 'Not applicable': 'na' }[x.status] || '';
    return `<li class="${cls} ${od ? 'od' : ''}" title="${esc(x.sort)}. ${esc(x.name)} – ${esc(x.status)}${x.due_date ? ' · due ' + esc(x.due_date) : ''}"><span></span></li>`;
  }).join('')}</ol>`;
}

export function productCard(p) {
  const alerts = productAlerts(p, today()).filter(a => !a.kind.startsWith('stage_due'));
  const ms = nextMilestone(p);
  const odStages = overdueStages(p, today());
  const done = p.pct_complete === 100;
  return `<article class="card product ${alerts.length ? 'has-alert' : ''} ${p.archived ? 'archived' : ''}" data-product="${p.id}">
    <div class="row between"><div class="grow">
      <div class="title">${esc(p.name)}${p.archived ? ' <span class="pill">Archived</span>' : ''}</div>
      <div class="meta">${p.product_code ? esc(p.product_code) + ' · ' : ''}Owner: ${esc(personName(p.owner_id))}${p.target_launch_date ? ' · Target ' + esc(fmtDate(p.target_launch_date)) : ''}</div>
    </div><div class="pct">${p.pct_complete || 0}%</div></div>
    ${progressBar(p.pct_complete, done ? 'var(--green)' : 'var(--teal)')}
    ${pipelineBar(p)}
    <div class="small"><b>Current stage:</b> ${esc(p.current_stage || '—')}</div>
    <div class="row between small">
      ${ms ? `<span>Next: ${esc(ms.label)}</span><span class="due ${ms.date && ms.date < today() ? 'red' : ''}">${ms.date ? esc(fmtDate(ms.date)) : 'no due date'}</span>`
        : `<span class="due muted">${done ? 'All stages done' + (p.actual_launch_date ? ' · launched ' + esc(fmtDate(p.actual_launch_date)) : '') : 'No stages'}</span>`}
    </div>
    ${odStages.length ? `<div class="small red">⏰ ${odStages.length} stage(s) overdue</div>` : ''}
    ${alerts.length ? `<ul class="alerts">${alerts.map(a => `<li>⚠ ${esc(a.text)}</li>`).join('')}</ul>` : ''}
  </article>`;
}
