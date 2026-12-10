// Notifications tab: reminders and updates inside the app (no e-mails).
import { api } from '../api.js';
import { S } from '../state.js';
import { esc, fmtDateTime, toast, $, $$ } from '../util.js';
import { openTaskDetail, changed } from '../work.js';

const ICON = { assigned: '📥', done: '✅', open3: '⏰' };
const icon = k => ICON[k] || (k.startsWith('week') ? '⚠️' : '🔔');

export function renderNotifications(el) {
  const list = S.notifications;
  const unread = list.filter(n => !n.read_at).length;
  el.innerHTML = `
    <header class="page-head"><div><h1>Notifications</h1><p class="sub">${unread ? `${unread} new` : 'All caught up'}</p></div>
      ${unread ? '<button class="btn ghost small" data-read-all>Mark all as read</button>' : ''}</header>
    <section class="panel flush">
      ${list.length ? `<ul class="notes-list">${list.map(n => `<li class="${n.read_at ? '' : 'unread'}" data-note-id="${n.id}" ${n.task_id ? `data-note-task="${n.task_id}"` : ''}>
          <span class="n-ic" aria-hidden="true">${icon(n.kind)}</span>
          <div class="grow"><div>${esc(n.body)}</div><div class="small muted">${esc(fmtDateTime(n.created_at))}</div></div>
          ${n.read_at ? '' : '<span class="dot" aria-label="new"></span>'}</li>`).join('')}</ul>`
        : '<p class="empty">No notifications yet. Reminders about open tasks and new tasks for you will appear here.</p>'}
    </section>`;
  const markRead = async ids => {
    try {
      await api.markNotificationsRead(ids);
      const now = new Date().toISOString();
      S.notifications.forEach(n => { if (!n.read_at && (!ids || ids.includes(n.id))) n.read_at = now; });
      changed();
    } catch (err) { toast(err.message, 'err'); }
  };
  const all = $('[data-read-all]', el); if (all) all.onclick = () => markRead(null);
  $$('[data-note-id]', el).forEach(li => li.onclick = () => {
    const n = S.notifications.find(x => x.id === li.dataset.noteId);
    if (n && !n.read_at) markRead([n.id]);
    if (li.dataset.noteTask) {
      if (S.tasks.some(t => t.id === li.dataset.noteTask)) openTaskDetail(li.dataset.noteTask);
      else toast('That task no longer exists');
    }
  });
}
