// More menu, team, templates, activity log, account.
import { api } from '../api.js';
import { S, isAdmin, personName, domain, category } from '../state.js';
import { esc, fmtDateTime, toast, $ } from '../util.js';
import { domainDot } from '../components.js';

export function renderMore(el) {
  el.innerHTML = `
    <header class="page-head"><h1>More</h1></header>
    <nav class="menu">
      <a href="#/initiatives">🎯 Initiatives & timeline</a>
      <a href="#/activity">🕘 Activity log</a>
      <a href="#/import">⇅ Import & export (CSV / Excel)</a>
      <a href="#/templates">📋 Task templates</a>
      <a href="#/team">👥 Team & roles</a>
      <a href="#/account">🔑 My account & password</a>
      <button data-signout>↩ Sign out</button>
    </nav>
    <p class="muted small">Signed in as ${esc(S.me?.name || S.me?.authEmail)} · ${esc(S.me?.role || 'no role')}</p>`;
  $('[data-signout]', el).onclick = async () => { await api.signOut(); location.hash = '#/'; location.reload(); };
}

export function renderTeam(el) {
  const counts = id => S.tasks.filter(t => t.owner_id === id && t.status !== 'Done').length;
  el.innerHTML = `
    <header class="page-head"><h1>Team</h1>${isAdmin() ? '<button class="btn primary small" data-new-person>+ Person</button>' : ''}</header>
    <ul class="plain people">${S.people.map(p => `<li class="${isAdmin() ? 'clickable' : ''}" ${isAdmin() ? `data-person="${p.id}"` : ''}>
      <div class="row between"><b>${esc(p.name)}${p.is_external ? ' <small class="muted">external</small>' : ''}${p.active ? '' : ' <small class="red">inactive</small>'}</b>
      <span class="pill role-${esc(p.role)}">${esc(p.role)}</span></div>
      <div class="small muted">${esc(p.email || 'no email yet')} · ${counts(p.id)} open task(s) · ${p.user_id ? 'has logged in' : 'not logged in yet'}</div></li>`).join('')}</ul>
    ${isAdmin() ? `<p class="small muted">Roles: <b>Admin</b> sees and edits everything · <b>Member</b> sees and edits only tasks they own or created · <b>Viewer</b> sees everything, read-only.</p>` : ''}`;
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
  el.innerHTML = `<header class="page-head"><h1>My account</h1></header>
    <section class="card"><p><b>${esc(S.me?.name || '')}</b><br><span class="muted">${esc(S.me?.authEmail || '')} · ${esc(S.me?.role || '')}</span></p></section>
    <section class="card"><h2>Set a new password</h2>
      <form class="form" data-pw><label>New password (min 8 characters)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>
      <button class="btn primary">Update password</button></form></section>`;
  $('[data-pw]', el).addEventListener('submit', async e => {
    e.preventDefault();
    try { await api.updatePassword(e.target.pw.value); toast('Password updated'); e.target.reset(); } catch (err) { toast(err.message, 'err'); }
  });
}
