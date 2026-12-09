// "My day": the one page a team member uses (the admin has it too, for his own work).
//   1. Today's daily tasks – a fresh checklist on each working day.
//   2. One-time tasks – pending until done, with "+ Add task".
//   3. Recently done.
import { S, personName, todayFor, dayStatus, dailyItemsOf, checksOf, onLeave, isWorkingDay, upsertLocal } from '../state.js';
import { api } from '../api.js';
import { esc, toast, $, $$ } from '../util.js';
import { isPending, isLate, dueText, markDone, openTaskForm, openTaskDetail, toggleDaily, addDailyNote, changed, proofList, bindProof } from '../work.js';

const byDeadline = (a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999') || (a.created_at || '').localeCompare(b.created_at || '');

export function renderMyTasks(el) {
  const me = S.people.find(p => p.id === S.me?.id) || S.me;
  const day = todayFor(me);
  const st = dayStatus(me, day);
  const items = dailyItemsOf(me);
  const checks = checksOf(me, day);
  const mine = S.tasks.filter(t => t.owner_id === me?.id);
  const pending = mine.filter(isPending).sort((a, b) => (isLate(b) - isLate(a)) || byDeadline(a, b));
  const doneRecent = mine.filter(t => t.status === 'Done').sort((a, b) => (b.completed_at || '').localeCompare(a.completed_at || '')).slice(0, 15);
  const first = (me?.name || '').split(' ')[0];
  const dateLabel = new Date(day + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

  const dailyBody = () => {
    if (!items.length) return '<p class="empty">No daily tasks set for you yet.</p>';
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

  const row = t => `<li class="trow ${isLate(t) ? 'late' : ''}" data-open="${t.id}">
      <div class="grow"><div class="tt">${esc(t.title)}</div>
        <div class="tm"><span class="${isLate(t) ? 'red' : 'muted'}">${esc(dueText(t))}</span>${t.created_by !== t.owner_id ? ` · <span class="muted">from ${esc(personName(t.created_by))}</span>` : ''}</div></div>
      ${t.status === 'Done' ? '<span class="pill pill-done">Done</span>' : `<button class="btn primary small" data-done="${t.id}">✓ Done</button>`}
    </li>`;

  el.innerHTML = `
    <header class="page-head"><div><h1>Hi ${esc(first)} 👋</h1><p class="sub">${esc(dateLabel)}</p></div>
      ${items.length && isWorkingDay(me, day) ? `<button class="btn ghost small" data-leave>${onLeave(me, day) ? 'Back at work' : '🌴 On leave today'}</button>` : ''}</header>

    <section class="panel">
      <div class="panel-head"><h2>Today's daily tasks</h2>${st.state === 'work' ? `<span class="progress-pill ${st.done === st.total ? 'all' : ''}">${st.done} / ${st.total}</span>` : ''}</div>
      ${dailyBody()}
    </section>

    <section class="panel">
      <div class="panel-head"><h2>My tasks <span class="count">${pending.length}</span></h2><button class="btn primary small" data-add>＋ Add task</button></div>
      ${pending.length ? `<ul class="tlist">${pending.map(row).join('')}</ul>` : '<p class="empty">Nothing pending. 🎉</p>'}
    </section>

    ${doneRecent.length ? `<details class="panel"><summary class="panel-head"><h2>Done recently <span class="count">${doneRecent.length}</span></h2><span class="small muted">show</span></summary>
      <ul class="tlist">${doneRecent.map(row).join('')}</ul></details>` : ''}`;

  bindProof(el);
  $$('[data-tick]', el).forEach(b => b.onclick = () => toggleDaily(items.find(i => i.id === b.dataset.tick), me));
  $$('[data-note]', el).forEach(b => b.onclick = () => addDailyNote(items.find(i => i.id === b.dataset.note), me));
  $$('[data-done]', el).forEach(b => b.onclick = e => { e.stopPropagation(); markDone(S.tasks.find(t => t.id === b.dataset.done)); });
  $$('[data-open]', el).forEach(r => r.onclick = () => openTaskDetail(r.dataset.open));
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
