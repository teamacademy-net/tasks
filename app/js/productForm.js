// Edit sheet for a Team Academy product (course, master program, certification, exam simulator).
import { api } from './api.js';
import { S, isAdmin, canEditProduct, upsertLocal, removeLocal } from './state.js';
import { esc, openSheet, toast, confirmBox, fmtDate, fmtDateTime, today, STATUSES, $, $$ } from './util.js';
import { SHARED_FIELDS, TRACKERS, trackerFields } from './trackers.js';
import { productAlerts, nextMilestone } from './rules.js';
import { renderDiscussion, peopleOptions, changed } from './forms.js';
import { progressBar } from './components.js';

const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;

function input(f, value, dis, name = f.key) {
  const req = f.required ? 'required' : '';
  const hint = f.hint ? `placeholder="${esc(f.hint)}"` : '';
  switch (f.type) {
    case 'bool': return `<label class="check-label"><input type="checkbox" name="${name}" ${value === true || value === 'true' ? 'checked' : ''} ${dis}> ${esc(f.label)}</label>`;
    case 'date': return `<label>${esc(f.label)}<input type="date" name="${name}" value="${esc(value)}" ${dis}></label>`;
    case 'number': return `<label>${esc(f.label)}<input type="number" step="any" name="${name}" value="${esc(value)}" ${dis} ${hint}></label>`;
    case 'url': return `<label>${esc(f.label)}<input type="url" name="${name}" value="${esc(value)}" ${dis} placeholder="https://…"></label>`;
    case 'longtext': return `<label class="span2">${esc(f.label)}<textarea name="${name}" rows="3" ${dis}>${esc(value)}</textarea></label>`;
    case 'select': return `<label>${esc(f.label)}<input name="${name}" list="dl-${name}" value="${esc(value)}" ${dis}><datalist id="dl-${name}">${f.options.map(o => `<option value="${esc(o)}">`).join('')}</datalist></label>`;
    case 'person': return `<label>${esc(f.label)}<select name="${name}" ${dis}>${peopleOptions(value)}</select></label>`;
    case 'status': return `<label>${esc(f.label)}<select name="${name}" ${dis}>${STATUSES.map(s => opt(s, s, value)).join('')}</select></label>`;
    case 'stage': return `<label>${esc(f.label)}<select name="${name}" ${dis}>${S.stages.map(s => opt(s.name, `${s.name} (${s.pct}%)`, value)).join('')}</select></label>`;
    case 'readonly': return `<label>${esc(f.label)}<input value="${esc(value ?? 0)}%" disabled></label>`;
    case 'product': {
      const list = S.products.filter(p => p.tracker === f.tracker);
      return `<label>${esc(f.label)}<select name="${name}" ${dis}>${opt('', '— none —', value)}${list.map(p => opt(p.id, p.name, value)).join('')}</select></label>`;
    }
    case 'products': {
      const sel = Array.isArray(value) ? value : [];
      const list = S.products.filter(p => p.tracker === f.tracker);
      return `<fieldset class="span2"><legend>${esc(f.label)}</legend><div class="multi">${list.map(p =>
        `<label class="check-label"><input type="checkbox" name="${name}" value="${p.id}" ${sel.includes(p.id) ? 'checked' : ''} ${dis}> ${esc(p.name)}</label>`).join('') || '<span class="muted small">No courses yet.</span>'}</div></fieldset>`;
    }
    default: return `<label>${esc(f.label)}<input name="${name}" value="${esc(value)}" ${dis} ${req} ${hint}></label>`;
  }
}

function readField(form, f, name = f.key) {
  if (f.type === 'products') return $$(`input[name="${name}"]:checked`, form).map(i => i.value);
  const el = form.elements[name];
  if (!el) return undefined;
  if (f.type === 'bool') return el.checked;
  if (f.type === 'number') return el.value === '' ? null : Number(el.value);
  if (f.type === 'readonly') return undefined;
  return el.value === '' ? null : el.value;
}

