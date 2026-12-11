// All database access goes through this file (Supabase JS client).
// For automated UI tests, window.CC_MOCK_API can replace it.

const cfg = window.CC_CONFIG || {};
let sb = null;

// Private admin link (#admin=<key>, made by supabase/09_admin_link.sql): opens the admin
// portal with no sign-in. The key is kept on this device and sent with every request.
const KEY_STORE = 'cc_admin_key';
(() => {
  const m = location.hash.match(/admin=([A-Za-z0-9]{10,})/);
  if (m) {
    try { localStorage.setItem(KEY_STORE, m[1]); } catch { /* private mode */ }
    history.replaceState(null, '', location.pathname + location.search + '#/');
  }
})();
// Team link (…/tasks/team/): always the team member view, even on the admin's own device.
// It never uses the admin key and keeps its sign-in separately.
const TEAM = new URLSearchParams(location.search).has('team') || /\/team\/?$/.test(location.pathname);
// Open admin portal (…/tasks/admin/): no sign-in, no code. Works only after supabase/19_open_admin_portal.sql.
const OPEN_ADMIN = /\/admin\/?$/.test(location.pathname);
const adminKey = OPEN_ADMIN ? 'TeamAcademyOpenAdminPortal' : TEAM ? '' : (() => { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } })();

function client() {
  if (!sb) {
    if (!cfg.supabaseUrl || !cfg.supabaseAnonKey) throw new Error('App is not configured yet: Supabase URL / anon key missing (see docs/SETUP_GUIDE.md).');
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, ...(TEAM ? { storageKey: 'cc-team-auth' } : OPEN_ADMIN ? { storageKey: 'cc-open-admin-auth' } : {}) },
      ...(adminKey ? { global: { headers: { 'x-admin-key': adminKey } } } : {}),
    });
  }
  return sb;
}
let S_name = '';
const ok = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

const TABLES = { task: 'tasks', product: 'products', initiative: 'initiatives', template: 'task_templates', person: 'people',
  stage: 'product_stages', stageTemplate: 'stage_templates', candidate: 'catalogue_candidates',
  dailyItem: 'daily_items', check: 'daily_checks' };

