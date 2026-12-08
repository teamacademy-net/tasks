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
  page.on('pageerror', e => errors.push(`${tag}: ${e.message}`));
  await page.goto(base + '/');
  await page.fill('input[name=email]', 'dinesh@test.local'); await page.fill('input[name=password]', 'x');
  await page.click('button.primary'); await page.waitForSelector('.kpis');
  const routes = ['', 'myday', 'tasks?show=overdue', 'tasks?view=board', 'tasks?view=calendar', 'initiatives', 'initiatives?view=cards', 'academy?t=course', 'academy?t=exam_simulator', 'academy?t=review', 'academy?t=stages', 'academy?t=course&archived=1', 'more', 'team', 'templates', 'activity', 'import', 'account'];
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
  await page.goto(`${base}/#/academy?t=course`); await page.click('.product'); await page.waitForSelector('.sheet form'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${shots}/${tag}-product-sheet.png` });
  // mark the overdue stage Done → progress goes 3/10 → 4/10 = 40%
  await page.selectOption('.sheet [data-stage]:nth-child(4) select[data-f=status]', 'Done'); await page.waitForTimeout(300);
  if (!(await page.textContent('.sheet [data-pipeline]')).includes('40%')) errors.push(tag + ': stage progress not updated');
  // mark stage 5 Not applicable → 4/9 = 44%
  await page.selectOption('.sheet [data-stage]:nth-child(5) select[data-f=status]', 'Not applicable'); await page.waitForTimeout(300);
  if (!(await page.textContent('.sheet [data-pipeline]')).includes('44%')) errors.push(tag + ': N/A not excluded');
  await page.fill('.sheet [data-new-stage-name]', 'Fixture extra stage'); await page.click('.sheet [data-add-stage]'); await page.waitForTimeout(300);
  { const t = await page.textContent('.sheet [data-pipeline]'); if (!t.includes('40%')) errors.push(tag + ': add stage not reflected: ' + t.replace(/\s+/g, ' ').slice(0, 300)); }
  await page.screenshot({ path: `${shots}/${tag}-pipeline-edit.png`, fullPage: false });
  await page.click('.sheet [data-close]');
  // review: approve one candidate
  await page.goto(`${base}/#/academy?t=review`); await page.waitForSelector('[data-cand]');
  await page.screenshot({ path: `${shots}/${tag}-review.png`, fullPage: tag === 'phone' });
  await page.selectOption('[data-cand="c2"] select[data-c=tracker]', 'exam_simulator');
  await page.click('[data-cand="c2"] [data-approve]'); await page.waitForTimeout(300);
  await page.goto(`${base}/#/academy?t=exam_simulator`); await page.waitForTimeout(200);
  if (!(await page.textContent('#view')).includes('Fixture researched cert')) errors.push(tag + ': approved candidate missing from tracker');
  await page.goto(`${base}/#/initiatives`); await page.click('.g-row'); await page.waitForSelector('.sheet form'); await page.waitForTimeout(400);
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
  await page.close();
}
await run({ width: 390, height: 844 }, 'phone');
await run({ width: 1366, height: 860 }, 'desktop');
await browser.close(); srv.close();
if (errors.length) { console.log('ERRORS:\n' + errors.join('\n')); process.exit(1); }
console.log('UI smoke test passed');
