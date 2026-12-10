// Entry point: sign-in, navigation and routing.
import { api } from './api.js';
import { S, loadAll, unreadCount } from './state.js';
import { esc, toast, $, $$, closeAllSheets } from './util.js';
import { openTaskForm, openTaskDetail } from './work.js';
import { renderMyTasks } from './views/mytasks.js';
import { renderOverview, renderTasksAdmin, renderHistory } from './views/admin.js';
import { renderTeam } from './views/team.js';
import { renderNotifications } from './views/notifications.js';
import { renderMore, renderAccount } from './views/more.js';
import { renderImport } from './importExport.js';

const app = $('#app');
const APP_NAME = (window.CC_CONFIG || {}).appName || 'Team Academy Tasks';

// Admin / viewer pages. Team members get one simple page (My day) plus their account.
const ROUTES = {
  '': renderOverview, tasks: renderTasksAdmin, history: renderHistory, team: renderTeam, mine: renderMyTasks,
  notifications: renderNotifications, more: renderMore, account: renderAccount, import: renderImport,
};
const NAV = [['', '◉', 'Overview'], ['tasks', '☰', 'Tasks'], ['team', '👥', 'Team'], ['notifications', '🔔', 'Notifications'], ['account', '👤', 'Account']];
const isMember = () => S.me?.role === 'member';
const MEMBER_ROUTES = { account: renderAccount, notifications: renderNotifications };

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  return { path: path || '', params: new URLSearchParams(qs || '') };
}

function shell() {
  if (isMember()) {
    app.innerHTML = `
    <div class="simple">
      <header class="topbar"><a class="brand-s" href="#/"><img src="icon.svg" alt=""><span>${esc(APP_NAME)}</span></a>
        <div class="row gap"><a class="bell" href="#/notifications" title="Notifications" aria-label="Notifications">🔔<b class="badge" data-note-badge hidden></b></a>
          <a href="#/account" title="My account" aria-label="My account">👤</a><button data-signout>Sign out</button></div></header>
      <main id="view" class="simple-main" tabindex="-1"></main>
    </div>`;
    $('[data-signout]').onclick = async () => { await api.signOut(); location.hash = ''; location.reload(); };
    return;
  }
  app.innerHTML = `
    <div class="layout">
      <nav class="nav" aria-label="Main">
        <div class="brand"><img src="icon.svg" alt=""><span>${esc(APP_NAME)}</span></div>
        ${NAV.map(([r, i, l]) => `<a href="#/${r}" data-nav="${r}"><span class="ni">${i}</span><span class="nl">${l}</span>${r === 'notifications' ? '<b class="badge" data-note-badge hidden></b>' : ''}</a>`).join('')}
        <div class="nav-foot"><span class="small">${esc(S.me?.name || '')}</span><span class="tiny">Admin</span></div>
      </nav>
      <main id="view" tabindex="-1"></main>
    </div>`;
}

function render() {
  const { path, params } = parseHash();
  // Team members open straight on their own list; the admin opens on the overview.
  const fn = isMember() ? (MEMBER_ROUTES[path] || renderMyTasks) : (ROUTES[path] || renderOverview);
  const view = $('#view');
  if (!view) return;
  const scroll = window.scrollY;
  fn(view, render, params);
  document.querySelectorAll('[data-nav]').forEach(a => {
    const r = a.dataset.nav;
    a.classList.toggle('on', r === path || (r === 'tasks' && path === 'import') || (r === 'team' && path === 'history') || (r === 'account' && path === 'mine'));
  });
  const nNew = unreadCount();
  $$('[data-note-badge]').forEach(b => { b.hidden = !nNew; b.textContent = nNew > 99 ? '99+' : nNew; });
  if (render.lastPath === path) window.scrollTo(0, scroll); else window.scrollTo(0, 0);
  render.lastPath = path;
}

// One click handler for the whole app (rows, cards, buttons rendered anywhere)
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('select, input, textarea, a[href], label')) return;
  const map = [
    ['[data-task]', el => openTaskDetail(el.dataset.task)],
    ['[data-new-task]', () => openTaskForm()],
  ];
  if (t.closest('.sheet-wrap')) return; // sheets handle their own clicks
  for (const [sel, fn] of map) { const el = t.closest(sel); if (el) { fn(el); return; } }
});

window.addEventListener('hashchange', () => { closeAllSheets(); render(); });
window.addEventListener('cc:changed', render);

// Refresh data when the app comes back to the foreground (phones keep tabs alive for days)
// …and every minute while the app is open, so the admin sees finished work and updates without reloading.
let lastLoad = Date.now();
async function refresh(force) {
  if (!S.me || document.visibilityState !== 'visible' || refresh.busy) return;
  if (!force && Date.now() - lastLoad < 55000) return;
  refresh.busy = true;
  try { await loadAll(); lastLoad = Date.now(); if (!document.querySelector('.sheet-wrap')) render(); } catch { /* offline */ } finally { refresh.busy = false; }
}
document.addEventListener('visibilitychange', () => refresh());
setInterval(() => refresh(), 60000);
window.addEventListener('cc:refresh', () => refresh(true));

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
    if (!S.me) return loginScreen(api.adminLinkInvalid ? 'This admin link is not active yet. In Supabase, run supabase/09_admin_link.sql (after 06, 07 and 08) and open the new link it shows.' : undefined);
    if (!S.me.role) return waitingScreen();
    if (S.me.active === false) return loginScreen('This account has been deactivated. Please contact Dinesh.');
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

