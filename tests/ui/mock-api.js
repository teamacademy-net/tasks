// TEST-ONLY in-memory stand-in for the database, so the UI can be exercised without Supabase.
// The rows below are dummy fixtures for automated screenshots; they are never loaded into the real app.
(function () {
  const d = n => { const x = new Date(); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const people = ['Dinesh', 'Devi', 'Seema', 'Mullai'].map((name, i) => ({ id: 'p' + i, name, email: name.toLowerCase() + '@test.local', role: i ? 'member' : 'admin', is_external: name === 'Mullai', active: true, user_id: i === 0 ? 'u0' : null }));
  const domains = [{ id: 'TA', name: 'Team Academy', color: '#7C3AED', sort: 1 }, { id: 'TS', name: 'Team Solutions', color: '#2563EB', sort: 2 }, { id: 'RRF', name: 'RRF (Farm)', color: '#16A34A', sort: 3 }];
  const cats = [['TA', 'Courses'], ['TS', 'Power BI'], ['TS', 'Agentic AI'], ['RRF', 'Water system'], ['RRF', 'Planting']].map(([domain_id, name], i) => ({ id: i + 1, domain_id, name, sort: i }));
  const stages = [['Idea', 10], ['Curriculum outline', 20], ['Content development', 45], ['Review & QA', 60], ['LMS setup', 75], ['Shopify & marketing', 90], ['Launched', 100]].map(([name, pct], i) => ({ name, pct, sort: i + 1 }));
  const ini = [{ id: 'i1', title: 'Fixture initiative A', domain_id: 'TS', owner_id: 'p0', start_date: d(-20), target_date: d(40), status: 'In progress', created_at: d(-20) },
               { id: 'i2', title: 'Fixture initiative B', domain_id: 'RRF', owner_id: 'p2', start_date: d(-60), target_date: d(-3), status: 'In progress', created_at: d(-60) }];
  const T = (title, domain_id, category_id, owner_id, deadline, priority, status, extra = {}) => ({ id: uid(), title, domain_id, category_id, owner_id, deadline, priority, status, pct_complete: status === 'Done' ? 100 : 0, links: [], recurrence: 'none', created_by: 'p0', updated_at: new Date().toISOString(), start_date: d(-5), ...extra });
  const tasks = [T('Fixture task 1', 'TS', 2, 'p1', d(-4), 'P1', 'In progress', { initiative_id: 'i1' }), T('Fixture task 2', 'RRF', 4, 'p2', d(-1), 'P2', 'Not started', { initiative_id: 'i2' }),
    T('Fixture task 3', 'TA', 1, 'p0', d(0), 'P1', 'In progress'), T('Fixture task 4', 'TS', 3, 'p0', d(3), 'P2', 'Blocked'), T('Fixture task 5', 'RRF', 5, 'p3', d(10), 'P3', 'Not started', { recurrence: 'weekly' }),
    T('Fixture task 6', 'TS', 2, 'p1', d(-10), 'P2', 'Done', { initiative_id: 'i1', completed_at: new Date().toISOString() })];
  const products = [
    { id: 'pr1', tracker: 'course', product_code: 'C-001', name: 'Fixture course', owner_id: 'p1', stage: 'Content development', status: 'In progress', pct_complete: 45, target_launch_date: d(-2), next_action: 'Fixture action', next_action_due: d(5), stage_entered_at: new Date(Date.now() - 20 * 864e5).toISOString(), extra: { course_code: 'X-100', official: true }, stage_due: {} },
    { id: 'pr2', tracker: 'course', product_code: 'C-002', name: 'Fixture course 2', owner_id: 'p0', stage: 'Launched', status: 'Done', pct_complete: 100, actual_launch_date: d(-30), stage_entered_at: new Date().toISOString(), extra: {}, stage_due: {} },
    { id: 'pr3', tracker: 'exam_simulator', product_code: 'E-001', name: 'Fixture simulator', owner_id: 'p2', stage: 'Review & QA', status: 'In progress', pct_complete: 60, target_launch_date: d(20), stage_entered_at: new Date().toISOString(), extra: { qbank_target: 300, qbank_done: 120 }, stage_due: { 'LMS setup': d(9) } }];
  const db = { tasks, products, initiatives: ini, task_templates: [{ id: 't1', name: 'Fixture template', title: 'Fixture', domain_id: 'TS', priority: 'P2', duration_days: 5, recurrence: 'none' }], people };
  const comments = []; const acts = [];
  const tbl = { task: 'tasks', product: 'products', initiative: 'initiatives', template: 'task_templates', person: 'people' };
  window.CC_CONFIG = { supabaseUrl: 'mock', supabaseAnonKey: 'mock', appName: 'Command Centre' };
  window.CC_MOCK_API = {
    configured: () => true,
    session: async () => (localStorage.getItem('mock_signed_in') ? { user: { id: 'u0' } } : null),
    onAuth() {}, signInPassword: async () => localStorage.setItem('mock_signed_in', '1'), signInLink: async () => {}, resetPassword: async () => {}, updatePassword: async () => {},
    signOut: async () => localStorage.removeItem('mock_signed_in'),
    me: async () => ({ ...people[0], authEmail: people[0].email }),
    loadAll: async () => ({ domains, categories: cats, stages, people: db.people, initiatives: db.initiatives, tasks: db.tasks, products: db.products, templates: db.task_templates }),
    async save(kind, row) {
      const list = db[tbl[kind]];
      let r = row.id ? list.find(x => x.id === row.id) : null;
      if (r) Object.assign(r, row, { updated_at: new Date().toISOString() }); else { r = { links: [], extra: {}, stage_due: {}, ...row, id: uid(), created_by: 'p0', created_at: new Date().toISOString() }; list.push(r); }
      if (kind === 'product') { r.pct_complete = stages.find(s => s.name === r.stage).pct; }
      if (kind === 'task' && r.status === 'Done') r.pct_complete = 100;
      acts.unshift({ entity_type: kind, entity_id: r.id, entity_title: r.title || r.name, action: row.id ? 'updated' : 'created', actor_id: 'p0', created_at: new Date().toISOString(), changes: row.id ? { status: [null, r.status] } : null });
      return { ...r };
    },
    async insertMany(kind, rows) { const out = []; for (const r of rows) out.push(await this.save(kind, r)); return out; },
    async remove(kind, id) { const k = tbl[kind]; db[k] = db[k].filter(x => x.id !== id); },
    async refetch(kind) { return db[tbl[kind]]; },
    comments: async (t, id) => comments.filter(c => c.entity_id === id),
    addComment: async (t, id, body) => { const c = { entity_type: t, entity_id: id, body, author_id: 'p0', created_at: new Date().toISOString() }; comments.push(c); return c; },
    activity: async (t, id) => acts.filter(a => a.entity_id === id),
    recentActivity: async () => acts,
    stageHistory: async id => [{ stage: 'Idea', entered_at: new Date().toISOString() }],
  };
})();