const realApi = {
  configured: () => Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey),

  // ---------- auth ----------
  async session() { return ok(await client().auth.getSession()).session || (adminKey ? { adminLink: true } : null); },
  onAuth(cb) { client().auth.onAuthStateChange((evt, session) => cb(evt, session)); },
  async signInPassword(email, password) { return ok(await client().auth.signInWithPassword({ email, password })); },
  async signInLink(email) {
    return ok(await client().auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname } }));
  },
  async resetPassword(email) {
    return ok(await client().auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname + '#/account' }));
  },
  async signUp(email, password, fullName) {
    return ok(await client().auth.signUp({ email, password, options: { data: { full_name: fullName }, emailRedirectTo: location.origin + location.pathname } }));
  },
  async requestAccess(name) { return ok(await client().rpc('request_access', { p_name: name || null })); },
  async approveAccess(userId, personId, role, name) {
    return ok(await client().rpc('approve_access', { p_user: userId, p_person: personId || null, p_role: role, p_name: name || null }));
  },
  // Name + e-mail, no password (17_name_email_login.sql + "Allow anonymous sign-ins" in Supabase).
  async joinTeam(name, email) {
    const c = client();
    const { data: { session } } = await c.auth.getSession();
    if (!session) ok(await c.auth.signInAnonymously({ options: { data: { full_name: name } } }));
    try { return ok(await c.rpc('join_team', { p_name: name, p_email: email })); }
    catch (err) { if (!session) await c.auth.signOut().catch(() => {}); throw err; }
  },
  async rejectAccess(userId) { return ok(await client().rpc('reject_access', { p_user: userId })); },
  async accessRequests() { return ok(await client().from('access_requests').select('*').order('created_at')); },
  async updatePassword(password) { return ok(await client().auth.updateUser({ password })); },
  async signOut() { if (!TEAM && !OPEN_ADMIN) { try { localStorage.removeItem(KEY_STORE); } catch { /* ignore */ } } await client().auth.signOut(); },

  // Links this login to its row in "people" (by email) and returns that row.
  async me() {
    const c = client();
    await c.rpc('claim_person');
    const { data: { user } } = await c.auth.getUser();
    if (!user && adminKey) {
      const id = ok(await c.rpc('current_person_id'));
      const rows = id ? ok(await c.from('people').select('*').eq('id', id).limit(1)) : [];
      if (rows[0]) return { ...rows[0], authEmail: rows[0].email || '', adminLink: true };
      try { localStorage.removeItem(KEY_STORE); } catch { /* ignore */ }   // link no longer valid
      realApi.adminLinkInvalid = true;
      return null;
    }
    if (!user) return null;
    S_name = user.user_metadata?.full_name || '';
    let rows = ok(await c.from('people').select('*').eq('user_id', user.id).limit(1));
    if (!rows[0]) {   // name + e-mail login: linked through person_logins
      const id = await c.rpc('current_person_id').then(r => r.data).catch(() => null);
      if (id) rows = ok(await c.from('people').select('*').eq('id', id).limit(1));
      else if (user.is_anonymous) return { authEmail: '', role: null, needsJoin: true };
    }
    return rows[0] ? { ...rows[0], authEmail: user.email } : { authEmail: user.email, role: null, signupName: S_name };
  },

  // ---------- bulk load ----------
  async loadAll() {
    const c = client();
    const q = (t, order = 'created_at') => c.from(t).select('*').order(order, { ascending: true }).limit(5000);
    const [domains, categories, stageTemplates, people, initiatives, tasks, products, templates, productStages, candidates] = await Promise.all([
      q('domains', 'sort'), q('categories', 'sort'), q('stage_templates', 'sort'), q('people', 'name'),
      q('initiatives'), q('tasks', 'deadline'), q('products'), q('task_templates', 'name'),
      c.from('product_stages').select('*').order('sort').limit(50000), q('catalogue_candidates', 'name'),
    ].map(p => p.then(ok)));
    const since = new Date(Date.now() - 62 * 864e5).toISOString().slice(0, 10);
    const [dailyItems, dailyChecks, leaveDays] = await Promise.all([
      c.from('daily_items').select('*').order('sort').limit(5000),
      c.from('daily_checks').select('*').gte('day', since).limit(50000),
      c.from('leave_days').select('*').gte('day', since).limit(5000),
    ].map(p => p.then(r => (r.error ? [] : r.data))));   // [] until 06_daily_and_onetime.sql has been run
    return { domains, categories, stageTemplates, people, initiatives, tasks, products, templates, productStages, candidates, dailyItems, dailyChecks, leaveDays };
  },
  async addLeave(personId, day) { return ok(await client().from('leave_days').insert({ person_id: personId, day }).select().single()); },
  async removeLeave(personId, day) { ok(await client().from('leave_days').delete().eq('person_id', personId).eq('day', day)); },

  // ---------- notifications (in the app, no e-mails) ----------
  async refreshNotifications() { return ok(await client().rpc('refresh_notifications')); },
  async notifications() {
    const r = await client().from('notifications').select('*').order('created_at', { ascending: false }).limit(200);
    return r.error ? [] : r.data;   // [] until 10_notifications_v3.sql has been run
  },
  async markNotificationsRead(ids) {
    let q = client().from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
    if (ids) q = q.in('id', ids);
    return ok(await q.select());
  },
  async updates() {
    const since = new Date(Date.now() - 60 * 864e5).toISOString();
    const r = await client().from('work_updates').select('*').gte('created_at', since).order('created_at', { ascending: false }).limit(1000);
    return r.error ? [] : r.data;   // [] until 14_work_updates.sql has been run
  },
  async addUpdate(row) { return ok(await client().from('work_updates').insert(row).select().single()); },
  async deletePerson(id) { return ok(await client().rpc('delete_person', { p_id: id })); },

  // ---------- proof files (private storage bucket "proof", folder = person id) ----------
  async uploadProof(personId, file) {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
    const path = `${personId}/${Date.now()}-${safe}`;
    ok(await client().storage.from('proof').upload(path, file, { contentType: file.type || undefined, upsert: false }));
    return { label: file.name, path };
  },
  async proofUrl(path) { return ok(await client().storage.from('proof').createSignedUrl(path, 600)).signedUrl; },

  // ---------- generic save / delete ----------
  async save(kind, row) {
    const t = TABLES[kind];
    const c = client();
    const { id, ...rest } = row;
    if (id) return ok(await c.from(t).update(rest).eq('id', id).select().single());
    return ok(await c.from(t).insert(rest).select().single());
  },
  async insertMany(kind, rows) {
    const out = [];
    for (let i = 0; i < rows.length; i += 200) {
      out.push(...ok(await client().from(TABLES[kind]).insert(rows.slice(i, i + 200)).select()));
    }
    return out;
  },
  async remove(kind, id) { ok(await client().from(TABLES[kind]).delete().eq('id', id)); },
  async refetch(kind) { return ok(await client().from(TABLES[kind]).select('*').limit(5000)); },

  // ---------- comments & activity ----------
  async comments(entityType, entityId) {
    return ok(await client().from('comments').select('*').eq('entity_type', entityType).eq('entity_id', entityId).order('created_at'));
  },
  async addComment(entityType, entityId, body) {
    return ok(await client().from('comments').insert({ entity_type: entityType, entity_id: entityId, body }).select().single());
  },
  async activity(entityType, entityId) {
    return ok(await client().from('activity_log').select('*').eq('entity_type', entityType).eq('entity_id', entityId).order('created_at', { ascending: false }).limit(50));
  },
  async recentActivity(limit = 60) {
    return ok(await client().from('activity_log').select('*').order('created_at', { ascending: false }).limit(limit));
  },
  async productStages(productId) {
    return ok(await client().from('product_stages').select('*').eq('product_id', productId).order('sort'));
  },
  async refetchProduct(id) { return ok(await client().from('products').select('*').eq('id', id).single()); },
  async approveCandidate(id, tracker) { return ok(await client().rpc('approve_candidate', { p_id: id, p_tracker: tracker || null })); },
};

export const api = window.CC_MOCK_API || realApi;
