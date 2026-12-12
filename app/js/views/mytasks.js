// "Today": the one page a team member uses (the admin has it too, for his own work).
// One list with everything to do today: the daily ops checklist (fresh each working day)
// and the person's open one-time tasks (stay until finished). Every item: ▶ Start, then ✓ Finish.
import { S, todayFor, dayStatus, dailyItemsOf, checksOf, onLeave, isWorkingDay, personName, openDailyCheck } from '../state.js';
import { api } from '../api.js';
import { esc, toast, fmtDate, localDay, $, $$ } from '../util.js';
import { latestUpdate, statusKey, openDays, markDone, startTask, reopen, openTaskForm, openTaskDetail, startDaily, finishDaily, undoDaily, changed, proofList, bindProof } from '../work.js';


export function renderMyTasks(el) {
  const me = S.people.find(p => p.id === S.me?.id) || S.me;
  const day = todayFor(me);
  const st = dayStatus(me, day);
  const dailyOn = st.state === 'work';
  // daily items: all of them on a working day; on other days only unfinished work carried over
  const items = dailyItemsOf(me).filter(i => dailyOn || openDailyCheck(me, i, day)?.carried);
  const check = i => openDailyCheck(me, i, day);
  const dayName = d => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long' });
  const mine = S.tasks.filter(t => t.owner_id === me?.id);
  const open = mine.filter(t => t.status !== 'Done').sort((a, b) => (statusKey(b) === 'working') - (statusKey(a) === 'working') || (a.created_at || '').localeCompare(b.created_at || ''));
  const doneTasksToday = mine.filter(t => t.status === 'Done' && localDay(t.completed_at) === day);
  const doneEarlier = mine.filter(t => t.status === 'Done' && localDay(t.completed_at) !== day)
    .sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')).slice(0, 30);

  // one row shape for everything (daily items and tasks look the same)
  const row = ({ key, title, sub, state, note, proof, desc }) => `<li class="w-row ${state}" data-row="${key}">
      <span class="w-dot" aria-hidden="true">${state === 'done' ? '✓' : ''}</span>
      <div class="w-body"><div class="w-title">${esc(title)}</div>
        ${sub ? `<div class="w-sub">${esc(sub)}</div>` : ''}
        ${desc ? `<div class="w-desc">${esc(desc)}</div>` : ''}
        ${note ? `<div class="w-note">${esc(note)}</div>` : ''}${proofList(proof)}</div>
      <div class="w-act">${state === 'todo' ? `<button class="btn w-start" data-start="${key}">Start</button>`
        : state === 'working' ? `<button class="btn w-finish" data-finish="${key}">Finish</button>`
        : `<button class="w-undo" data-undo="${key}" title="Move back">Undo</button>`}</div>
    </li>`;

  const hm = iso => (iso ? new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
  const dailyRow = i => { const c = check(i); return { key: 'd:' + i.id, title: i.title, state: c?.done_at ? 'done' : c ? 'working' : 'todo',
    sub: c?.done_at ? `Finished ${hm(c.done_at)}` : c?.carried ? `In progress since ${dayName(c.day)}` : c ? `In progress since ${hm(c.started_at || c.created_at)}` : '',
    note: c?.done_at ? c?.note : c ? latestUpdate(i.id, c.day)?.body : '', proof: c?.done_at ? c?.proof : [] }; };
  const taskRow = t => { const from = t.created_by && t.created_by !== t.owner_id ? `From ${personName(t.created_by)}` : '';
    const when = t.status === 'Done' ? `Finished ${hm(t.completed_at)}` : statusKey(t) === 'working' ? 'In progress' : openDays(t) >= 3 ? `Open for ${openDays(t)} days` : '';
    return { key: 't:' + t.id, title: t.title, state: statusKey(t), sub: [when, from].filter(Boolean).join(' · '), desc: t.notes, note: t.status === 'Done' ? t.done_note : latestUpdate(t.id)?.body, proof: t.status === 'Done' ? t.proof : [] }; };

  // two clear sections: Daily ops (fixed list from the admin) and Admin's services (work the admin gave them, added by themselves)
  const byState = (x, y) => ({ working: 0, todo: 1, done: 2 }[x.state] - { working: 0, todo: 1, done: 2 }[y.state]);
  const dailyRows = items.map(dailyRow).sort(byState);
  const svcRows = [...open.map(taskRow), ...doneTasksToday.map(taskRow)].sort(byState);
  const todo = [...dailyRows, ...svcRows].filter(r => r.state !== 'done');
  const done = [...dailyRows, ...svcRows].filter(r => r.state === 'done');
  const total = todo.length + done.length;
  const first = (me?.name || '').split(' ')[0];
  const dateLabel = new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  const dayNote = st.state === 'leave' ? `You're on leave today. Your daily work is paused. <button class="link" data-leave-off>Undo</button>`
    : st.state === 'off' ? 'Today is not one of your working days.' : '';

  const pct = total ? Math.round(100 * done.length / total) : 0;
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  el.innerHTML = `
    <div class="w-page">
    <header class="w-head">
      <div><h1>${greet}, ${esc(first)}</h1><p class="sub">${esc(dateLabel)}</p></div>
      ${dailyItemsOf(me).length && isWorkingDay(me, day) && st.state !== 'leave' ? '<button class="btn ghost small" data-leave>On leave today</button>' : ''}
    </header>

    ${total ? `<section class="w-progress"><div class="row between"><b>${done.length} of ${total} done today</b><span class="muted small">${pct}%</span></div>
      <div class="w-bar"><span style="width:${pct}%"></span></div>
      <ul class="w-help small">
        <li>Press <b>Start</b> when you begin a task.</li>
        <li>Press <b>Finish</b> when it's done. You can add a note or a file.</li>
        <li>Not finished today? Leave it <b>In progress</b>. It stays on your list tomorrow.</li>
      </ul></section>` : ''}

    ${dailyItemsOf(me).length ? `<section class="panel w-sec">
      <div class="panel-head"><div><h2>Daily ops</h2><p class="small muted">Your fixed tasks for today</p></div><span class="w-count">${dailyRows.filter(r => r.state === 'done').length}/${dailyRows.length}</span></div>
      ${dayNote ? `<p class="small muted day-note">${dayNote}</p>` : ''}
      ${dailyRows.length ? `<ul class="w-list">${dailyRows.map(row).join('')}</ul>` : ''}
    </section>` : ''}

    <section class="panel w-sec">
      <div class="panel-head"><div><h2>Admin's services</h2><p class="small muted">Tasks the admin gave you</p></div><button class="btn primary small" data-add>＋ Add</button></div>
      ${svcRows.length ? `<ul class="w-list">${svcRows.map(row).join('')}</ul>` : '<p class="empty">Nothing yet. Press ＋ Add when the admin gives you a task.</p>'}
    </section>

    ${doneEarlier.length ? `<details class="panel w-earlier"><summary class="panel-head"><h2>Admin's services · finished earlier</h2><span class="small muted">Show ${doneEarlier.length}</span></summary>
      <ul class="w-list">${doneEarlier.map(t => `<li class="w-row done" data-row="t:${t.id}"><span class="w-dot">✓</span>
        <div class="w-body"><div class="w-title">${esc(t.title)}</div><div class="w-sub">Finished ${esc(fmtDate((t.completed_at || '').slice(0, 10)))}</div>${t.done_note ? `<div class="w-note">${esc(t.done_note)}</div>` : ''}${proofList(t.proof)}</div></li>`).join('')}</ul></details>` : ''}
    </div>`;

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
