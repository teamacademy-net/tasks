// Edit sheet for a Team Academy product, including its own configurable deployment pipeline.
import { api } from './api.js';
import { S, isAdmin, canEditProduct, canEditStage, upsertLocal, removeLocal, refreshProduct, linkStages, personName } from './state.js';
import { esc, openSheet, toast, confirmBox, fmtDate, today, safeUrl, STATUSES, $, $$ } from './util.js';
import { SHARED_FIELDS, TRACKERS, trackerFields } from './trackers.js';
import { productAlerts, nextMilestone } from './rules.js';
import { renderDiscussion, peopleOptions, changed } from './forms.js';
import { progressBar } from './components.js';

export const STAGE_STATUSES = ['Not started', 'In progress', 'Blocked', 'Done', 'Not applicable'];
const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;

function input(f, value, dis, name = f.key) {
  const hint = f.hint ? `placeholder="${esc(f.hint)}"` : '';
  switch (f.type) {
    case 'bool': return `<label class="check-label"><input type="checkbox" name="${name}" ${value === true || value === 'true' ? 'checked' : ''} ${dis}> ${esc(f.label)}</label>`;
    case 'date': return `<label>${esc(f.label)}<input type="date" name="${name}" value="${esc(value)}" ${dis}></label>`;
    case 'number': return `<label>${esc(f.label)}<input type="number" step="any" name="${name}" value="${esc(value)}" ${dis} ${hint}></label>`;
    case 'url': return `<label>${esc(f.label)}${safeUrl(value) ? ` <a href="${esc(safeUrl(value))}" target="_blank" rel="noopener" class="small">open ↗</a>` : ''}<input type="url" name="${name}" value="${esc(value)}" ${dis} placeholder="https://…"></label>`;
    case 'longtext': return `<label class="span2">${esc(f.label)}<textarea name="${name}" rows="3" ${dis}>${esc(value)}</textarea></label>`;
    case 'select': return `<label>${esc(f.label)}<input name="${name}" list="dl-${name}" value="${esc(value)}" ${dis}><datalist id="dl-${name}">${f.options.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>`;
    case 'person': return `<label>${esc(f.label)}<select name="${name}" ${dis}>${peopleOptions(value)}</select></label>`;
    case 'status': return `<label>${esc(f.label)}<select name="${name}" ${dis}>${STATUSES.map(s => opt(s, s, value)).join('')}</select></label>`;
    case 'readonly': return `<label>${esc(f.label)}<input value="${esc(value ?? 0)}%" disabled></label>`;
    case 'product': {
      const list = S.products.filter(p => p.tracker === f.tracker);
      return `<label>${esc(f.label)}<select name="${name}" ${dis}>${opt('', '— none —', value)}${list.map(p => opt(p.id, p.name, value)).join('')}</select></label>`;
    }
    case 'products': {
      const sel = Array.isArray(value) ? value : [];
      const list = S.products.filter(p => p.tracker === f.tracker);
      return `<fieldset class="span2"><legend>${esc(f.label)}</legend><div class="multi">${list.map(p =>
        `<label class="check-label"><input type="checkbox" name="${name}" value="${p.id}" ${sel.includes(p.id) ? 'checked' : ''} ${dis}> ${esc(p.name)}</label>`).join('') || '<span class="muted small">None yet.</span>'}</div></fieldset>`;
    }
    default: return `<label>${esc(f.label)}<input name="${name}" value="${esc(value)}" ${dis} ${f.required ? 'required' : ''} ${hint}></label>`;
  }
}

function readField(form, f, name = f.key) {
  if (f.type === 'products') return $$(`input[name="${name}"]:checked`, form).map(i => i.value);
  const el = form.elements[name];
  if (!el || f.type === 'readonly') return undefined;
  if (f.type === 'bool') return el.checked;
  if (f.type === 'number') return el.value === '' ? null : Number(el.value);
  return el.value === '' ? null : el.value;
}

