// More menu, team, templates, activity log, account.
import { api } from '../api.js';
import { S, isAdmin, personName, domain, category } from '../state.js';
import { esc, fmtDateTime, toast, $, $$ } from '../util.js';
import { domainDot } from '../components.js';

const pendingCount = () => (S.accessRequests || []).filter(r => r.status === 'pending').length;

export function renderMore(el) {
  el.innerHTML = `
    <header class="page-head"><div><h1>More</h1></div></header>
    <nav class="menu panel">
      ${isAdmin() ? '<a href="#/import">⇅ Import tasks from Excel / export everything</a>' : ''}
      <a href="#/account">🔑 My account & password</a>
      <button data-signout>↩ Sign out</button>
    </nav>
    <p class="muted small">Signed in as ${esc(S.me?.name || S.me?.authEmail)} · ${esc(S.me?.role || 'no role')}</p>`;
  $('[data-signout]', el).onclick = async () => { await api.signOut(); location.hash = '#/'; location.reload(); };
}

export function renderTeam(el, rerender) {
  const counts = id => S.tasks.filter(t => t.owner_id === id && t.status !== 'Done').length;
  const reqs = isAdmin() ? (S.accessRequests || []).filter(r => r.status === 'pending') : [];
  const free = S.people.filter(p => !p.user_id && p.active);
  el.innerHTML = `
    <header class="page-head"><h1>Team</h1>${isAdmin() ? '<button class="btn primary small" data-new-person>+ Person</button>' : ''}</header>
    ${isAdmin() ? `<section class="card"><h2>🙋 Waiting for approval <span class="count">${reqs.length}</span></h2>
      ${reqs.length ? reqs.map(r => `<div class="approve-row" data-req="${esc(r.user_id)}">
        <div><b>${esc(r.full_name || '(no name given)')}</b> <span class="small muted">${esc(r.email)} · asked ${esc(fmtDateTime(r.created_at))}</span></div>
        <div class="grid2">
          <label>This is<select data-who>${(() => { const first = (r.full_name || '').toLowerCase().split(' ')[0]; const m = free.find(p => p.name.toLowerCase().split(' ')[0] === first);
            return `<option value="" ${m ? '' : 'selected'}>➕ A new team member</option>` + free.map(p => `<option value="${esc(p.id)}" ${m?.id === p.id ? 'selected' : ''}>${esc(p.name)} (already on the list)</option>`).join(''); })()}</select></label>
          <label>Role<select data-role><option value="member" selected>Member – sees only own tasks</option><option value="viewer">Viewer – sees all, read-only</option><option value="admin">Admin – full control</option></select></label>
        </div>
        <div class="row gap end"><button class="btn danger ghost small" data-reject>Reject</button><button class="btn primary small" data-approve>Approve</button></div>
      </div>`).join('') : `<p class="small muted">Nobody is waiting. Send your team the app link. They tap <b>Create my account</b>, and they appear here for you to approve.</p>`}
    </section>` : ''}
    <ul class="plain people">${S.people.map(p => `<li class="${isAdmin() ? 'clickable' : ''}" ${isAdmin() ? `data-person="${p.id}"` : ''}>
      <div class="row between"><b>${esc(p.name)}${p.is_external ? ' <small class="muted">external</small>' : ''}${p.active ? '' : ' <small class="red">inactive</small>'}</b>
      <span class="pill role-${esc(p.role)}">${esc(p.role)}</span></div>
      <div class="small muted">${esc(p.email || 'no email yet')} · ${counts(p.id)} open task(s) · ${p.user_id ? 'has logged in' : 'not logged in yet'}</div></li>`).join('')}</ul>
    ${isAdmin() ? `<p class="small muted">Roles: <b>Admin</b> assigns and monitors everything · <b>Member</b> sees only their own tasks · <b>Viewer</b> sees everything, read-only.</p>` : ''}`;
  $$('[data-req]', el).forEach(row => {
    const uid = row.dataset.req;
    $('[data-approve]', row).onclick = async () => {
      const who = $('[data-who]', row).value, role = $('[data-role]', row).value;
      try {
        await api.approveAccess(uid, who || null, role);
        S.accessRequests = S.accessRequests.filter(r => r.user_id !== uid);
        S.people = await api.refetch('person');
        toast('Approved – they can use the app now'); rerender();
      } catch (err) { toast(err.message, 'err'); }
    };
    $('[data-reject]', row).onclick = async () => {
      try { await api.rejectAccess(uid); S.accessRequests = S.accessRequests.filter(r => r.user_id !== uid); toast('Rejected'); rerender(); }
      catch (err) { toast(err.message, 'err'); }
    };
  });
}

