// "Today": the one page a team member uses (the admin has it too, for his own work).
// One list with everything to do today: the daily ops checklist (fresh each working day)
// and the person's open one-time tasks (stay until finished). Every item: ▶ Start, then ✓ Finish.
import { S, todayFor, dayStatus, dailyItemsOf, checksOf, onLeave, isWorkingDay, personName } from '../state.js';
import { api } from '../api.js';
import { esc, toast, fmtDate, $, $$ } from '../util.js';
import { statusKey, openDays, markDone, startTask, reopen, openTaskForm, openTaskDetail, startDaily, finishDaily, undoDaily, changed, proofList, bindProof } from '../work.js';

const ago = n => (n === 0 ? 'added today' : n === 1 ? 'added yesterday' : `added ${n} days ago`);

export function renderMyTasks(el) {
  const me = S.people.find(p => p.id === S.me?.id) || S.me;
  const day = todayFor(me);
  const st = dayStatus(me, day);
  const dailyOn = st.state === 'work';
  const items = dailyOn ? dailyItemsOf(me) : [];
  const checks = checksOf(me, day);
  const check = i => checks.find(c => c.item_id === i.id);
  const mine = S.tasks.filter(t => t.owner_id === me?.id);
  const open = mine.filter(t => t.status !== 'Done').sort((a, b) => (statusKey(b) === 'working') - (statusKey(a) === 'working') || (a.created_at || '').localeCompare(b.created_at || ''));
  const doneTasksToday = mine.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) === day);
  const doneEarlier = mine.filter(t => t.status === 'Done' && (t.completed_at || '').slice(0, 10) !== day)
    .sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')).slice(0, 30);

  // one row shape for everything
  const row = ({ key, title, tag, sub, state, note, proof }) => `<li class="today-row ${state}" data-row="${key}">
      <span class="state-dot" aria-hidden="true">${state === 'done' ? '✓' : state === 'working' ? '▶' : ''}</span>
      <div class="grow"><div class="tt">${esc(title)}</div>
        <div class="tm"><span class="tag ${tag === 'Daily' ? 'tag-daily' : 'tag-task'}">${tag}</span>${sub ? ` <span class="muted">${esc(sub)}</span>` : ''}</div>
        ${note ? `<div class="small">“${esc(note)}”</div>` : ''}${proofList(proof)}</div>
      ${state === 'todo' ? `<button class="btn start small" data-start="${key}">▶ Start</button>`
        : state === 'working' ? `<button class="btn primary small" data-finish="${key}">✓ Finish</button>`
        : `<button class="link small muted" data-undo="${key}">Undo</button>`}
    </li>`;

  const dailyRow = i => { const c = check(i); return { key: 'd:' + i.id, title: i.title, tag: 'Daily', sub: c?.done_at ? '' : c ? 'started' : '', state: c?.done_at ? 'done' : c ? 'working' : 'todo', note: c?.note, proof: c?.proof }; };
  const taskRow = t => ({ key: 't:' + t.id, title: t.title, tag: 'Task', state: statusKey(t),
    sub: (t.status === 'Done' ? '' : statusKey(t) === 'working' ? 'started' : ago(openDays(t))) + (t.created_by && t.created_by !== t.owner_id ? ` · from ${personName(t.created_by)}` : ''),
    note: t.done_note, proof: t.status === 'Done' ? t.proof : [] });

  const todo = [...items.filter(i => !check(i)?.done_at).map(dailyRow), ...open.map(taskRow)]
    .sort((a, b) => (b.state === 'working') - (a.state === 'working'));
  const done = [...items.filter(i => check(i)?.done_at).map(dailyRow), ...doneTasksToday.map(taskRow)];
  const total = todo.length + done.length;
  const first = (me?.name || '').split(' ')[0];
  const dateLabel = new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const dayNote = st.state === 'leave' ? `You're on leave today 🌴 Your daily checklist is paused. <button class="link" data-leave-off>Undo</button>`
    : st.state === 'off' ? 'Today is not one of your working days, so there is no daily checklist. ☀' : '';

  el.innerHTML = `
    <header class="page-head"><div><h1>Hi ${esc(first)} 👋</h1><p class="sub">${esc(dateLabel)}</p></div>
      ${dailyItemsOf(me).length && isWorkingDay(me, day) && st.state !== 'leave' ? '<button class="btn ghost small" data-leave>🌴 On leave today</button>' : ''}</header>

    <ol class="howto"><li><b>1</b> ▶ Start when you begin</li><li><b>2</b> ✓ Finish when done</li><li><b>3</b> ＋ Add extra tasks</li></ol>

    <section class="panel">
      <div class="panel-head"><h2>Today</h2>${total ? `<span class="progress-pill ${!todo.length ? 'all' : ''}">${done.length} / ${total} done</span>` : ''}
        <button class="btn primary small" data-add>＋ Add task</button></div>
      ${dayNote ? `<p class="small muted day-note">${dayNote}</p>` : ''}
      ${todo.length ? `<ul class="today-list">${todo.map(row).join('')}</ul>` : `<p class="empty">${total ? 'All done for today. Great work! 🎉' : 'Nothing for today. Tap ＋ Add task to add something.'}</p>`}
    </section>

    ${done.length ? `<section class="panel"><div class="panel-head"><h2>Done today <span class="count">${done.length}</span></h2></div>
      <ul class="today-list">${done.map(row).join('')}</ul></section>` : ''}

    ${doneEarlier.length ? `<details class="panel"><summary class="panel-head"><h2>Finished earlier <span class="count">${doneEarlier.length}</span></h2><span class="small muted">show</span></summary>
      <ul class="today-list">${doneEarlier.map(t => `<li class="today-row done" data-row="t:${t.id}"><span class="state-dot">✓</span>
        <div class="grow"><div class="tt">${esc(t.title)}</div><div class="tm muted">Finished ${esc(fmtDate((t.completed_at || '').slice(0, 10)))}</div>${t.done_note ? `<div class="small">“${esc(t.done_note)}”</div>` : ''}${proofList(t.proof)}</div></li>`).join('')}</ul></details>` : ''}`;

  bindProof(el);
  const item = key => dailyItemsOf(me).find(i => 'd:' + i.id === key);
  const task = key => S.tasks.find(t => 't:' + t.id === key);
  $$('[data-start]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.start; k.startsWith('d:') ? startDaily(item(k), me) : startTask(task(k)); });
  $$('[data-finish]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.finish; k.startsWith('d:') ? finishDaily(item(k), me) : markDone(task(k)); });
  $$('[data-undo]', el).forEach(b => b.onclick = e => { e.stopPropagation(); const k = b.dataset.undo; k.startsWith('d:') ? undoDaily(item(k), me) : reopen(task(k)); });
  $$('[data-row^="t:"]', el).forEach(r => r.onclick = e => { if (!e.target.closest('a,button')) openTaskDetail(r.dataset.row.slice(2)); });
  $('[data-add]', el).onclick = () => openTaskForm();
  const leaveBtn = $('[data-leave]', el) || $('[data-leave-off]', el);
  if (leaveBtn) leaveBtn.onclick = async () => {
    try {
      if (onLeave(me, day)) { await api.removeLeave(me.id, day); S.leaveDays = S.leaveDays.filter(l => !(l.person_id === me.id && l.day === day)); toast('Welcome back'); }
      else { const r = await api.addLeave(me.id, day); S.leaveDays.push(r); toast('Marked as on leave today'); }
      changed();
    } catch (err) { toast(err.message, 'err'); }
  };
}
