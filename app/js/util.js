// Small helpers shared by every screen.

export const STATUSES = ['Not started', 'In progress', 'Blocked', 'Done'];
export const PRIORITIES = ['P1', 'P2', 'P3'];
export const RECURRENCE = { none: 'Does not repeat', weekly: 'Every week', monthly: 'Every month' };

export function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Only allow http(s) and mailto links to be rendered as clickable.
export function safeUrl(u) {
  const s = String(u || '').trim();
  return /^(https?:\/\/|mailto:)/i.test(s) ? s : '';
}

// ---------- dates (all as local 'YYYY-MM-DD' strings) ----------
export function ymd(d) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function today() { return ymd(new Date()); }
/** The local calendar day (YYYY-MM-DD) of a database timestamp, so late-evening work counts as today. */
export const localDay = iso => (iso ? ymd(new Date(iso)) : '');
export function parseYmd(s) {
  if (!s) return null;
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(s, n) { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); }
export function daysBetween(a, b) { return Math.round((parseYmd(b) - parseYmd(a)) / 86400000); }
export function fmtDate(s, withYear = false) {
  if (!s) return '';
  const d = parseYmd(s);
  const opts = { day: 'numeric', month: 'short' };
  if (withYear || d.getFullYear() !== new Date().getFullYear()) opts.year = 'numeric';
  return d.toLocaleDateString('en-GB', opts);
}
export function fmtDateTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
export function relDue(deadline, status) {
  if (!deadline) return { text: 'No deadline', cls: '' };
  if (status === 'Done') return { text: fmtDate(deadline), cls: 'muted' };
  const n = daysBetween(today(), deadline);
  if (n < 0) return { text: `${-n}d overdue`, cls: 'red' };
  if (n === 0) return { text: 'Due today', cls: 'amber' };
  if (n === 1) return { text: 'Tomorrow', cls: 'amber' };
  if (n <= 7) return { text: `In ${n} days`, cls: 'soft' };
  return { text: fmtDate(deadline), cls: '' };
}
export function endOfWeek() { return addDays(today(), 7); }

// ---------- task helpers ----------
export const isOpen = t => t.status !== 'Done';
export const isOverdue = t => isOpen(t) && t.deadline && t.deadline < today();
export const isDueToday = t => isOpen(t) && t.deadline === today();
export const isDueThisWeek = t => isOpen(t) && t.deadline >= today() && t.deadline <= endOfWeek();
export const byDeadline = (a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || (a.priority || '').localeCompare(b.priority || '');

export function statusClass(s) {
  return { 'Not started': 'st-ns', 'In progress': 'st-ip', 'Blocked': 'st-bl', 'Done': 'st-dn' }[s] || '';
}

// ---------- DOM ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function toast(msg, kind = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.appendChild(box); }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.replaceChildren(el);   // one message at a time
  setTimeout(() => el.remove(), kind === 'err' ? 6000 : 2200);
}

let sheetStack = [];
// Opens a bottom sheet (full screen on phones). Returns the sheet body element.
export function openSheet(title, html, { onClose, wide } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="sheet-head"><button class="icon-btn" data-close aria-label="Close">✕</button><h2>${esc(title)}</h2></header>
      <div class="sheet-body">${html}</div></div>`;
  document.body.appendChild(wrap);
  document.body.classList.add('no-scroll');
  const close = () => {
    wrap.remove();
    sheetStack = sheetStack.filter(s => s !== close);
    if (!sheetStack.length) document.body.classList.remove('no-scroll');
    onClose && onClose();
  };
  sheetStack.push(close);
  wrap.addEventListener('click', e => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  requestAnimationFrame(() => wrap.classList.add('open'));
  return { body: $('.sheet-body', wrap), close, root: wrap };
}
export function closeAllSheets() { [...sheetStack].reverse().forEach(c => c()); }
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetStack.length) sheetStack[sheetStack.length - 1](); });

export function confirmBox(message) {
  return new Promise(resolve => {
    const s = openSheet('Please confirm', `<p>${esc(message)}</p>
      <div class="row gap end"><button class="btn ghost" data-no>Cancel</button><button class="btn danger" data-yes>Yes, continue</button></div>`,
      { onClose: () => resolve(false) });
    $('[data-yes]', s.body).onclick = () => { resolve(true); s.close(); };
    $('[data-no]', s.body).onclick = () => s.close();
  });
}

export function formData(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'number' || el.type === 'range') out[el.name] = el.value === '' ? null : Number(el.value);
    else out[el.name] = el.value === '' ? null : el.value;
  }
  return out;
}

export function download(filename, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- CSV (used when the Excel library can't load) ----------
export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter(r => r.some(v => v.trim() !== ''));
  if (!clean.length) return [];
  const head = clean[0].map(h => h.trim());
  return clean.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
export function toCsv(rows) {
  if (!rows.length) return '';
  const head = Object.keys(rows[0]);
  const cell = v => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '﻿' + [head.map(cell).join(','), ...rows.map(r => head.map(h => cell(r[h])).join(','))].join('\n');
}
