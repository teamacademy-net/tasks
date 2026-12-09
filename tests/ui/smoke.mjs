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
  const f = path.join(root, u === '/' ? 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0);
const base = `http://localhost:${srv.address().port}`;
const shots = path.resolve('tests/ui/shots'); fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
async function run(viewport, tag) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('console', m => { if (m.type() === 'error' && !/sheetjs|ERR_|Failed to load resource/i.test(m.text())) errors.push(`${tag}: ${m.text()}`); });
  page.on('pageerror', e => { console.log('PAGEERR', tag, e.message); errors.push(`${tag}: ${e.message}`); });
  await page.goto(base + '/');
  await page.fill('input[name=email]', 'dinesh@test.local'); await page.fill('input[name=password]', 'x');
  await page.click('button.primary'); await page.waitForSelector('.kpis');
  if (await page.$('[data-nav=academy]')) errors.push(tag + ': Academy is still in the menu');
  const routes = ['', 'mine', 'tasks?show=overdue', 'tasks?view=board', 'tasks?view=calendar', 'initiatives', 'initiatives?view=cards', 'more', 'team', 'templates', 'activity', 'import', 'account'];
  for (const r of routes) {
    await page.goto(`${base}/#/${r}`); await page.waitForTimeout(250);
    await page.screenshot({ path: `${shots}/${tag}-${r.replace(/[^a-z0-9]+/gi, '_') || 'home'}.png`, fullPage: tag === 'phone' });
  }
  // interactions: open overdue task (2 taps from home), save it; create task; open product; mark done
  await page.goto(`${base}/#/`); await page.waitForSelector('.kpi.red');
  await page.click('.kpi.red'); await page.waitForSelector('.task-row');
  await page.click('.task-row .title'); await page.waitForSelector('.sheet form'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${tag}-task-sheet.png` });
  await page.fill('.sheet input[name=title]', 'Fixture task 1 edited'); await page.click('.sheet button.primary'); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('Fixture task 1 edited')) errors.push(tag + ': edit did not show');
  await page.click('.fab'); await page.waitForSelector('.sheet form');
  await page.fill('.sheet input[name=title]', 'Brand new fixture'); await page.click('.sheet button.primary'); await page.waitForTimeout(200);
  await page.goto(`${base}/#/tasks?show=all&view=list`); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('Brand new fixture')) errors.push(tag + ': create did not show');
  await page.click('.task-row:has-text("Brand new fixture") .check'); await page.waitForTimeout(200);
  await page.goto(`${base}/#/initiatives`); await page.click('.g-row', { position: { x: 5, y: 5 } }); await page.waitForSelector('.sheet form'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${tag}-initiative-sheet.png` });
  // import a CSV with one good and one bad row
  await page.goto(`${base}/#/import`);
  const csv = 'Domain,Category,Task,Owner,Deadline,Priority\nTeam Solutions,Power BI,Imported fixture,Devi,31/01/2027,High\nNowhere,,Bad row,Ghost,soon,P1\n';
  await page.setInputFiles('[data-file]', { name: 't.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.waitForSelector('[data-do-import]');
  await page.screenshot({ path: `${shots}/${tag}-import-preview.png`, fullPage: true });
  await page.click('[data-do-import]'); await page.waitForTimeout(200);
  await page.goto(`${base}/#/tasks?show=all&view=list&q=Imported`); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('Imported fixture')) errors.push(tag + ': import did not show');
  // admin approves a self sign-up
  await page.goto(`${base}/#/team`); await page.waitForSelector('[data-req]');
  await page.screenshot({ path: `${shots}/${tag}-team-approvals.png`, fullPage: tag === 'phone' });
  await page.click('[data-req] [data-approve]'); await page.waitForTimeout(300);
  if (await page.$('[data-req]')) errors.push(tag + ': approval did not clear the request');
  // admin cannot tick someone else's task
  await page.goto(`${base}/#/tasks?show=all&view=list&q=Fixture task 1`); await page.waitForTimeout(200);
  if (await page.$('.task-row [data-done]')) errors.push(tag + ': admin can tick a task owned by someone else');
  await page.close();
}

// A team member: one simple screen, own tasks only, no navigation.
async function runMember(viewport, tag) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
  page.on('pageerror', e => errors.push(`${tag}-member: ${e.message}`));
  await page.goto(base + '/'); await page.evaluate(() => { localStorage.clear(); localStorage.setItem('mock_user', 'p1'); });
  await page.reload();
  await page.fill('input[name=email]', 'devi@test.local'); await page.fill('input[name=password]', 'x');
  await page.click('button.primary'); await page.waitForSelector('.my-sec');
  await page.screenshot({ path: `${shots}/${tag}-member-mytasks.png`, fullPage: tag === 'phone' });
  const txt = await page.textContent('#view');
  if (await page.$('.nav')) errors.push(tag + ': member sees the admin navigation');
  if (txt.includes('Fixture task 3') || txt.includes('Fixture task 5')) errors.push(tag + ": member sees other people's tasks");
  await page.goto(`${base}/#/academy`); await page.waitForTimeout(200);
  if (await page.$('.my-sec') === null) errors.push(tag + ': member could open another section');
  await page.click('.my-main'); await page.waitForSelector('.my-detail');
  await page.screenshot({ path: `${shots}/${tag}-member-task.png` });
  await page.click('.my-detail [data-act]'); await page.waitForTimeout(300);
  // brand-new login waiting for approval
  await page.evaluate(() => localStorage.setItem('mock_user', 'new')); await page.reload(); await page.waitForSelector('[data-again]');
  await page.screenshot({ path: `${shots}/${tag}-member-waiting.png` });
  await page.evaluate(() => localStorage.clear()); await page.reload(); await page.click('[data-mode=signup]');
  await page.waitForSelector('input[name=name]');
  await page.screenshot({ path: `${shots}/${tag}-signup.png` });
  await page.close();
}
await runMember({ width: 390, height: 844 }, 'phone');
await runMember({ width: 1366, height: 860 }, 'desktop');
await run({ width: 390, height: 844 }, 'phone');
await run({ width: 1366, height: 860 }, 'desktop');
await browser.close(); srv.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('UI smoke test passed');
