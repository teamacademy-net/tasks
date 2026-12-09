// Entry point: sign-in, navigation and routing.
import { api } from './api.js';
import { S, loadAll, canWrite, isAdmin, FEATURES } from './state.js';
import { esc, toast, $, $$, closeAllSheets, isOverdue } from './util.js';
import { openTask, toggleDone, startTask, openInitiative, openTemplate, openPerson } from './forms.js';
import { openProduct } from './productForm.js';
import { renderDashboard } from './views/home.js';
import { renderMyTasks } from './views/mytasks.js';
import { renderTasks } from './views/tasks.js';
import { renderInitiatives } from './views/initiatives.js';
import { renderAcademy } from './views/academy.js';
import { renderMore, renderTeam, renderTemplates, renderActivity, renderAccount } from './views/more.js';
import { renderImport } from './importExport.js';

const app = $('#app');
const APP_NAME = (window.CC_CONFIG || {}).appName || 'Command Centre';

const ROUTES = {
  '': renderDashboard, myday: renderMyTasks, mine: renderMyTasks, tasks: renderTasks, initiatives: renderInitiatives, academy: renderAcademy,
  more: renderMore, team: renderTeam, templates: renderTemplates, activity: renderActivity, account: renderAccount, import: renderImport,
};
const NAV = [['', '⌂', 'Overview'], ['tasks', '☰', 'Team tasks'], ['mine', '☀', 'My tasks'], ...(FEATURES.academy ? [['academy', '🎓', 'Academy']] : []), ['more', '⋯', 'More']];
if (!FEATURES.academy) delete ROUTES.academy;
// Team members get one simple screen (their own tasks) plus their account page.
const isMember = () => S.me?.role === 'member';
const MEMBER_ROUTES = { account: renderAccount };

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: path || '', params: new URLSearchParams(qs || '') };
}

function shell() {
  if (isMember()) {
    app.innerHTML = `
    <div class="simple">
      <header class="topbar"><div class="brand-s"><img src="icon.svg" alt=""><span>My tasks</span></div>
        <div><a href="#/account" title="Password and account">⚙ Account</a><button data-signout>Sign out</button></div></header>
      <main id="view" class="simple-main" tabindex="-1"></main>
    </div>`;
    $('[data-signout]').onclick = async () => { await api.signOut(); location.hash = ''; location.reload(); };
    return;
  }
  app.innerHTML = `
    <div class="layout">
      <nav class="nav" aria-label="Main">
        <div class="brand"><img src="icon.svg" alt=""><span>${esc(APP_NAME)}</span></div>
        ${NAV.map(([r, i, l]) => `<a href="#/${r}" data-nav="${r}"><span class="ni">${i}</span><span class="nl">${l}</span>${r === '' ? '<b class="badge" data-od-badge hidden></b>' : ''}</a>`).join('')}
      </nav>
      <main id="view" tabindex="-1"></main>
      ${canWrite() ? '<button class="fab" data-new-task aria-label="New task">＋</button>' : ''}
    </div>`;
}

function render() {
  const { path, params } = parseHash();
  // Team members open straight on their own list; the admin opens on the overview.
  const fn = isMember() ? (MEMBER_ROUTES[path] || renderMyTasks) : (ROUTES[path] || renderDashboard);
  const view = $('#view');
  if (!view) return;
  const scroll = window.scrollY;
  fn(view, render, params);
  document.querySelectorAll('[data-nav]').forEach(a => {
    const r = a.dataset.nav;
    a.classList.toggle('on', r === path || (r === 'more' && ['initiatives', 'team', 'templates', 'activity', 'account', 'import'].includes(path)));
  });
  const od = S.tasks.filter(isOverdue).length;
  const b = $('[data-od-badge]'); if (b) { b.hidden = !od; b.textContent = od; }
  if (render.lastPath === path) window.scrollTo(0, scroll); else window.scrollTo(0, 0);
  render.lastPath = path;
}

// One click handler for the whole app (rows, cards, buttons rendered anywhere)
document.addEventListener('click', e => {
  const t = e.target;
  const done = t.closest('[data-done]');
  if (done) { e.stopPropagation(); return toggleDone(done.dataset.done); }
  const start = t.closest('[data-start]');
  if (start) { e.stopPropagation(); return startTask(start.dataset.start); }
  if (t.closest('select, input, textarea, a[href], label')) return;
  const map = [
    ['[data-task]', el => openTask(el.dataset.task)],
    ['[data-product]', el => openProduct(el.dataset.product)],
    ['[data-initiative]', el => openInitiative(el.dataset.initiative)],
    ['[data-new-task]', () => openTask()],
    ['[data-new-product]', el => openProduct(el.dataset.newProduct)],
    ['[data-new-initiative]', () => openInitiative()],
    ['[data-new-template]', () => openTemplate()],
    ['[data-template-id]', el => openTemplate(el.dataset.templateId)],
    ['[data-new-person]', () => openPerson()],
    ['[data-person]', el => openPerson(el.dataset.person)],
  ];
  if (t.closest('.sheet-wrap')) return; // sheets handle their own clicks
  for (const [sel, fn] of map) { const el = t.closest(sel); if (el) { fn(el); return; } }
});

