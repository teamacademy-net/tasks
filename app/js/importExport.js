// CSV / Excel import and Excel export.
import { api } from './api.js';
import { S, domain, personName, category, initiative, canWrite, upsertLocal, linkStages, FEATURES } from './state.js';
import { esc, toast, download, parseCsv, toCsv, ymd, today, STATUSES, $ } from './util.js';
import { SHARED_FIELDS, TRACKERS, trackerFields } from './trackers.js';
import { changed } from './forms.js';

const XLSX_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
let xlsxMod = null;
async function loadXlsx() {
  if (xlsxMod) return xlsxMod;
  try { xlsxMod = await import(XLSX_URL); return xlsxMod; } catch { return null; }
}

// ---------------------------------------------------------------- export
export async function exportRows(name, rows, sheetName = 'Sheet1') {
  if (!rows.length) return toast('Nothing to export', 'err');
  const X = await loadXlsx();
  if (!X) { download(name + '.csv', toCsv(rows)); return toast('Excel library unavailable – exported CSV (opens in Excel)'); }
  const wb = X.utils.book_new();
  const ws = X.utils.json_to_sheet(rows);
  ws['!cols'] = Object.keys(rows[0]).map(k => ({ wch: Math.min(50, Math.max(10, k.length + 2, ...rows.slice(0, 200).map(r => String(r[k] ?? '').length))) }));
  X.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  X.writeFile(wb, name + '.xlsx');
}

export function taskExportRows(tasks) {
  return tasks.map(t => ({
    Domain: domain(t.domain_id).name, Category: category(t.category_id)?.name || '', Task: t.title, Owner: personName(t.owner_id),
    Deadline: t.deadline, Priority: t.priority, Status: t.status, 'Start date': t.start_date || '', '% complete': t.pct_complete,
    Initiative: initiative(t.initiative_id)?.title || '', Repeats: t.recurrence, Notes: t.notes || '',
    Links: (t.links || []).map(l => l.url).join(' '), 'Created by': personName(t.created_by), 'Last updated': (t.updated_at || '').slice(0, 16).replace('T', ' '),
  }));
}

function productRow(p) {
  const r = {};
  for (const f of SHARED_FIELDS) {
    let v = p[f.key];
    if (f.type === 'person') v = personName(v) === '—' ? '' : personName(v);
    if (f.type === 'bool') v = v ? 'Y' : 'N';
    r[f.label] = v ?? '';
  }
  for (const f of trackerFields(p.tracker)) {
    let v = (p.extra || {})[f.key];
    if (f.type === 'bool') v = v ? 'Y' : 'N';
    if (f.type === 'product') v = S.products.find(x => x.id === v)?.name || '';
    if (f.type === 'products') v = (v || []).map(id => S.products.find(x => x.id === id)?.name).filter(Boolean).join('; ');
    r[f.label] = v ?? '';
  }
  const known = new Set(trackerFields(p.tracker).map(f => f.key));
  for (const [k, v] of Object.entries(p.extra || {})) if (!known.has(k)) r[k] = v;
  r['Current stage'] = p.current_stage || '';
  r['Archived'] = p.archived ? 'Y' : 'N';
  for (const st of p.stages || []) r[`Stage ${st.sort}: ${st.name}`] = `${st.status}${st.assignee_id ? ' · ' + personName(st.assignee_id) : ''}${st.due_date ? ' · due ' + st.due_date : ''}`;
  return r;
}
export function exportProducts(tracker, list) { return exportRows(`${TRACKERS[tracker].label.replace(/\s/g, '-')}-${today()}`, list.map(productRow), TRACKERS[tracker].label); }

