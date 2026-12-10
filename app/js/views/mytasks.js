// "My work": the one page a team member uses (the admin has it too, for his own work).
//   1. Today's checklist – the daily ops tasks the admin set up, fresh each working day.
//   2. My tasks – one-time tasks: To do → Working on it → Done (all three always one tap away).
import { S, todayFor, dayStatus, dailyItemsOf, checksOf, onLeave, isWorkingDay, personName } from '../state.js';
import { api } from '../api.js';
import { esc, toast, $, $$ } from '../util.js';
import { statusKey, dueText, actionButton, markDone, startTask, openTaskForm, openTaskDetail, toggleDaily, addDailyNote, changed, proofList, bindProof } from '../work.js';

const TABS = [['todo', 'To do'], ['working', 'Working on it'], ['done', 'Done']];

export function renderMyTasks(el, rerender, params) {
  const me = S.people.find(p => p.id === S.me?.id) || S.me;
  const day = todayFor(me);
  const st = dayStatus(me, day);
  const items = dailyItemsOf(me);
  const checks = checksOf(me, day);
  const mine = S.tasks.filter(t => t.owner_id === me?.id);
  const groups = { todo: [], working: [], done: [] };
  mine.forEach(t => groups[statusKey(t)].push(t));
  groups.todo.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  groups.working.sort((a, b) => (a.started_at || a.created_at || '').localeCompare(b.started_at || b.created_at || ''));
  groups.done.sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || ''));
  const tab = params?.get('tab') || (groups.working.length ? 'working' : 'todo');
  const first = (me?.name || '').split(' ')[0];
  const dateLabel = new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const base = location.hash.startsWith('#/mine') ? '#/mine' : '#/';

  const checklist = () => {
    if (!items.length) return '<p class="empty">No daily checklist set for you yet.</p>';
    if (st.state === 'leave') return `<p class="empty">You're on leave today 🌴 <button class="link" data-leave-off>Undo</button></p>`;
    if (st.state === 'off') return '<p class="empty">Today is not one of your working days. Enjoy! ☀</p>';
    return `<ul class="checklist">${items.map(i => {
      const c = checks.find(x => x.item_id === i.id);
      return `<li class="${c ? 'ticked' : ''}">
        <button class="tick" data-tick="${i.id}" aria-pressed="${!!c}" aria-label="${c ? 'Untick' : 'Tick'} ${esc(i.title)}">${c ? '✓' : ''}</button>
        <div class="grow"><div class="ct">${esc(i.title)}</div>${c?.note ? `<div class="small muted">${esc(c.note)}</div>` : ''}${proofList(c?.proof)}</div>
        ${c ? `<button class="link small" data-note="${i.id}">${c.note || c.proof?.length ? 'Edit note' : '+ Note / proof'}</button>` : ''}
      </li>`;
    }).join('')}</ul>`;
  };

  const card = t => `<li class="tcard" data-open="${t.id}">
      <div class="grow"><div class="tt">${esc(t.title)}</div>
        <div class="tm muted">${esc(dueText(t))}${t.created_by && t.created_by !== t.owner_id ? ` · from ${esc(personName(t.created_by))}` : ''}</div>
        ${t.status === 'Done' && t.done_note ? `<div class="small">“${esc(t.done_note)}”</div>` : ''}${t.status === 'Done' ? proofList(t.proof) : ''}</div>
      ${actionButton(t)}</li>`;
  const emptyText = { todo: 'Nothing to do. Add a task when you get one.', working: 'Nothing in progress. Tap ▶ Start on a task when you begin it.', done: 'Finished tasks will show here.' };

  el.innerHTML = `
    <header class="page-head"><div><h1>Hi ${esc(first)} 👋</h1><p class="sub">${esc(dateLabel)}</p></div>
      ${items.length && isWorkingDay(me, day) ? `<button class="btn ghost small" data-leave>${onLeave(me, day) ? 'Back at work' : '🌴 On leave today'}</button>` : ''}</header>

    <ol class="howto"><li><b>1</b> Tick your checklist</li><li><b>2</b> ▶ Start a task</li><li><b>3</b> ✓ Finish it</li></ol>

    <section class="panel">
      <div class="panel-head"><h2>Today's checklist</h2>${st.state === 'work' ? `<span class="progress-pill ${st.done === st.total ? 'all' : ''}">${st.done} / ${st.total}</span>` : ''}</div>
      ${checklist()}
    </section>

    <section class="panel">
      <div class="panel-head"><h2>My tasks</h2><button class="btn primary small" data-add>＋ Add task</button></div>
      <div class="tabs big">${TABS.map(([k, l]) => `<a class="${tab === k ? 'on' : ''} tab-${k}" href="${base}?tab=${k}">${l} <span class="count">${groups[k].length}</span></a>`).join('')}</div>
      ${groups[tab]?.length ? `<ul class="tcards">${groups[tab].map(card).join('')}</ul>` : `<p class="empty">${emptyText[tab] || ''}</p>`}
    </section>`;

  bindProof(el);
  const find = id => S.tasks.find(t => t.id === id);
  $$('[data-tick]', el).forEach(b => b.onclick = () => toggleDaily(items.find(i => i.id === b.dataset.tick), me));
  $$('[data-note]', el).forEach(b => b.onclick = () => addDailyNote(items.find(i => i.id === b.dataset.note), me));
  $$('[data-start]', el).forEach(b => b.onclick = e => { e.stopPropagation(); startTask(find(b.dataset.start)); });
  $$('[data-finish]', el).forEach(b => b.onclick = e => { e.stopPropagation(); markDone(find(b.dataset.finish)); });
  $$('[data-open]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button')) openTaskDetail(r.dataset.open); });
  const add = $('[data-add]', el); if (add) add.onclick = () => openTaskForm();
  const leaveBtn = $('[data-leave]', el) || $('[data-leave-off]', el);
  if (leaveBtn) leaveBtn.onclick = async () => {
    try {
      if (onLeave(me, day)) { await api.removeLeave(me.id, day); S.leaveDays = S.leaveDays.filter(l => !(l.person_id === me.id && l.day === day)); toast('Welcome back'); }
      else { const r = await api.addLeave(me.id, day); S.leaveDays.push(r); toast('Marked as on leave today'); }
      changed();
    } catch (err) { toast(err.message, 'err'); }
  };
}