export function renderTemplates(el) {
  el.innerHTML = `
    <header class="page-head"><h1>Task templates</h1>${isAdmin() ? '<button class="btn primary small" data-new-template>+ Template</button>' : ''}</header>
    <p class="small muted">Templates pre-fill a new task (title, domain, priority, repeat and how many days it normally takes). Pick one at the top of “New task”.</p>
    <ul class="plain">${S.templates.map(t => `<li class="${isAdmin() ? 'clickable' : ''}" ${isAdmin() ? `data-template-id="${t.id}"` : ''}>
      ${domainDot(t.domain_id)} <b>${esc(t.name)}</b> <span class="small muted">${esc(t.title)} · ${esc(category(t.category_id)?.name || domain(t.domain_id).name)} · ${t.duration_days}d${t.recurrence !== 'none' ? ' · ' + t.recurrence : ''}</span></li>`).join('') || '<li class="muted">No templates yet.</li>'}</ul>`;
}

export async function renderActivity(el) {
  el.innerHTML = '<header class="page-head"><h1>Activity log</h1></header><p class="muted">Loading…</p>';
  try {
    const rows = await api.recentActivity(150);
    el.innerHTML = `<header class="page-head"><h1>Activity log</h1></header>
      <ul class="plain activity-list">${rows.map(a => {
        const attr = a.entity_type === 'task' ? `data-task="${a.entity_id}"` : a.entity_type === 'product' ? `data-product="${a.entity_id}"` : `data-initiative="${a.entity_id}"`;
        return `<li class="clickable" ${a.action === 'deleted' ? '' : attr}><span class="small muted">${esc(fmtDateTime(a.created_at))}</span>
          <b>${esc(personName(a.actor_id) === '—' ? 'System' : personName(a.actor_id))}</b> ${esc(a.action)} ${esc(a.entity_type)}
          <b>${esc(a.entity_title || '')}</b>${a.changes ? `<div class="small muted">${esc(Object.keys(a.changes).filter(k => k !== 'comment').join(', ') || a.changes.comment || '')}</div>` : ''}</li>`;
      }).join('') || '<li class="muted">No activity yet.</li>'}</ul>`;
  } catch (err) { el.innerHTML = `<p class="red">${esc(err.message)}</p>`; }
}

export function renderAccount(el) {
  el.innerHTML = `<header class="page-head"><h1>My account</h1>${S.me?.role === 'member' ? '<a class="btn ghost small" href="#/">← Back</a>' : ''}</header>
    <section class="card"><p><b>${esc(S.me?.name || '')}</b><br><span class="muted">${esc(S.me?.authEmail || '')} · ${esc(S.me?.role || '')}</span></p></section>
    ${S.me?.adminLink ? '' : `<section class="card"><h2>Set a new password</h2>
      <form class="form" data-pw><label>New password (min 8 characters)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>
      <button class="btn primary">Update password</button></form></section>`}
    ${S.me?.role === 'admin' ? `<section class="card"><h2>More</h2><p><a href="#/mine">☀ My own tasks and checklist</a></p><p><a href="#/import">⇅ Import tasks from Excel</a></p></section>` : ''}
    <section class="card"><button class="btn ghost" data-signout-acc>↩ Sign out</button></section>`;
  $('[data-signout-acc]', el).onclick = async () => { await api.signOut(); location.hash = '#/'; location.reload(); };
  const pw = $('[data-pw]', el); if (pw) pw.addEventListener('submit', async e => {
    e.preventDefault();
    try { await api.updatePassword(e.target.pw.value); toast('Password updated'); e.target.reset(); } catch (err) { toast(err.message, 'err'); }
  });
}
