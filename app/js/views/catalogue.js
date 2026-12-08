// Admin: review website research before it becomes products, and edit the default pipeline stages.
import { api } from '../api.js';
import { S, upsertLocal, refreshProduct } from '../state.js';
import { esc, toast, confirmBox, fmtDate, safeUrl, $, $$ } from '../util.js';
import { TRACKERS } from '../trackers.js';

const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;
const trackerOf = c => c.tracker || c.suggested_tracker;
const link = (u, label) => safeUrl(u) ? `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${esc(label || u)}</a>` : esc(label || u || '');

function candidateCard(c) {
  const locked = c.review_status === 'approved';
  const dis = locked ? 'disabled' : '';
  return `<article class="card cand cand-${c.review_status}" data-cand="${c.id}">
    <div class="row between wrap gap">
      <span class="pill cand-pill">${esc(c.review_status)}</span>
      <span class="small muted">Researched ${esc(fmtDate(c.researched_on, true))} · ${link(c.source_url, c.source_site || 'source')}</span>
    </div>
    ${(c.flags || []).length ? `<ul class="flags">${c.flags.map(f => `<li>⚑ ${esc(f)}</li>`).join('')}</ul>` : ''}
    <div class="form">
      <label>Name<input data-c="name" value="${esc(c.name)}" ${dis}></label>
      <div class="grid2">
        <label>Tracker${c.suggested_tracker && c.tracker && c.tracker !== c.suggested_tracker ? ` <small class="muted">(suggested: ${esc(TRACKERS[c.suggested_tracker].label)})</small>` : ''}
          <select data-c="tracker" ${dis}>${Object.entries(TRACKERS).map(([k, t]) => opt(k, t.label, trackerOf(c))).join('')}</select></label>
        <label>Category (as published)<input data-c="category" value="${esc(c.category)}" ${dis}></label>
        <label>Published price<input data-c="published_price" value="${esc(c.published_price)}" placeholder="unavailable" ${dis}></label>
        <label>Duration<input data-c="duration" value="${esc(c.duration)}" placeholder="unavailable" ${dis}></label>
      </div>
      <label>Description<textarea data-c="description" rows="3" ${dis}>${esc(c.description)}</textarea></label>
      <details><summary class="small">Modules / components</summary><textarea data-c="modules" rows="4" placeholder="unavailable" ${dis}>${esc(c.modules)}</textarea></details>
      <p class="small">Product page: ${link(c.product_url)}</p>
      <label>Review note<input data-c="review_note" value="${esc(c.review_note)}" placeholder="optional"></label>
    </div>
    <div class="row gap end wrap">
      ${c.review_status === 'approved'
        ? `<span class="small">✓ In tracker</span>${c.product_id ? `<button class="btn ghost small" data-product="${c.product_id}">Open product</button>` : ''}`
        : `<button class="btn ghost small" data-save>Save edits</button>
           ${c.review_status === 'rejected' ? '<button class="btn ghost small" data-pending>Back to pending</button>' : '<button class="btn danger ghost small" data-reject>Reject</button>'}
           <button class="btn primary small" data-approve>Approve → add to tracker</button>`}
    </div>
  </article>`;
}

