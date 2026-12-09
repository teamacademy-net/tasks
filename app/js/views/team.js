// Admin: Team page – approvals, people, and each person's setup
// (daily task list, working days, time zone, role, active).
import { api } from '../api.js';
import { S, isAdmin, person, upsertLocal, dailyItemsOf, workingDays, todayFor, dayStatus } from '../state.js';
import { esc, toast, fmtDateTime, openSheet, confirmBox, $, $$ } from '../util.js';
import { avatar, changed, isPending } from '../work.js';

const DAYS = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [7, 'Sun']];
const ZONES = [['Asia/Kolkata', 'India (IST)'], ['Asia/Qatar', 'Qatar (AST)'], ['Asia/Dubai', 'UAE (GST)'], ['Asia/Riyadh', 'Saudi Arabia'], ['Europe/London', 'UK'], ['Asia/Singapore', 'Singapore']];
const ROLES = { member: 'Team member – sees only own work', viewer: 'Viewer – sees everything, read-only', admin: 'Admin – full control' };
const opt = (v, label, sel) => `<option value="${esc(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${esc(label)}</option>`;

export function renderTeam(el, rerender, params) {
  const reqs = isAdmin() ? (S.accessRequests || []).filter(r => r.status === 'pending') : [];
  const free = S.people.filter(p => !p.user_id && p.active);
  const people = [...S.people].sort((a, b) => (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name));
  el.innerHTML = `
    <header class="page-head"><div><h1>Team</h1><p class="sub">People, their daily tasks and working days</p></div>${isAdmin() ? '<button class="btn primary" data-new-person>＋ Add person</button>' : ''}</header>
    ${isAdmin() && reqs.length ? `<section class="panel"><div class="panel-head"><h2>Waiting for approval <span class="count">${reqs.length}</span></h2></div>
      ${reqs.length ? reqs.map(r => `<div class="approve-row" data-req="${esc(r.user_id)}">
        <div><b>${esc(r.full_name || '(no name given)')}</b> <span class="small muted">${esc(r.email)} · ${esc(fmtDateTime(r.created_at))}</span></div>
        <div class="grid2">
          <label>This is<select data-who>${(() => { const first = (r.full_name || '').toLowerCase().split(' ')[0]; const m = free.find(p => p.name.toLowerCase().split(' ')[0] === first);
            return `<option value="" ${m ? '' : 'selected'}>➕ A new team member</option>` + free.map(p => `<option value="${esc(p.id)}" ${m?.id === p.id ? 'selected' : ''}>${esc(p.name)} (already on the list)</option>`).join(''); })()}</select></label>
          <label>Role<select data-role>${Object.entries(ROLES).map(([k, v]) => opt(k, v, 'member')).join('')}</select></label>
        </div>
        <div class="row gap end"><button class="btn danger ghost small" data-reject>Reject</button><button class="btn primary small" data-approve>Approve</button></div>
      </div>`).join('') : '<p class="small muted">Nobody is waiting. Send your team the app link; they tap <b>New here? Create my account</b> and appear here for you to approve.</p>'}
    </section>` : ''}
    <section class="panel flush"><table class="table"><thead><tr><th>Person</th><th>Daily tasks</th><th>Working days</th><th>Pending</th><th>Today</th></tr></thead><tbody>
      ${people.map(p => { const st = dayStatus(p, todayFor(p)); return `<tr ${isAdmin() ? `data-setup="${p.id}"` : ''} class="${p.active === false ? 'inactive' : ''}">
        <td><span class="row gap">${avatar(p, 'sm')}<span><b>${esc(p.name)}</b>${p.active === false ? ' <span class="pill">inactive</span>' : ''}<div class="small muted">${esc(p.role)}${p.email ? ' · ' + esc(p.email) : ''}${p.user_id ? '' : ' · not signed up'}</div></span></span></td>
        <td>${dailyItemsOf(p).length || '<span class="muted">—</span>'}</td>
        <td class="small">${workingDays(p).length === 7 ? 'Every day' : DAYS.filter(([n]) => workingDays(p).includes(n)).map(([, l]) => l).join(' ')}</td>
        <td>${S.tasks.filter(t => t.owner_id === p.id && isPending(t)).length}</td>
        <td class="small">${st.state === 'work' ? `${st.done}/${st.total}` : st.state === 'leave' ? 'On leave' : st.state === 'off' ? 'Day off' : '—'}</td></tr>`; }).join('')}
    </tbody></table></section>`;

  $$('[data-req]', el).forEach(row => {
    const uid = row.dataset.req;
    $('[data-approve]', row).onclick = async () => {
      try {
        await api.approveAccess(uid, $('[data-who]', row).value || null, $('[data-role]', row).value);
        S.accessRequests = S.accessRequests.filter(r => r.user_id !== uid);
        S.people = await api.refetch('person'); toast('Approved – they can use the app now'); rerender();
      } catch (err) { toast(err.message, 'err'); }
    };
    $('[data-reject]', row).onclick = async () => {
      try { await api.rejectAccess(uid); S.accessRequests = S.accessRequests.filter(r => r.user_id !== uid); toast('Rejected'); rerender(); }
      catch (err) { toast(err.message, 'err'); }
    };
  });
  $$('[data-setup]', el).forEach(r => r.onclick = () => openSetup(r.dataset.setup));
  const np = $('[data-new-person]', el); if (np) np.onclick = () => openSetup(null);
  if (params?.get('edit')) { const id = params.get('edit'); history.replaceState(null, '', '#/team'); openSetup(id); }
}