// ---------------------------------------------------------------- pipeline editor
function stageRow(p, st, i, n) {
  const manage = canEditProduct(p);
  const edit = canEditStage(p, st);
  const dis = edit ? '' : 'disabled';
  const od = !['Done', 'Not applicable'].includes(st.status) && st.due_date && st.due_date < today();
  const ev = st.evidence || [];
  return `<li class="stage-row st-${esc((st.status || 'Not started').replace(/\s/g, '-').toLowerCase())} ${od ? 'overdue' : ''}" data-stage="${st.id}">
    <div class="row gap">
      <span class="stage-no">${i + 1}</span>
      ${manage ? `<input class="stage-name" data-f="name" value="${esc(st.name)}" aria-label="Stage name">` : `<b class="grow">${esc(st.name)}</b>`}
      ${manage ? `<button type="button" class="icon-btn small" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
        <button type="button" class="icon-btn small" data-move="1" ${i === n - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
        <button type="button" class="icon-btn small" data-remove-stage aria-label="Remove stage">🗑</button>` : ''}
    </div>
    <div class="grid3">
      <label>Status<select data-f="status" ${dis}>${STAGE_STATUSES.map(s => opt(s, s, st.status)).join('')}</select></label>
      <label>Assigned to<select data-f="assignee_id" ${manage ? '' : 'disabled'}>${peopleOptions(st.assignee_id)}</select></label>
      <label>Due date${od ? ' <span class="red">overdue</span>' : ''}<input type="date" data-f="due_date" value="${esc(st.due_date)}" ${manage ? '' : 'disabled'}></label>
    </div>
    <details ${st.notes || ev.length ? 'open' : ''}><summary class="small">Notes & evidence${ev.length ? ` (${ev.length} link${ev.length > 1 ? 's' : ''})` : ''}</summary>
      <textarea data-f="notes" rows="2" placeholder="Notes" ${dis}>${esc(st.notes)}</textarea>
      <ul class="links">${ev.map((l, k) => `<li class="row gap">${safeUrl(l.url) ? `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.label || l.url)}</a>` : esc(l.label || l.url)}
        ${edit ? `<button type="button" class="icon-btn small" data-rm-ev="${k}" aria-label="Remove link">✕</button>` : ''}</li>`).join('')}</ul>
      ${edit ? `<div class="row gap"><input data-ev-url type="url" placeholder="Evidence link https://…"><button type="button" class="btn ghost small" data-add-ev>Add</button></div>` : ''}
    </details>
  </li>`;
}

function renderPipeline(box, productId) {
  const p = S.products.find(x => x.id === productId);
  const st = p.stages || [];
  const manage = canEditProduct(p);
  const ms = nextMilestone(p);
  box.innerHTML = `
    <div class="row between"><h3>Deployment pipeline</h3><b>${p.pct_complete || 0}%</b></div>
    ${progressBar(p.pct_complete, p.pct_complete === 100 ? 'var(--green)' : 'var(--teal)')}
    <p class="small">Current stage: <b>${esc(p.current_stage || '—')}</b>${ms ? ` · Next milestone: <b>${esc(ms.label)}</b>${ms.date ? ' due ' + esc(fmtDate(ms.date, true)) : ' (no due date)'}${ms.assignee_id ? ' · ' + esc(personName(ms.assignee_id)) : ''}` : ''}</p>
    <p class="small muted">Progress = stages Done ÷ stages that apply. “Not applicable” stages are not counted.</p>
    <ol class="stages">${st.map((x, i) => stageRow(p, x, i, st.length)).join('') || '<li class="muted">No stages.</li>'}</ol>
    ${manage ? `<div class="row gap"><input data-new-stage-name placeholder="New stage name"><button type="button" class="btn ghost small" data-add-stage>+ Add stage</button></div>` : ''}`;

  const save = async (stageId, patch) => {
    try { await api.save('stage', { id: stageId, ...patch }); await refreshProduct(productId); renderPipeline(box, productId); changed(); }
    catch (err) { toast(err.message, 'err'); renderPipeline(box, productId); }
  };
  $$('[data-stage]', box).forEach(row => {
    const id = row.dataset.stage;
    const stage = st.find(x => x.id === id);
    $$('[data-f]', row).forEach(el => el.addEventListener('change', () => save(id, { [el.dataset.f]: el.value === '' ? null : el.value })));
    $$('[data-move]', row).forEach(b => b.onclick = async () => {
      const i = st.findIndex(x => x.id === id), j = i + Number(b.dataset.move);
      const other = st[j]; if (!other) return;
      try { await api.save('stage', { id, sort: other.sort }); await api.save('stage', { id: other.id, sort: stage.sort === other.sort ? stage.sort + 1 : stage.sort }); }
      catch (err) { toast(err.message, 'err'); }
      await refreshProduct(productId); renderPipeline(box, productId);
    });
    const rm = $('[data-remove-stage]', row);
    if (rm) rm.onclick = async () => {
      if (!(await confirmBox(`Remove stage "${stage.name}" from this product? (Tip: use “Not applicable” to keep it for the record.)`))) return;
      try { await api.remove('stage', id); S.productStages = S.productStages.filter(x => x.id !== id); await refreshProduct(productId); renderPipeline(box, productId); changed(); }
      catch (err) { toast(err.message, 'err'); }
    };
    const addEv = $('[data-add-ev]', row);
    if (addEv) addEv.onclick = () => {
      const url = $('[data-ev-url]', row).value.trim();
      if (!safeUrl(url)) return toast('Enter a link starting with https://', 'err');
      save(id, { evidence: [...(stage.evidence || []), { label: '', url }] });
    };
    $$('[data-rm-ev]', row).forEach(b => b.onclick = () => save(id, { evidence: (stage.evidence || []).filter((_, k) => k !== Number(b.dataset.rmEv)) }));
  });
  const add = $('[data-add-stage]', box);
  if (add) add.onclick = async () => {
    const name = $('[data-new-stage-name]', box).value.trim();
    if (!name) return toast('Type the stage name first', 'err');
    const sort = Math.max(0, ...st.map(x => x.sort)) + 1;
    try { const row = await api.save('stage', { product_id: productId, name, sort }); S.productStages.push(row); await refreshProduct(productId); renderPipeline(box, productId); changed(); }
    catch (err) { toast(err.message, 'err'); }
  };
}

// ---------------------------------------------------------------- product sheet
export function openProduct(idOrTracker) {
  const existing = S.products.find(p => p.id === idOrTracker);
  const p = existing ? { ...existing } : { tracker: idOrTracker, status: 'Not started', owner_id: S.me?.id, extra: {} };
  const tr = TRACKERS[p.tracker];
  const ro = !canEditProduct(p);
  const dis = ro ? 'disabled' : '';
  const extras = trackerFields(p.tracker);
  const known = new Set(extras.map(f => f.key));
  const other = Object.entries(p.extra || {}).filter(([k]) => !known.has(k));
  const alerts = existing ? productAlerts(p, today()).filter(a => !a.kind.startsWith('stage_due')) : [];
  const group = g => SHARED_FIELDS.filter(f => f.group === g).map(f => input(f, p[f.key], dis)).join('');

  const s = openSheet(existing ? `${tr.singular}: ${p.name}` : `New ${tr.singular.toLowerCase()}`, `
    ${alerts.length ? `<ul class="alerts">${alerts.map(a => `<li>⚠ ${esc(a.text)}</li>`).join('')}</ul>` : ''}
    ${existing ? '<section class="pipeline-box" data-pipeline></section>' : '<p class="small muted">After you create it, the product gets its own copy of the default deployment stages, which you can then edit.</p>'}
    <form class="form">
      <details ${existing ? '' : 'open'}><summary>Product details</summary>
        <div class="grid2">${existing ? `<label>Tracker<select name="tracker" ${isAdmin() ? '' : 'disabled'}>${Object.entries(TRACKERS).map(([k, t]) => opt(k, t.label, p.tracker)).join('')}</select></label>` : ''}${group('basics')}</div>
      </details>
      <details open><summary>Plan & launch dates</summary><div class="grid2">${group('plan')}</div></details>
      <details><summary>Launch readiness</summary><div class="grid2">${group('launch')}</div></details>
      <details><summary>${esc(tr.label)}-specific fields</summary><div class="grid2">${extras.map(f => input(f, (p.extra || {})[f.key], dis, 'x_' + f.key)).join('')}</div></details>
      ${other.length ? `<details><summary>Other imported fields</summary><div class="grid2">${other.map(([k, v]) => input({ key: k, label: k, type: 'text' }, typeof v === 'object' ? JSON.stringify(v) : v, dis, 'o_' + k)).join('')}</div></details>` : ''}
      <details ${p.source_site ? 'open' : ''}><summary>Source (website research)</summary><div class="grid2">${group('source')}</div></details>
      ${ro ? '<p class="muted small">Read only.</p>' : `<div class="row gap end sticky-actions wrap">
        ${existing ? `<button type="button" class="btn ghost" data-archive>${p.archived ? 'Unarchive' : 'Archive'}</button>` : ''}
        ${existing && isAdmin() ? '<button type="button" class="btn danger ghost" data-delete>Remove</button>' : ''}
        <button class="btn primary">${existing ? 'Save details' : 'Create'}</button></div>`}
    </form>
    ${existing ? '<section class="discussion" data-discussion></section>' : ''}`, { wide: true });

  const form = $('form', s.body);
  if (existing) {
    renderPipeline($('[data-pipeline]', s.body), p.id);
    renderDiscussion($('[data-discussion]', s.body), 'product', p.id);
  }
  const arch = $('[data-archive]', form);
  if (arch) arch.onclick = async () => {
    try { upsertLocal('products', await api.save('product', { id: p.id, archived: !p.archived })); linkStages(); s.close(); toast(p.archived ? 'Unarchived' : 'Archived – hidden from trackers and reminders'); changed(); }
    catch (err) { toast(err.message, 'err'); }
  };
  const del = $('[data-delete]', form);
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`Permanently remove "${p.name}" and its pipeline? This cannot be undone. (Archive keeps it for the record.)`))) return;
    try { await api.remove('product', p.id); removeLocal('products', p.id); S.productStages = S.productStages.filter(x => x.product_id !== p.id); s.close(); changed(); }
    catch (err) { toast(err.message, 'err'); }
  };
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (ro) return;
    const row = { tracker: form.elements.tracker?.value || p.tracker };
    for (const f of SHARED_FIELDS) { const v = readField(form, f); if (v !== undefined) row[f.key] = v; }
    if (!row.name) return toast('Name is required', 'err');
    const extra = {};
    for (const [k, v] of other) extra[k] = form.elements['o_' + k]?.value ?? v;
    for (const f of extras) { const v = readField(form, f, 'x_' + f.key); if (v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) extra[f.key] = v; }
    row.extra = extra;
    try {
      const saved = await api.save('product', { ...row, id: existing?.id });
      upsertLocal('products', saved);
      await refreshProduct(saved.id);
      s.close(); toast(existing ? 'Saved' : 'Created – now set up its pipeline'); changed();
      if (!existing) openProduct(saved.id);
    } catch (err) { toast(err.message, 'err'); }
  });
}