export async function exportEverything() {
  const X = await loadXlsx();
  if (!X) return toast('Excel library could not load (check internet). Use the per-view CSV export.', 'err');
  const wb = X.utils.book_new();
  const add = (name, rows) => rows.length && X.utils.book_append_sheet(wb, X.utils.json_to_sheet(rows), name.slice(0, 31));
  add('Tasks', taskExportRows(S.tasks));
  add('Initiatives', S.initiatives.map(i => ({ Initiative: i.title, Domain: domain(i.domain_id).name, Owner: personName(i.owner_id), Status: i.status, 'Start date': i.start_date, 'Target date': i.target_date, Description: i.description })));
  if (FEATURES.academy) for (const [k, t] of Object.entries(TRACKERS)) add(t.label, S.products.filter(p => p.tracker === k).map(productRow));
  if (!wb.SheetNames.length) return toast('Nothing to export yet', 'err');
  X.writeFile(wb, `command-centre-${today()}.xlsx`);
}

// ---------------------------------------------------------------- templates (blank import files)
export const TASK_COLUMNS = ['Task', 'Owner', 'Deadline', 'Business', 'Notes', 'Remind weekly'];
export const INITIATIVE_COLUMNS = ['Initiative', 'Domain', 'Category', 'Owner', 'Start date', 'Target date', 'Status', 'Description'];
export function templateFor(kind) {
  if (kind === 'tasks') return TASK_COLUMNS;
  if (kind === 'initiatives') return INITIATIVE_COLUMNS;
  return [...SHARED_FIELDS.filter(f => f.type !== 'readonly').map(f => f.label), ...trackerFields(kind).map(f => f.label)];
}
export function downloadTemplate(kind) {
  const cols = templateFor(kind);
  download(`import-template-${kind}.csv`, '﻿' + cols.map(c => (/[",]/.test(c) ? `"${c}"` : c)).join(',') + '\n');
}

// ---------------------------------------------------------------- parsing helpers
const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z0-9%]/g, '');
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
export function parseDate(v) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date && !isNaN(v)) return ymd(v);
  if (typeof v === 'number') { const d = new Date(Math.round((v - 25569) * 86400000)); return ymd(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return ymd(new Date(+m[1], m[2] - 1, +m[3]));
  if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; return ymd(new Date(y, m[2] - 1, +m[1])); } // day first
  if ((m = s.match(/^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-,]*(\d{2,4})$/))) { const y = +m[3] < 100 ? 2000 + +m[3] : +m[3]; const mo = MONTHS[m[2].toLowerCase()]; if (mo) return ymd(new Date(y, mo - 1, +m[1])); }
  if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(Number(s));
  return undefined; // = invalid
}
const parseBool = v => /^(y|yes|true|1|✓|✔|done|x)$/i.test(String(v ?? '').trim());
const PRIO = { p1: 'P1', high: 'P1', urgent: 'P1', '1': 'P1', p2: 'P2', medium: 'P2', normal: 'P2', '2': 'P2', p3: 'P3', low: 'P3', '3': 'P3' };
const findDomain = v => S.domains.find(d => [norm(d.id), norm(d.name)].includes(norm(v)) || (norm(v) === 'farm' && d.id === 'RRF') || norm(d.name).startsWith(norm(v)) && norm(v).length > 3);
const findPerson = v => S.people.find(p => norm(p.name) === norm(v) || (p.email && p.email.toLowerCase() === String(v).trim().toLowerCase()) || norm(p.name.split(' ')[0]) === norm(v));
const findCategory = (domainId, v) => S.categories.find(c => c.domain_id === domainId && norm(c.name) === norm(v)) || S.categories.find(c => c.domain_id === domainId && norm(v).length > 3 && norm(c.name).startsWith(norm(v)));
function pick(row, aliases) {
  for (const [k, v] of Object.entries(row)) if (aliases.includes(norm(k))) return v;
  return undefined;
}

async function readFile(file) {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt')) return { sheets: { Sheet1: parseCsv(await file.text()) } };
  const X = await loadXlsx();
  if (!X) throw new Error('Excel library could not load. Save the sheet as CSV and import that instead.');
  const wb = X.read(await file.arrayBuffer(), { cellDates: true });
  const sheets = {};
  for (const n of wb.SheetNames) sheets[n] = X.utils.sheet_to_json(wb.Sheets[n], { defval: '', raw: true });
  return { sheets };
}

