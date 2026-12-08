// Re-usable bits of HTML.
import { S, domain, personName, category, activePeople, saveFilters } from './state.js';
import { esc, relDue, statusClass, PRIORITIES, isOverdue } from './util.js';
import { productAlerts, nextMilestone } from './rules.js';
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
    <button class="check" data-done="${t.id}" aria-label="Mark done" title="Mark done">${t.status === 'Done' ? '✓' : ''}</button>
    <div class="grow">
      <div class="title">${esc(t.title)}</div>
      <div class="meta">${esc(personName(t.owner_id))}${cat ? ' · ' + esc(cat.name) : ''}${t.recurrence !== 'none' ? ' · ↻' : ''}</div>
    </div>
    <div class="right">
      <span class="due ${due.cls}">${esc(due.text)}</span>
      <span class="pills">${prioPill(t.priority)}${t.status !== 'Not started' && t.status !== 'Done' ? statusPill(t.status) : ''}</span>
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

export function productCard(p) {
  const alerts = productAlerts(p, today());
  const ms = nextMilestone(p, S.stages);
  const stages = S.stages;
  const idx = stages.findIndex(s => s.name === p.stage);
  return `<article class="card product ${alerts.length ? 'has-alert' : ''}" data-product="${p.id}">
    <div class="row between"><div>
      <div class="title">${esc(p.name)}</div>
      <div class="meta">${p.product_code ? esc(p.product_code) + ' · ' : ''}${esc(personName(p.owner_id))}${p.trainer_sme ? ' · SME ' + esc(p.trainer_sme) : ''}</div>
    </div><div class="pct">${p.pct_complete || 0}%</div></div>
    ${progressBar(p.pct_complete, p.stage === 'Launched' ? 'var(--green)' : 'var(--teal)')}
    <ol class="pipeline" aria-label="Pipeline">${stages.map((s, i) =>
      `<li class="${i < idx ? 'past' : i === idx ? 'now' : ''}" title="${esc(s.name)} (${s.pct}%)"><span></span></li>`).join('')}</ol>
    <div class="row between small">
      <span class="stage">${esc(p.stage)}</span>
      ${ms ? `<span class="due ${ms.date < today() ? 'red' : ''}">Next: ${esc(ms.label)} · ${esc(fmtDate(ms.date))}</span>` : p.stage === 'Launched' ? `<span class="due muted">Launched ${esc(fmtDate(p.actual_launch_date))}</span>` : '<span class="due muted">No milestone set</span>'}
    </div>
    ${alerts.length ? `<ul class="alerts">${alerts.map(a => `<li>⚠ ${esc(a.text)}</li>`).join('')}</ul>` : ''}
  </article>`;
}