/** One sheet to set a person up: details, working days, daily task list. */
export function openSetup(id) {
  const existing = id ? person(id) : null;
  const p = existing ? { ...existing } : { role: 'member', active: true, working_days: [1, 2, 3, 4, 5, 6], time_zone: 'Asia/Kolkata' };
  const s = openSheet(existing ? p.name : 'Add a person', `
    <form class="form" data-person-form>
      <div class="grid2">
        <label>Name<input name="name" required value="${esc(p.name)}"></label>
        <label>E-mail <span class="muted">(optional – filled in when they sign up)</span><input type="email" name="email" value="${esc(p.email)}"></label>
        <label>Role<select name="role">${Object.entries(ROLES).map(([k, v]) => opt(k, v, p.role)).join('')}</select></label>
        <label>Time zone<select name="time_zone">${ZONES.map(([k, v]) => opt(k, v, p.time_zone || 'Asia/Kolkata')).join('')}</select></label>
      </div>
      <div><span class="label">Working days</span><div class="daypick">${DAYS.map(([n, l]) => `<label><input type="checkbox" name="wd" value="${n}" ${workingDays(p).includes(n) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>
        <p class="small muted">Daily tasks appear only on these days.</p></div>
      <label class="check-row"><input type="checkbox" name="active" ${p.active !== false ? 'checked' : ''}> Active (untick when someone leaves; their history is kept and they can no longer sign in to see tasks)</label>
      <div class="row gap end"><button class="btn primary">${existing ? 'Save details' : 'Add person'}</button></div>
    </form>
    ${existing ? `<section class="daily-edit"><div class="panel-head"><h3>Daily tasks</h3><span class="small muted">Appear fresh every working day</span></div>
      <ul class="plain" data-items></ul>
      <form class="row gap" data-add-item><input name="title" maxlength="200" placeholder="e.g. Video processing" required><button class="btn primary small">Add</button></form>
      <p class="small muted">Changes apply from today; past history is kept.</p></section>` : ''}`);

  const f = $('[data-person-form]', s.body);
  f.onsubmit = async e => {
    e.preventDefault();
    const wd = $$('input[name=wd]:checked', f).map(x => Number(x.value));
    if (!wd.length) return toast('Pick at least one working day', 'err');
    const row = { name: f.name.value.trim(), email: f.email.value.trim().toLowerCase() || null, role: f.role.value, time_zone: f.time_zone.value, working_days: wd, active: f.active.checked };
    if (!row.name) return toast('Name is required', 'err');
    try {
      const saved = await api.save('person', existing ? { id: existing.id, ...row } : row);
      upsertLocal('people', saved); toast('Saved'); changed();
      if (!existing) { s.close(); openSetup(saved.id); }
    } catch (err) { toast(err.message, 'err'); }
  };
  if (!existing) return;

  const list = $('[data-items]', s.body);
  const draw = () => {
    const items = dailyItemsOf(p);
    list.innerHTML = items.map((i, n) => `<li class="item-row" data-item="${i.id}">
      <input value="${esc(i.title)}" data-title aria-label="Daily task name">
      <button class="icon-btn" data-up ${n === 0 ? 'disabled' : ''} aria-label="Move up">↑</button>
      <button class="icon-btn" data-down ${n === items.length - 1 ? 'disabled' : ''} aria-label="Move down">↓</button>
      <button class="icon-btn danger" data-rm aria-label="Remove">✕</button></li>`).join('') || '<li class="muted small">No daily tasks yet.</li>';
    $$('[data-item]', list).forEach(li => {
      const item = items.find(x => x.id === li.dataset.item);
      const save = async patch => { try { const r = await api.save('dailyItem', { id: item.id, ...patch }); upsertLocal('dailyItems', r); changed(); draw(); } catch (err) { toast(err.message, 'err'); } };
      $('[data-title]', li).onchange = e => e.target.value.trim() && save({ title: e.target.value.trim() });
      const swap = async dir => {
        const i = items.indexOf(item), j = i + dir; if (!items[j]) return;
        const order = [...items]; [order[i], order[j]] = [order[j], order[i]];
        try {
          await Promise.all(order.map((x, k) => (x.sort === k ? null : api.save('dailyItem', { id: x.id, sort: k }).then(r => upsertLocal('dailyItems', r)))));
          changed(); draw();
        } catch (err) { toast(err.message, 'err'); }
      };
      $('[data-up]', li).onclick = () => swap(-1);
      $('[data-down]', li).onclick = () => swap(1);
      $('[data-rm]', li).onclick = async () => { if (await confirmBox(`Remove "${item.title}" from ${p.name}'s daily tasks? Past days stay in the history.`)) save({ active: false }); };
    });
  };
  draw();
  const af = $('[data-add-item]', s.body);
  af.onsubmit = async e => {
    e.preventDefault();
    try {
      const r = await api.save('dailyItem', { person_id: p.id, title: af.title.value.trim(), sort: dailyItemsOf(p).length });
      S.dailyItems.push(r); af.reset(); changed(); draw();
    } catch (err) { toast(err.message, 'err'); }
  };
}