// Returns [{ row (db object) | null, errors: [], warnings: [], src }]
export function mapTaskRows(rows) {
  return rows.map(src => {
    const errors = [], warnings = [];
    const title = String(pick(src, ['task', 'title', 'taskname']) ?? '').trim();
    if (!title) errors.push('Task is empty');
    const domRaw = pick(src, ['domain', 'venture', 'business']) ?? '';
    const d = domRaw === '' ? (S.domains[0] || { id: 'TA' }) : findDomain(domRaw);
    if (!d) errors.push(`Unknown business "${domRaw}"`);
    const catRaw = pick(src, ['category', 'subtracker', 'subcategory']);
    const cat = d && catRaw ? findCategory(d.id, catRaw) : null;
    if (catRaw && d && !cat) warnings.push(`Category "${catRaw}" not found – left empty`);
    const ownerRaw = pick(src, ['owner', 'assignee', 'assignedto', 'responsible']);
    const owner = ownerRaw ? findPerson(ownerRaw) : null;
    if (!owner) errors.push(ownerRaw ? `Unknown owner "${ownerRaw}"` : 'Owner is empty');
    const deadline = parseDate(pick(src, ['deadline', 'due', 'duedate', 'targetdate']));
    if (deadline === undefined) errors.push('Deadline not a date');   // empty is fine: deadlines are optional
    const prioRaw = pick(src, ['priority']);
    const priority = PRIO[norm(prioRaw)] || 'P2';
    if (prioRaw && !PRIO[norm(prioRaw)]) warnings.push(`Priority "${prioRaw}" → P2`);
    const statusRaw = pick(src, ['status']);
    const status = norm(statusRaw) === 'done' ? 'Done' : 'Not started';   // only Pending / Done now
    const start = parseDate(pick(src, ['startdate', 'start']));
    const iniRaw = pick(src, ['initiative']);
    const ini = iniRaw ? S.initiatives.find(i => norm(i.title) === norm(iniRaw)) : null;
    if (iniRaw && !ini) warnings.push(`Initiative "${iniRaw}" not found – not linked`);
    const pct = Number(String(pick(src, ['%complete', 'complete', 'pctcomplete', 'progress']) ?? '').replace('%', '')) || 0;
    const rec = norm(pick(src, ['remindweekly', 'repeats', 'recurrence', 'recurring', 'weeklyreminder']));
    const recYes = ['yes', 'y', 'true', '1'].includes(rec) || rec.startsWith('week');
    const row = errors.length ? null : {
      title, domain_id: d.id, category_id: cat?.id ?? null, owner_id: owner.id, deadline: deadline || null, priority, status,
      start_date: start || null, initiative_id: ini?.id ?? null, notes: pick(src, ['notes', 'comments', 'remarks']) || null,
      pct_complete: Math.max(0, Math.min(100, pct)), recurrence: 'none', remind_weekly: recYes,
    };
    return { row, errors, warnings, src };
  });
}

export function mapInitiativeRows(rows) {
  return rows.map(src => {
    const errors = [], warnings = [];
    const title = String(pick(src, ['initiative', 'title', 'name']) ?? '').trim();
    if (!title) errors.push('Initiative is empty');
    const d = findDomain(pick(src, ['domain']) ?? '');
    if (!d) errors.push('Unknown domain');
    const target = parseDate(pick(src, ['targetdate', 'target', 'deadline']));
    if (!target) errors.push('Target date missing/invalid');
    const owner = findPerson(pick(src, ['owner']) ?? '');
    const catRaw = pick(src, ['category']);
    const cat = d && catRaw ? findCategory(d.id, catRaw) : null;
    const status = STATUSES.find(s => norm(s) === norm(pick(src, ['status']))) || 'Not started';
    const row = errors.length ? null : { title, domain_id: d.id, category_id: cat?.id ?? null, owner_id: owner?.id ?? null, start_date: parseDate(pick(src, ['startdate', 'start'])) || null, target_date: target, status, description: pick(src, ['description', 'goal', 'notes']) || null };
    return { row, errors, warnings, src };
  });
}

