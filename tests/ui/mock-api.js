// TEST-ONLY in-memory stand-in for the database, so the UI can be exercised without Supabase.
// The rows below are dummy fixtures for automated screenshots; they are never loaded into the real app.
(function () {
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const people = ['Dinesh', 'Devi', 'Seema', 'Mullai'].map((name, i) => ({ id: 'p' + i, name, email: name.toLowerCase() + '@test.local', role: i ? 'member' : 'admin', is_external: name === 'Mullai', active: true, user_id: i === 0 ? 'u0' : null }));
  const domains = [{ id: 'TA', name: 'Team Academy', color: '#7C3AED', sort: 1 }, { id: 'TS', name: 'Team Solutions', color: '#2563EB', sort: 2 }, { id: 'RRF', name: 'RRF (Farm)', color: '#16A34A', sort: 3 }];
  const cats = [['TA', 'Courses'], ['TS', 'Power BI'], ['TS', 'Agentic AI'], ['RRF', 'Water system'], ['RRF', 'Planting']].map(([domain_id, name], i) => ({ id: i + 1, domain_id, name, sort: i }));
  const tplNames = ['Product and program details verified', 'Curriculum / syllabus reviewed', 'Instructor assigned', 'Learning materials prepared', 'Videos and resources ready', 'LMS setup completed', 'Assessments / mock tests prepared', 'Pricing and enrolment details verified', 'Quality assurance completed', 'Product approved for launch', 'Published / launched'];
  const stageTemplates = tplNames.map((name, i) => ({ id: i + 1, name, sort: i + 1, tracker: null, active: true }));
  const productStages = [];
  const recompute = p => {
    const st = productStages.filter(s => s.product_id === p.id).sort((a, b) => a.sort - b.sort);
    const app = st.filter(s => s.status !== 'Not applicable'); const done = app.filter(s => s.status === 'Done').length;
    p.pct_complete = app.length ? Math.round(100 * done / app.length) : 0;
    const cur = app.find(s => s.status !== 'Done');
    p.current_stage = cur ? cur.name : app.length ? 'All stages done' : null; p.current_stage_due = cur?.due_date || null;
    p.current_stage_since = p.current_stage_since || new Date(Date.now() - 20 * 864e5).toISOString();
  };
  const addStages = (p, doneN = 0, extra = {}) => { tplNames.forEach((name, i) => productStages.push({ id: uid(), product_id: p.id, name, sort: i + 1, status: i < doneN ? 'Done' : i === doneN ? 'In progress' : 'Not started', evidence: [], ...(extra[i + 1] || {}) })); recompute(p); };
  const ago = h => new Date(Date.now() - h * 36e5).toISOString();
  const updates = [
    { id: 'u1', person_id: 'p2', task_id: null, item_id: null, title: 'Copilot counselling calls', body: '42 calls taken, 23 connected. Details shared with interested aspirants.', proof: [], finished: false, created_at: ago(1) },
    { id: 'u2', person_id: 'p1', task_id: null, item_id: null, title: 'Website dev phase 1', body: 'Search feature added', proof: [{ label: 'staging link', url: 'https://example.test/staging' }], finished: false, created_at: ago(3) },
    { id: 'u3', person_id: 'p2', task_id: null, item_id: null, title: 'Upload PMP mock test', body: 'Uploaded to LMS', proof: [], finished: true, created_at: ago(27) },
  ];
  const notes = [
    { id: 'n1', person_id: 'p1', task_id: null, kind: 'assigned', body: 'New task from Dinesh: Fixture task one', created_at: ago(2), read_at: null },
    { id: 'n2', person_id: 'p1', task_id: null, kind: 'open3', body: 'Reminder: "Fixture task two" has been open for 3 days.', created_at: ago(30), read_at: null },
    { id: 'n3', person_id: 'p0', task_id: null, kind: 'week1', body: 'Devi\'s task is still open after 7 days: "Fixture task two"', created_at: ago(5), read_at: null },
    { id: 'n4', person_id: 'p0', task_id: null, kind: 'done', body: 'Seema finished: Fixture task three', created_at: ago(26), read_at: new Date().toISOString() },
  ];
  const ini = [{ id: 'i1', title: 'Fixture initiative A', domain_id: 'TS', owner_id: 'p0', start_date: d(-20), target_date: d(40), status: 'In progress', created_at: d(-20) },
               { id: 'i2', title: 'Fixture initiative B', domain_id: 'RRF', owner_id: 'p2', start_date: d(-60), target_date: d(-3), status: 'In progress', created_at: d(-60) }];
  const T = (title, domain_id, category_id, owner_id, deadline, priority, status, extra = {}) => ({ id: uid(), title, domain_id, category_id, owner_id, deadline, priority, status, pct_complete: status === 'Done' ? 100 : 0, links: [], recurrence: 'none', created_by: 'p0', updated_at: new Date().toISOString(), start_date: d(-5), ...extra });
  const tasks = [T('Fixture task 1', 'TS', 2, 'p1', d(-4), 'P1', 'In progress', { initiative_id: 'i1' }), T('Fixture task 2', 'RRF', 4, 'p2', d(-1), 'P2', 'Not started', { initiative_id: 'i2' }),
    T('Fixture task 3', 'TA', 1, 'p0', d(0), 'P1', 'In progress'), T('Fixture task 4', 'TS', 3, 'p0', d(3), 'P2', 'Blocked'), T('Fixture task 5', 'RRF', 5, 'p3', d(10), 'P3', 'Not started', { recurrence: 'weekly' }),
    T('Fixture task 6', 'TS', 2, 'p1', d(-10), 'P2', 'Done', { initiative_id: 'i1', completed_at: new Date().toISOString() })];
  const products = [
    { id: 'pr1', tracker: 'course', product_code: 'C-001', name: 'Fixture course', owner_id: 'p1', status: 'In progress', target_launch_date: d(-2), extra: {}, archived: false },
    { id: 'pr2', tracker: 'course', product_code: 'C-002', name: 'Fixture course 2', owner_id: 'p0', status: 'Done', actual_launch_date: d(-30), extra: {}, archived: false },
    { id: 'pr3', tracker: 'exam_simulator', product_code: 'E-001', name: 'Fixture simulator', owner_id: 'p2', status: 'In progress', target_launch_date: d(20), extra: {}, archived: false }];
  addStages(products[0], 3, { 4: { due_date: d(-3), assignee_id: 'p0' }, 7: { status: 'Not applicable' } });
  addStages(products[1], 11);
  addStages(products[2], 5, { 6: { due_date: d(9), assignee_id: 'p2' } });
  const candidates = [
    { id: 'c1', suggested_tracker: 'course', tracker: null, name: 'Fixture researched course', description: 'Fixture description', category: 'Courses', product_url: 'https://www.example.test/c1', published_price: '$1', duration: null, modules: 'Module A\nModule B', source_site: 'example.test', source_url: 'https://www.example.test/', researched_on: d(0), flags: ['Also listed under: Fixture category'], review_status: 'pending' },
    { id: 'c2', suggested_tracker: 'certification', tracker: null, name: 'Fixture researched cert', description: 'x', category: 'Certifications', product_url: 'https://www.example.test/c2', published_price: null, source_site: 'example.test', researched_on: d(0), flags: [], review_status: 'pending' }];
  const dailyItems = [['p1', 'Video processing'], ['p1', 'Calendar admin'], ['p1', 'WhatsApp sales follow-up'], ['p2', 'Copilot counselling calls'], ['p0', 'Review team updates']].map(([person_id, title], i) => ({ id: 'di' + i, person_id, title, sort: i, active: true }));
  const todayIST = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const dailyChecks = [{ id: 'dc1', item_id: 'di0', person_id: 'p1', day: todayIST, note: '3 videos', proof: [], done_at: new Date().toISOString() },
    { id: 'dc2', item_id: 'di3', person_id: 'p2', day: d(-1), proof: [] }];
  const leaveDays = [];
  people.push({ id: 'p4', name: 'Kavi', email: 'kavi@test.local', role: 'member', active: true, contract: true, user_id: null, last_seen_at: new Date().toISOString() });
  dailyItems.push({ id: 'di9', person_id: 'p4', title: 'Hidden for contract', sort: 9, active: true });
  people.forEach(p => { p.working_days = [1, 2, 3, 4, 5, 6, 7]; p.time_zone = 'Asia/Kolkata'; });
  tasks.push(T('Website dev phase 1', 'TS', null, 'p1', null, 'P2', 'Not started', { created_by: 'p1', created_at: d(-9) + 'T09:00:00Z' }),
    T('Send CPHQ batch schedule', 'TA', null, 'p1', d(2), 'P2', 'Not started', { remind_weekly: true, created_at: d(-1) + 'T09:00:00Z' }),
    T('Upload PMP mock test', 'TA', null, 'p2', d(-1), 'P2', 'Done', { completed_at: new Date().toISOString(), done_note: 'Uploaded to LMS', proof: [{ label: 'lms link', url: 'https://example.test/lms' }] }));
  const db = { daily_items: dailyItems, daily_checks: dailyChecks, tasks, products, product_stages: productStages, stage_templates: stageTemplates, catalogue_candidates: candidates, initiatives: ini, task_templates: [{ id: 't1', name: 'Fixture template', title: 'Fixture', domain_id: 'TS', priority: 'P2', duration_days: 5, recurrence: 'none' }], people };
  const comments = []; const acts = [];
  const accessRequests = [{ user_id: 'u9', email: 'devi.new@test.local', full_name: 'Devi', status: 'pending', created_at: new Date().toISOString() }];
  const tbl = { dailyItem: 'daily_items', check: 'daily_checks', task: 'tasks', product: 'products', initiative: 'initiatives', template: 'task_templates', person: 'people', stage: 'product_stages', stageTemplate: 'stage_templates', candidate: 'catalogue_candidates' };
  window.CC_CONFIG = { supabaseUrl: 'mock', supabaseAnonKey: 'mock', appName: 'Team Academy Tasks' };
  window.CC_MOCK_API = {
    configured: () => true,
    session: async () => (localStorage.getItem('mock_signed_in') ? { user: { id: 'u0' } } : null),
    onAuth() {}, signInPassword: async () => localStorage.setItem('mock_signed_in', '1'), signInLink: async () => {}, resetPassword: async () => {}, updatePassword: async () => {},
    signOut: async () => localStorage.removeItem('mock_signed_in'),
    // localStorage.mock_user: unset = admin (p0), 'p1' = a member, 'new' = a login nobody has approved yet
    me: async () => { const u = localStorage.getItem('mock_user'); if (u === 'new') return { authEmail: 'new@test.local', role: null, signupName: 'Newbie' };
      const p = people.find(x => x.id === (u || 'p0')); return { ...p, authEmail: p.email }; },
    signUp: async () => { localStorage.setItem('mock_signed_in', '1'); localStorage.setItem('mock_user', 'new'); return { session: {} }; },
    requestAccess: async () => 'pending',
    joinTeam: async () => { localStorage.setItem('mock_signed_in', '1'); return 'p'; },
    accessRequests: async () => accessRequests,
    async approveAccess(uid, personId, role) { const r = accessRequests.find(x => x.user_id === uid); accessRequests.splice(accessRequests.indexOf(r), 1);
      if (personId) Object.assign(people.find(x => x.id === personId), { user_id: uid, email: r.email, role }); else people.push({ id: uid, name: r.full_name, email: r.email, role, active: true, user_id: uid }); return personId || uid; },
    async rejectAccess(uid) { accessRequests.find(x => x.user_id === uid).status = 'rejected'; },
    loadAll: async () => ({ domains, categories: cats, stageTemplates: db.stage_templates, people: db.people, initiatives: db.initiatives, tasks: db.tasks, products: db.products.map(p => ({ ...p })), templates: db.task_templates, productStages: db.product_stages.map(s => ({ ...s })), candidates: db.catalogue_candidates.map(c => ({ ...c })), dailyItems: db.daily_items.map(x => ({ ...x })), dailyChecks: db.daily_checks.map(x => ({ ...x })), leaveDays: [...leaveDays] }),
    // notifications (fixtures for screenshots)
    updates: async () => updates.map(u => ({ ...u })),
    addUpdate: async row => { const u = { id: uid(), person_id: localStorage.getItem('mock_user') || 'p0', created_at: new Date().toISOString(), ...row }; updates.unshift(u); return { ...u }; },
    refreshNotifications: async () => 0,
    notifications: async () => notes.filter(n => n.person_id === (localStorage.getItem('mock_user') || 'p0')).map(n => ({ ...n })),
    markNotificationsRead: async ids => { notes.forEach(n => { if (!ids || ids.includes(n.id)) n.read_at = new Date().toISOString(); }); return []; },
    deletePerson: async id => { const i = people.findIndex(p => p.id === id); people.splice(i, 1); db.tasks.splice(0, db.tasks.length, ...db.tasks.filter(t => t.owner_id !== id)); },
    addLeave: async (person_id, day) => { const r = { person_id, day }; leaveDays.push(r); return r; },
    removeLeave: async (person_id, day) => { const i = leaveDays.findIndex(l => l.person_id === person_id && l.day === day); if (i >= 0) leaveDays.splice(i, 1); },
    uploadProof: async (pid, file) => ({ label: file.name, path: pid + '/' + file.name }),
    proofUrl: async () => 'about:blank',
    async save(kind, row) {
      const list = db[tbl[kind]];
      let r = row.id ? list.find(x => x.id === row.id) : null;
      if (r) Object.assign(r, row, { updated_at: new Date().toISOString() }); else { r = { links: [], extra: {}, stage_due: {}, ...row, id: uid(), created_by: row.created_by || localStorage.getItem('mock_user') || 'p0', created_at: new Date().toISOString() }; list.push(r); }
      if (kind === 'stage' && !row.id) Object.assign(r, { status: 'Not started', evidence: [], ...row, id: r.id });
      if (kind === 'product' && !row.id) addStages(r);
      if (kind === 'stage') recompute(db.products.find(p => p.id === r.product_id));
      if (kind === 'task' && r.status === 'Done') { r.pct_complete = 100; r.completed_at = r.completed_at || new Date().toISOString(); }
      if (kind === 'task' && r.status !== 'Done') r.completed_at = null;
      acts.unshift({ entity_type: kind, entity_id: r.id, entity_title: r.title || r.name, action: row.id ? 'updated' : 'created', actor_id: 'p0', created_at: new Date().toISOString(), changes: row.id ? { status: [null, r.status] } : null });
      return { ...r };
    },
    async insertMany(kind, rows) { const out = []; for (const r of rows) out.push(await this.save(kind, r)); return out; },
    async remove(kind, id) { const k = tbl[kind]; const i = db[k].findIndex(x => x.id === id); const [r] = db[k].splice(i, 1); if (kind === 'stage') recompute(db.products.find(p => p.id === r.product_id)); },
    async refetch(kind) { return db[tbl[kind]]; },
    comments: async (t, id) => comments.filter(c => c.entity_id === id),
    addComment: async (t, id, body) => { const c = { entity_type: t, entity_id: id, body, author_id: 'p0', created_at: new Date().toISOString() }; comments.push(c); return c; },
    activity: async (t, id) => acts.filter(a => a.entity_id === id),
    recentActivity: async () => acts,
    productStages: async id => db.product_stages.filter(s => s.product_id === id).map(s => ({ ...s })),
    refetchProduct: async id => ({ ...db.products.find(p => p.id === id) }),
    async approveCandidate(id, tracker) { const c = db.catalogue_candidates.find(x => x.id === id); const p = await this.save('product', { tracker, name: c.name, description: c.description, product_url: c.product_url, archived: false, extra: {} }); Object.assign(c, { review_status: 'approved', product_id: p.id, tracker }); return p.id; },
  };
})();
