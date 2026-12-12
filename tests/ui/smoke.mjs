// UI smoke test: serves app/ with the mock API, visits every screen on a phone viewport,
// fails on any console error, and saves screenshots to tests/ui/shots/.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(process.argv[2] || 'app');
const mock = fs.readFileSync(path.resolve('tests/ui/mock-api.js'), 'utf8');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]);
  if (u === '/config.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); return res.end(mock); }
  let f = path.join(root, u === '/' ? 'index.html' : u);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const shots = path.resolve('tests/ui/shots'); fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const watch = (page, tag) => {
  page.on('console', m => { if (m.type() === 'error' && !/sheetjs|ERR_|Failed to load resource/i.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
  page.on('pageerror', e => { console.log('PAGEERR', tag, e.message); errors.push(`${tag}: ${e.message}`); });
};
const shot = (page, name, full) => page.screenshot({ path: `${shots}/${name}.png`, fullPage: !!full });
async function login(page, user) {
  await page.goto(base + '/'); await page.evaluate(u => { localStorage.clear(); if (u) localStorage.setItem('mock_user', u); }, user);
  await page.reload(); await page.fill('input[name=name]', 'X'); await page.fill('input[name=email]', 'x@test.local'); await page.click('button.primary');
}

// ---------------------------------------------------------------- admin
async function runAdmin(viewport, tag) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 }); watch(page, tag);
  await login(page, null); await page.waitForSelector('.people-grid');
  for (const r of ['', 'person?id=p1', 'person?id=p2', 'tasks', 'history', 'team', 'notifications', 'mine', 'import', 'account']) {
    await page.goto(`${base}/#/${r}`); await page.waitForTimeout(250); await shot(page, `${tag}-${r.replace(/[^a-z0-9]+/gi, '_') || 'today'}`, tag === 'phone');
  }
  // person page: unfinished daily item from yesterday is still in progress; done work shows note + proof
  await page.goto(`${base}/#/person?id=p2`); await page.waitForTimeout(200);
  { const v = await page.textContent('#view'); if (!/In progress since/.test(v)) errors.push(tag + ': carried-over item missing');
    if (!v.includes('Uploaded to LMS') || !(await page.$('#view .proof a'))) errors.push(tag + ': done note/proof not shown on person page'); }
  await page.goto(`${base}/#/`); await page.click('[data-person-view="p1"]'); await page.waitForTimeout(200);
  if (!(await page.url()).includes('person?id=p1')) errors.push(tag + ': card does not open person page');
  // contract staff: no daily ops shown
  await page.goto(`${base}/#/`); await page.waitForTimeout(200);
  { const card = await page.textContent('[data-person-view="p4"]'); if (!card.includes('Contract') || card.includes('Hidden for contract')) errors.push(tag + ': contract card wrong'); }
  await page.goto(`${base}/#/person?id=p4`); await page.waitForTimeout(200); await shot(page, `${tag}-contract-person`);
  if ((await page.textContent('#view')).includes('Daily ops')) errors.push(tag + ': contract person shows daily ops');
  // assign a task to Devi
  await page.goto(`${base}/#/`); await page.click('[data-assign]'); await page.waitForSelector('.sheet form');
  await page.fill('.sheet input[name=title]', 'Fixture assigned task'); await page.selectOption('.sheet select[name=owner_id]', 'p1');
  await shot(page, `${tag}-assign`); await page.click('.sheet button.primary'); await page.waitForTimeout(200);
  await page.goto(`${base}/#/tasks?who=p1`); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('Fixture assigned task')) errors.push(tag + ': assigned task missing');
  await shot(page, `${tag}-tasks-person`, tag === 'phone');
  // open a done task with proof
  await page.goto(`${base}/#/tasks`); await page.click('li.wk.done[data-open]'); await page.waitForSelector('.detail'); await shot(page, `${tag}-task-detail`);
  if (await page.$('.detail [data-done]')) errors.push(tag + ": admin can complete someone else's task");
  await page.click('.sheet [data-close]');
  // team setup: add a daily item for Seema, change working days
  await page.goto(`${base}/#/team`); await page.click('tr[data-setup="p2"]'); await page.waitForSelector('[data-add-item]');
  await page.fill('[data-add-item] input', 'Fixture daily item'); await page.click('[data-add-item] button'); await page.waitForTimeout(200);
  if (!(await page.$$eval('[data-items] input', xs => xs.map(x => x.value))).includes('Fixture daily item')) errors.push(tag + ': daily item not added');
  await shot(page, `${tag}-person-setup`);
  await page.click('.sheet [data-close]');
  // updates tab on the overview
  await page.goto(`${base}/#/?view=updates`); await page.waitForSelector('.upd-feed'); await shot(page, `${tag}-updates`, tag === 'phone');
  if (!(await page.textContent('.upd-feed')).includes('42 calls taken')) errors.push(tag + ': updates feed missing');
  // notifications: badge, mark all read
  if (!(await page.$('[data-note-badge]:not([hidden])'))) errors.push(tag + ': no unread badge');
  await page.goto(`${base}/#/notifications`); await page.waitForSelector('.notes-list'); await page.click('[data-read-all]'); await page.waitForTimeout(200);
  if (await page.$('.notes-list li.unread')) errors.push(tag + ': mark all read failed');
  // delete a person
  await page.goto(`${base}/#/team`); await page.click('tr[data-setup="p3"]'); await page.click('[data-delete-person]');
  await page.waitForSelector('[data-yes]'); await shot(page, `${tag}-delete-confirm`); await page.click('[data-yes]'); await page.waitForTimeout(300);
  if (await page.$('tr[data-setup="p3"]')) errors.push(tag + ': person not deleted');
  // import
  await page.goto(`${base}/#/import`);
  const csv = 'Task,Owner,Notes\nImported fixture,Devi,From Excel\nNo deadline fixture,Seema,\nBad row,Ghost,\n';
  await page.setInputFiles('[data-file]', { name: 't.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.waitForSelector('[data-do-import]'); await shot(page, `${tag}-import-preview`, true);
  await page.click('[data-do-import]'); await page.waitForTimeout(200);
  await page.goto(`${base}/#/tasks?q=fixture`); await page.waitForTimeout(200);
  const t = await page.textContent('#view');
  if (!t.includes('Imported fixture') || !t.includes('No deadline fixture')) errors.push(tag + ': import did not show');
  await page.close();
}

// ---------------------------------------------------------------- team member
async function runMember(viewport, tag) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 }); watch(page, tag + '-member');
  await login(page, 'p1'); await page.waitForSelector('.w-list');
  await shot(page, `${tag}-member-day`, tag === 'phone');
  const txt = await page.textContent('#view');
  if (await page.$('.nav')) errors.push(tag + ': member sees admin navigation');
  if (txt.includes('Copilot counselling') || txt.includes('Fixture task 3')) errors.push(tag + ": member sees other people's work");
  if (await page.$('[data-tick], input[type=checkbox]')) errors.push(tag + ': one-click checkbox still on member page');
  const doneCount = async () => page.$$eval('.w-row.done', x => x.length);
  // a daily item: Start, then Finish with a note + link
  const d0 = await doneCount();
  await page.click('.w-row.todo [data-start^="d:"]'); await page.waitForTimeout(200);
  if (!(await page.$('.w-row.working [data-finish^="d:"]'))) errors.push(tag + ': daily item did not move to started');
  await shot(page, `${tag}-member-working`, tag === 'phone');
  await page.click('.w-row.working [data-finish^="d:"]'); await page.waitForSelector('.sheet textarea[name=note]');
  await page.fill('.sheet textarea[name=note]', 'Fixture note'); await page.fill('.sheet input[name=url]', 'https://example.test/proof');
  await shot(page, `${tag}-member-done-sheet`); await page.click('.sheet button.primary'); await page.waitForTimeout(300);
  if ((await doneCount()) !== d0 + 1) errors.push(tag + ': daily finish not in Done today');
  // a task: Start, post a progress update (stays in progress), then Finish
  const uKey = await page.$eval('.w-row.todo [data-start^="t:"]', b => b.dataset.start);
  await page.click(`[data-start="${uKey}"]`); await page.waitForTimeout(200);
  await page.click(`[data-finish="${uKey}"]`); await page.waitForSelector('.sheet [data-update]');
  await page.fill('.sheet textarea[name=note]', '12 calls taken so far'); await page.click('.sheet [data-update]'); await page.waitForTimeout(300);
  if (!(await page.$(`.w-row.working[data-row="${uKey}"]`))) errors.push(tag + ': update did not keep task in progress');
  if (!(await page.textContent(`[data-row="${uKey}"]`)).includes('12 calls taken')) errors.push(tag + ': update text not shown on the row');
  // a task: Start, then Finish
  const tKey = await page.$eval('.w-row.todo [data-start^="t:"]', b => b.dataset.start);
  await page.click(`[data-start="${tKey}"]`); await page.waitForTimeout(200);
  await page.click(`[data-finish="${tKey}"]`); await page.waitForSelector('.sheet textarea[name=note]');
  await page.click('.sheet button.primary'); await page.waitForTimeout(300);
  if (!(await page.$(`.w-row.done[data-row="${tKey}"]`))) errors.push(tag + ': finished task not visible under Done today');
  await shot(page, `${tag}-member-donetab`, tag === 'phone');
  // add own task
  if (await page.$('[data-add]')) errors.push(tag + ': member can still add tasks');
  // open detail + post update
  await page.click('.w-row .w-title >> text=Website dev phase 1'); await page.waitForSelector('[data-update-form]');
  await page.fill('[data-update-form] input', 'Halfway there'); await page.click('[data-update-form] button'); await page.waitForTimeout(200);
  await shot(page, `${tag}-member-detail`); await page.click('.sheet [data-close]');
  // leave toggle
  await page.click('[data-leave]'); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('on leave today')) errors.push(tag + ': leave not shown');
  await shot(page, `${tag}-member-leave`);
  // notifications page
  await page.goto(`${base}/#/notifications`); await page.waitForSelector('.notes-list'); await shot(page, `${tag}-member-notifications`);
  if ((await page.textContent('#view')).includes('finished:')) errors.push(tag + ": member sees admin notifications");
  await page.goto(`${base}/#/`); await page.waitForTimeout(200);
  // other sections redirect to My day
  await page.goto(`${base}/#/tasks`); await page.waitForTimeout(200);
  if (!(await page.$('.w-list, .empty'))) errors.push(tag + ': member could open admin page');
  // waiting screen + sign-up form
  await page.evaluate(() => localStorage.setItem('mock_user', 'new')); await page.reload(); await page.waitForSelector('[data-again]');
  await shot(page, `${tag}-member-waiting`);
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.waitForSelector('input[name=name]');
  await shot(page, `${tag}-signup`);
  await page.close();
}

{ // team link at /team/ loads the same app (styles, icon, scripts)
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); watch(page, 'team-path');
  await page.goto(base + '/team/'); await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.waitForSelector('input[name=name]');
  if (!(await page.$eval('.login-card img', i => i.naturalWidth > 0))) errors.push('team-path: icon missing');
  await shot(page, 'team-path-login');
  await page.goto(base + '/admin/'); await page.waitForTimeout(300); await page.close();
}
await runMember({ width: 390, height: 844 }, 'phone');
await runMember({ width: 1366, height: 860 }, 'desktop');
await runAdmin({ width: 390, height: 844 }, 'phone');
await runAdmin({ width: 1366, height: 860 }, 'desktop');
await browser.close(); srv.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('UI smoke test passed');