export function mapProductRows(rows, tracker) {
  const extras = trackerFields(tracker);
  const all = [...SHARED_FIELDS.map(f => ({ ...f, shared: true })), ...extras];
  const lookup = new Map();
  for (const f of all) { lookup.set(norm(f.label), f); lookup.set(norm(f.key), f); }
  lookup.set('productid', SHARED_FIELDS[0]); lookup.set('code', SHARED_FIELDS[0]); lookup.set('url', SHARED_FIELDS.find(f => f.key === 'product_url')); lookup.set('price', SHARED_FIELDS.find(f => f.key === 'published_price'));
  return rows.map(src => {
    const errors = [], warnings = [];
    const row = { tracker, extra: {} };
    for (const [k, raw] of Object.entries(src)) {
      if (raw === '' || raw === null || raw === undefined) continue;
      const f = lookup.get(norm(k));
      if (/^(current stage|archived|stage \d+:.*)$/i.test(k.trim())) continue; // exported pipeline columns are not re-imported
      if (!f) { row.extra[k.trim()] = raw instanceof Date ? ymd(raw) : raw; continue; } // unknown column – kept
      let v = raw;
      switch (f.type) {
        case 'date': v = parseDate(raw); if (v === undefined) { warnings.push(`${f.label}: "${raw}" is not a date`); v = null; } break;
        case 'number': v = Number(String(raw).replace(/[^0-9.-]/g, '')); if (isNaN(v)) v = null; break;
        case 'bool': v = parseBool(raw); break;
        case 'person': { const p = findPerson(raw); if (!p) warnings.push(`Owner "${raw}" not found`); v = p?.id ?? null; break; }
        case 'status': v = STATUSES.find(s => norm(s) === norm(raw)) || 'Not started'; break;
        case 'readonly': continue;
        case 'product': { const p = S.products.find(x => x.tracker === f.tracker && (norm(x.name) === norm(raw) || norm(x.product_code) === norm(raw))); v = p?.id ?? null; if (!p) warnings.push(`${f.label} "${raw}" not found`); break; }
        case 'products': v = String(raw).split(/[;,\n]/).map(s => s.trim()).filter(Boolean).map(n => S.products.find(x => x.tracker === f.tracker && (norm(x.name) === norm(n) || norm(x.product_code) === norm(n)))?.id).filter(Boolean); break;
        default: v = raw instanceof Date ? ymd(raw) : String(raw).trim();
      }
      if (f.shared) row[f.key] = v; else row.extra[f.key] = v;
    }
    if (!row.name) errors.push('Name is empty');
    return { row: errors.length ? null : row, errors, warnings, src };
  });
}