window.addEventListener('hashchange', () => { closeAllSheets(); render(); });
window.addEventListener('cc:changed', render);

// Refresh data when the app comes back to the foreground (phones keep tabs alive for days)
let lastLoad = Date.now();
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState === 'visible' && S.me && Date.now() - lastLoad > 60000) {
    try { await loadAll(); lastLoad = Date.now(); if (!document.querySelector('.sheet-wrap')) render(); } catch { /* offline */ }
  }
});

// ---------------------------------------------------------------- sign-in
function loginScreen(msg = '', mode = 'signin') {
  const signup = mode === 'signup';
  app.innerHTML = `
    <div class="login">
      <div class="login-card">
        <img src="icon.svg" alt="" class="logo">
        <h1>${esc(APP_NAME)}</h1>
        <p class="muted">${signup ? 'New team member? Create your account here.' : 'Team Academy · Team Solutions · RRF'}</p>
        ${msg ? `<p class="notice">${esc(msg)}</p>` : ''}
        <form class="form" data-login>
          ${signup ? '<label>Your name<input name="name" required autocomplete="name" placeholder="e.g. Afrin"></label>' : ''}
          <label>Email<input type="email" name="email" required autocomplete="username" inputmode="email"></label>
          <label>Password${signup ? ' (choose one, min 8 characters)' : ''}<input type="password" name="password" ${signup ? 'minlength="8" required autocomplete="new-password"' : 'autocomplete="current-password"'}></label>
          <button class="btn primary block">${signup ? 'Create my account' : 'Sign in'}</button>
        </form>
        ${signup ? '<p class="small"><button class="link" data-mode="signin">Already have an account? Sign in</button></p>'
                 : '<div class="row between small"><button class="link" data-forgot>Forgot password?</button><button class="link" data-mode="signup">New here? Create my account</button></div>'}
      </div>
    </div>`;
  const f = $('[data-login]');
  $$('[data-mode]').forEach(btn => btn.onclick = () => loginScreen('', btn.dataset.mode));
  f.addEventListener('submit', async e => {
    e.preventDefault();
    try {
      if (signup) {
        const res = await api.signUp(f.email.value.trim(), f.password.value, f.name.value.trim());
        if (!res?.session) return loginScreen('Account created. Check your e-mail for a confirmation link, then sign in here.');
        return start();
      }
      if (!f.password.value) return toast('Enter your password', 'err');
      await api.signInPassword(f.email.value.trim(), f.password.value); await start();
    } catch (err) { toast(err.message, 'err'); }
  });
  const forgot = $('[data-forgot]');
  if (forgot) forgot.onclick = async () => {
    if (!f.email.reportValidity()) return;
    try { await api.resetPassword(f.email.value.trim()); toast('Password reset email sent'); } catch (err) { toast(err.message, 'err'); }
  };
}

// Signed in, but the admin hasn't approved this login yet.
async function waitingScreen() {
  let status = 'pending';
  try { status = await api.requestAccess(S.me.signupName); } catch { /* not set up yet: still show the message */ }
  if (status === 'approved') return start();
  app.innerHTML = `<div class="login"><div class="login-card">
    <img src="icon.svg" alt="" class="logo">
    <h1>${status === 'rejected' ? 'Access not approved' : 'Almost in! ⏳'}</h1>
    <p>${status === 'rejected' ? 'This account was not approved. Please contact Dinesh if this is a mistake.'
      : `You're signed in as <b>${esc(S.me.authEmail)}</b>. Dinesh needs to approve your account once. After that, you'll see your tasks here.`}</p>
    <div class="row gap"><button class="btn primary" data-again>Check again</button><button class="btn ghost" data-out>Sign out</button></div>
  </div></div>`;
  $('[data-again]').onclick = () => start();
  $('[data-out]').onclick = async () => { await api.signOut(); location.reload(); };
}

function notConfigured() {
  app.innerHTML = `<div class="login"><div class="login-card"><h1>Almost there</h1>
    <p>The app is deployed but not connected to the database yet.</p>
    <p class="small muted">Add the GitHub secrets <code>SUPABASE_URL</code> and <code>SUPABASE_ANON_KEY</code> and re-run the “Deploy site” workflow (see docs/SETUP_GUIDE.md, step 4).</p></div></div>`;
}

async function start() {
  app.innerHTML = '<div class="loading">Loading…</div>';
  try {
    S.me = await api.me();
    if (!S.me) return loginScreen();
    if (!S.me.role) return waitingScreen();
    await loadAll();
    lastLoad = Date.now();
    shell();
    render();
  } catch (err) {
    loginScreen('Could not load: ' + err.message);
  }
}

async function boot() {
  if (!api.configured()) return notConfigured();
  let started = false;
  api.onAuth((evt) => {
    if (evt === 'PASSWORD_RECOVERY') { location.hash = '#/account'; toast('Set your new password below'); }
    if (evt === 'SIGNED_IN' && !started && !S.me) { started = true; start(); }
  });
  const session = await api.session().catch(() => null);
  if (session) { started = true; await start(); } else if (!started) loginScreen();
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();