export function renderReview(el, rerender, params) {
  const status = params.get('status') || 'pending';
  const list = S.candidates.filter(c => status === 'all' || c.review_status === status);
  const counts = s => S.candidates.filter(c => s === 'all' || c.review_status === s).length;
  const href = v => { const p = new URLSearchParams(params); p.set('t', 'review'); p.set('status', v); return '#/academy?' + p; };
  el.innerHTML = `
    <section class="card flat small">
      <b>Website research = a starting catalogue, not confirmed data.</b> Check each item, edit or re-classify it, then
      <b>Approve</b> to create the product in its tracker (with its own deployment pipeline) or <b>Reject</b> it.
      Approving never changes or deletes a product that already exists, and nothing is imported automatically.
    </section>
    <div class="chips scroll-x">${['pending', 'approved', 'rejected', 'all'].map(s => `<a class="chip ${status === s ? 'on' : ''}" href="${href(s)}">${s[0].toUpperCase() + s.slice(1)} <small>${counts(s)}</small></a>`).join('')}</div>
    ${Object.entries(TRACKERS).map(([k, t]) => {
      const group = list.filter(c => trackerOf(c) === k);
      if (!group.length) return '';
      const pend = group.filter(c => c.review_status === 'pending').length;
      return `<section class="review-group"><div class="row between"><h2>${t.icon} ${esc(t.label)} <span class="count">${group.length}</span></h2>
        ${pend > 1 ? `<button class="btn ghost small" data-approve-all="${k}">Approve all ${pend} pending</button>` : ''}</div>
        <div class="cards">${group.map(candidateCard).join('')}</div></section>`;
    }).join('') || `<p class="empty">Nothing ${status === 'all' ? '' : status} here.${S.candidates.length ? '' : ' Load the website research with supabase/04_catalogue_research.sql (see the setup guide).'}</p>`}`;

  const edits = card => Object.fromEntries($$('[data-c]', card).filter(i => !i.disabled).map(i => [i.dataset.c, i.value.trim() === '' ? null : i.value.trim()]));
  const saveCand = async (id, patch) => { const row = await api.save('candidate', { id, ...patch }); upsertLocal('candidates', row); return row; };
  const approve = async (id, card) => {
    const patch = card ? edits(card) : {};
    await saveCand(id, patch);
    const c = S.candidates.find(x => x.id === id);
    const productId = await api.approveCandidate(id, trackerOf(c));
    upsertLocal('candidates', { ...c, review_status: 'approved', product_id: productId, reviewed_at: new Date().toISOString() });
    await refreshProduct(productId);
  };
  $$('[data-cand]', el).forEach(card => {
    const id = card.dataset.cand;
    const on = (sel, fn) => { const b = $(sel, card); if (b) b.onclick = async () => { b.disabled = true; try { await fn(); rerender(); } catch (err) { toast(err.message, 'err'); b.disabled = false; } }; };
    on('[data-save]', async () => { await saveCand(id, edits(card)); toast('Saved'); });
    on('[data-reject]', async () => { await saveCand(id, { ...edits(card), review_status: 'rejected', reviewed_at: new Date().toISOString(), reviewed_by: S.me.id }); toast('Rejected'); });
    on('[data-pending]', async () => { await saveCand(id, { review_status: 'pending' }); });
    on('[data-approve]', async () => { await approve(id, card); toast('Approved – added to the tracker'); });
  });
  $$('[data-approve-all]', el).forEach(b => b.onclick = async () => {
    const ids = list.filter(c => trackerOf(c) === b.dataset.approveAll && c.review_status === 'pending').map(c => c.id);
    if (!(await confirmBox(`Approve all ${ids.length} pending ${TRACKERS[b.dataset.approveAll].label}? Unsaved edits on the cards are saved first.`))) return;
    b.disabled = true;
    let n = 0;
    for (const id of ids) { try { await approve(id, $(`[data-cand="${id}"]`, el)); n++; } catch (err) { toast(err.message, 'err'); } }
    toast(`Approved ${n} product(s)`); rerender();
  });
}

// ---------------------------------------------------------------- default stages
export function renderStageTemplates(el, rerender) {
  const list = S.stageTemplates.filter(t => t.active).sort((a, b) => a.sort - b.sort || a.id - b.id);
  el.innerHTML = `
    <section class="card flat small">These are the <b>default</b> deployment stages. Every <b>new</b> product gets its own copy, which you can then change on the product itself
      (rename, add, remove, re-order, mark “Not applicable”, assign a person, set a due date, add notes and evidence links).
      Changes here do not alter products that already exist.</section>
    <ol class="stages">${list.map((t, i) => `<li class="stage-row" data-tpl="${t.id}">
      <div class="row gap"><span class="stage-no">${i + 1}</span><input class="stage-name" data-f="name" value="${esc(t.name)}" aria-label="Stage name">
        <button class="icon-btn small" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
        <button class="icon-btn small" data-move="1" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
        <button class="icon-btn small" data-remove aria-label="Remove">🗑</button></div>
      <label class="small">Applies to <select data-f="tracker">${opt('', 'All four trackers', t.tracker)}${Object.entries(TRACKERS).map(([k, x]) => opt(k, 'Only ' + x.label, t.tracker)).join('')}</select></label>
    </li>`).join('')}</ol>
    <div class="row gap"><input data-new placeholder="New stage name"><button class="btn primary small" data-add>+ Add stage</button></div>`;
  const save = async (id, patch) => { try { upsertLocal('stageTemplates', await api.save('stageTemplate', { id, ...patch })); rerender(); } catch (err) { toast(err.message, 'err'); } };
  $$('[data-tpl]', el).forEach(row => {
    const id = Number(row.dataset.tpl);
    $$('[data-f]', row).forEach(i => i.addEventListener('change', () => save(id, { [i.dataset.f]: i.value || null })));
    $('[data-remove]', row).onclick = async () => { if (await confirmBox('Remove this default stage? Existing products keep theirs.')) save(id, { active: false }); };
    $$('[data-move]', row).forEach(b => b.onclick = async () => {
      const i = list.findIndex(t => t.id === id), o = list[i + Number(b.dataset.move)];
      if (!o) return;
      const a = list[i].sort, c = o.sort === a ? a + Number(b.dataset.move) : o.sort;
      try { upsertLocal('stageTemplates', await api.save('stageTemplate', { id: o.id, sort: a })); await save(id, { sort: c }); } catch (err) { toast(err.message, 'err'); }
    });
  });
  $('[data-add]', el).onclick = async () => {
    const name = $('[data-new]', el).value.trim(); if (!name) return;
    try { upsertLocal('stageTemplates', await api.save('stageTemplate', { name, sort: Math.max(0, ...list.map(t => t.sort)) + 1 })); rerender(); } catch (err) { toast(err.message, 'err'); }
  };
}