// ---------------------------------------------------------------- import screen
export function renderImport(el) {
  if (!canWrite()) { el.innerHTML = '<p class="card">Viewers cannot import.</p>'; return; }
  const kinds = { tasks: 'One-time tasks', ...(!FEATURES.academy ? {} : Object.fromEntries(Object.entries(TRACKERS).map(([k, t]) => [k, `Academy: ${t.label}`]))) };
  el.innerHTML = `
    <header class="page-head"><h1>Import & export</h1></header>
    <section class="card">
      <h2>Import from CSV or Excel</h2>
      <ol class="small steps">
        <li>Choose what you are importing and download the blank template (or use your own sheet – column names are matched automatically).</li>
        <li>Fill it in: one row per task. <b>Owner</b> must match a name on the Team page. <b>Deadline</b> is optional (e.g. 31/01/2027). <b>Business</b>: Team Academy, Team Solutions or RRF (empty = Team Academy). <b>Remind weekly</b>: yes / no.</li>
        <li>Upload. You'll see a preview with any problems before anything is saved.</li>
      </ol>
      <div class="grid2">
        <label>Import<select data-kind>${Object.entries(kinds).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
        <label>File (.csv, .xlsx)<input type="file" accept=".csv,.xlsx,.xls,.txt" data-file></label>
      </div>
      <div class="row gap"><button class="btn ghost small" data-template>⇩ Blank template</button></div>
      <div data-preview></div>
    </section>
    <section class="card">
      <h2>Export</h2>
      <p class="small muted">The Tasks page also has its own “⇩ Excel” button that exports exactly what you are looking at.</p>
      <button class="btn" data-export-all>⇩ Export everything to one Excel file</button>
    </section>`;
  const kindSel = $('[data-kind]', el), fileIn = $('[data-file]', el), prev = $('[data-preview]', el);
  $('[data-template]', el).onclick = () => downloadTemplate(kindSel.value);
  $('[data-export-all]', el).onclick = exportEverything;
  const go = async () => {
    const file = fileIn.files[0]; if (!file) return;
    prev.innerHTML = '<p class="muted">Reading…</p>';
    try {
      const { sheets } = await readFile(file);
      const names = Object.keys(sheets);
      const sheetSel = names.length > 1 ? `<label>Sheet<select data-sheet>${names.map(n => `<option>${esc(n)}</option>`).join('')}</select></label>` : '';
      const draw = sheetName => {
        const rows = sheets[sheetName] || [];
        const k = kindSel.value;
        const mapped = k === 'tasks' ? mapTaskRows(rows) : k === 'initiatives' ? mapInitiativeRows(rows) : mapProductRows(rows, k);
        const good = mapped.filter(m => m.row);
        const head = rows[0] ? Object.keys(rows[0]) : [];
        prev.innerHTML = `${sheetSel}
          <p><b>${good.length}</b> of ${mapped.length} rows ready${mapped.length - good.length ? `, <span class="red">${mapped.length - good.length} with errors (skipped)</span>` : ''}.</p>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>#</th><th>Result</th>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead>
          <tbody>${mapped.slice(0, 300).map((m, i) => `<tr class="${m.row ? '' : 'bad'}"><td>${i + 2}</td><td>${m.errors.length ? '✕ ' + esc(m.errors.join('; ')) : '✓'}${m.warnings.length ? `<br><small class="amber">${esc(m.warnings.join('; '))}</small>` : ''}</td>
            ${head.map(h => `<td>${esc(m.src[h] instanceof Date ? ymd(m.src[h]) : m.src[h])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
          ${good.length ? `<button class="btn primary" data-do-import>Import ${good.length} row(s)</button>` : ''}`;
        const ss = $('[data-sheet]', prev); if (ss) { ss.value = sheetName; ss.onchange = () => draw(ss.value); }
        const btn = $('[data-do-import]', prev);
        if (btn) btn.onclick = async () => {
          btn.disabled = true; btn.textContent = 'Importing…';
          try {
            const kind = k === 'tasks' ? 'task' : k === 'initiatives' ? 'initiative' : 'product';
            const saved = await api.insertMany(kind, good.map(m => m.row));
            const list = kind === 'task' ? 'tasks' : kind === 'initiative' ? 'initiatives' : 'products';
            saved.forEach(r => upsertLocal(list, r));
            if (kind === 'product') { S.productStages = (await api.loadAll()).productStages; linkStages(); }
            toast(`Imported ${saved.length} row(s)`); prev.innerHTML = `<p>✓ Imported ${saved.length} row(s).</p>`; fileIn.value = ''; changed();
          } catch (err) { toast(err.message, 'err'); btn.disabled = false; btn.textContent = 'Try again'; }
        };
      };
      draw(names[0]);
    } catch (err) { prev.innerHTML = `<p class="red">${esc(err.message)}</p>`; }
  };
  fileIn.onchange = go; kindSel.onchange = go;
}