export function openProduct(idOrTracker) {
  const existing = S.products.find(p => p.id === idOrTracker);
  const p = existing ? { ...existing } : { tracker: idOrTracker, stage: 'Idea', status: 'Not started', owner_id: S.me?.id, extra: {}, stage_due: {} };
  const tr = TRACKERS[p.tracker];
  const ro = !canEditProduct(p);
  const dis = ro ? 'disabled' : '';
  const extras = trackerFields(p.tracker);
  const known = new Set(extras.map(f => f.key));
  const other = Object.entries(p.extra || {}).filter(([k]) => !known.has(k));
  const alerts = existing ? productAlerts(p, today()) : [];
  const ms = existing ? nextMilestone(p, S.stages) : null;
  const sf = k => SHARED_FIELDS.find(f => f.key === k);
  const group = keys => keys.map(k => input(sf(k), p[k], dis)).join('');

  const s = openSheet(existing ? `${tr.singular}: ${p.name}` : `New ${tr.singular.toLowerCase()}`, `
    ${existing ? `<div class="card flat">
      <div class="row between"><b>${esc(p.stage)}</b><b>${p.pct_complete}%</b></div>${progressBar(p.pct_complete)}
      ${ms ? `<p class="small">Next milestone: <b>${esc(ms.label)}</b> · ${esc(fmtDate(ms.date, true))}</p>` : ''}
      <p class="small muted">In this stage since ${esc(fmtDate(p.stage_entered_at?.slice(0, 10), true))}</p>
      ${alerts.length ? `<ul class="alerts">${alerts.map(a => `<li>⚠ ${esc(a.text)}</li>`).join('')}</ul>` : ''}</div>` : ''}
    <form class="form">
      <h3>Basics</h3>
      <div class="grid2">${group(['product_code', 'name', 'category', 'owner_id', 'trainer_sme', 'delivery_mode', 'duration', 'price_qar'])}</div>
      <h3>Pipeline</h3>
      <div class="grid2">${group(['stage', 'status', 'pct_complete', 'start_date', 'target_launch_date', 'actual_launch_date'])}</div>
      <details ${existing ? '' : 'open'}><summary>Stage due dates (optional, used for “next due milestone”)</summary>
        <div class="grid2">${S.stages.filter(st => st.name !== 'Idea').map(st => `<label>${esc(st.name)}<input type="date" data-stage-due="${esc(st.name)}" value="${esc((p.stage_due || {})[st.name])}" ${dis}></label>`).join('')}</div>
      </details>
      <h3>Launch readiness</h3>
      <div class="grid2">${group(['shopify_listed', 'shopify_link', 'lms_uploaded', 'lms_link', 'mkt_brochure', 'mkt_ad', 'mkt_landing_page'])}</div>
      <h3>Next action</h3>
      <div class="grid2">${group(['next_action', 'next_action_due', 'notes_risks'])}</div>
      <h3>${esc(tr.label)} fields</h3>
      <div class="grid2">${extras.map(f => input(f, (p.extra || {})[f.key], dis, 'x_' + f.key)).join('')}</div>
      ${other.length ? `<h3>Other imported fields</h3><div class="grid2">${other.map(([k, v]) => input({ key: k, label: k, type: 'text' }, typeof v === 'object' ? JSON.stringify(v) : v, dis, 'o_' + k)).join('')}</div>` : ''}
      ${ro ? '<p class="muted small">Read only.</p>' : `<div class="row gap end sticky-actions">${existing && isAdmin() ? '<button type="button" class="btn danger ghost" data-delete>Delete</button>' : ''}<button class="btn primary">${existing ? 'Save' : 'Create'}</button></div>`}
    </form>
    ${existing ? '<section data-history></section><section class="discussion" data-discussion></section>' : ''}`, { wide: true });

  const form = $('form', s.body);
  if (existing) {
    renderDiscussion($('[data-discussion]', s.body), 'product', p.id);
    api.stageHistory(p.id).then(h => {
      $('[data-history]', s.body).innerHTML = `<details><summary>Stage history (${h.length})</summary><ul>${h.map(x => `<li>${esc(fmtDateTime(x.entered_at))} → <b>${esc(x.stage)}</b></li>`).join('')}</ul></details>`;
    }).catch(() => {});
  }
  const del = $('[data-delete]', form);
  if (del) del.onclick = async () => {
    if (!(await confirmBox(`Delete "${p.name}"?`))) return;
    try { await api.remove('product', p.id); removeLocal('products', p.id); s.close(); changed(); } catch (err) { toast(err.message, 'err'); }
  };
  form.addEventListener('submit', async e => {
    e.preventDefault(); if (ro) return;
    const row = { tracker: p.tracker };
    for (const f of SHARED_FIELDS) { const v = readField(form, f); if (v !== undefined) row[f.key] = v; }
    if (!row.name) return toast('Name is required', 'err');
    const extra = {};
    for (const [k, v] of other) extra[k] = form.elements['o_' + k]?.value ?? v;
    for (const f of extras) { const v = readField(form, f, 'x_' + f.key); if (v !== null && v !== undefined && !(Array.isArray(v) && !v.length)) extra[f.key] = v; }
    row.extra = extra;
    row.stage_due = Object.fromEntries($$('[data-stage-due]', form).filter(i => i.value).map(i => [i.dataset.stageDue, i.value]));
    try {
      upsertLocal('products', await api.save('product', { ...row, id: existing?.id }));
      s.close(); toast('Saved'); changed();
    } catch (err) { toast(err.message, 'err'); }
  });
}
