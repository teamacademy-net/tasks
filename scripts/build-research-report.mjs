// Writes a readable Markdown report of a website-research JSON file.
// Usage: node scripts/build-research-report.mjs catalogue/teamacademy-2026-12-08.json > catalogue/RESEARCH_REPORT.md
import { readFileSync } from 'node:fs';
const file = process.argv[2];
const d = JSON.parse(readFileSync(file, 'utf8'));
const LABEL = { course: 'Courses', master_program: 'Master Programs', certification: 'Certifications', exam_simulator: 'Exam Simulators' };
const cell = s => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');
const by = t => d.items.filter(i => i.tracker === t);
let o = `# Team Academy website research (${d.researched_on})\n\n`;
o += `Source: https://${d.source_site}/ and the pages it links to. ${d.notes}\n\n`;
o += `| Tracker | Found | With duration | With modules | Flagged for review |\n|---|---|---|---|---|\n`;
for (const t of Object.keys(LABEL)) { const x = by(t); o += `| ${LABEL[t]} | ${x.length} | ${x.filter(i => i.duration).length} | ${x.filter(i => i.modules).length} | ${x.filter(i => i.flags?.length).length} |\n`; }
o += `| **Total** | **${d.items.length}** | | | |\n\n`;
o += `All of these are loaded into the app's **Review research** queue as *pending*. None is a product until you approve it.\n\n`;
for (const t of Object.keys(LABEL)) {
  const x = by(t); o += `## ${LABEL[t]} (${x.length})\n\n`;
  if (!x.length) { o += `None found on the public website (see "Not imported" below).\n\n`; continue; }
  o += `| # | Name | Published price | Duration | Website section | Flags |\n|---|---|---|---|---|---|\n`;
  x.forEach((i, n) => { o += `| ${n + 1} | [${cell(i.name)}](${i.product_url}) | ${cell(i.published_price) || '–'} | ${cell(i.duration) || '–'} | [${cell(i.category)}](${i.source_url}) | ${(i.flags || []).map(cell).join('<br>') || '–'} |\n`; });
  o += '\n';
}
o += `## Not imported, and things worth fixing on the website\n\n`;
for (const n of d.not_imported || []) o += `- **${n.what}.** ${n.finding}\n`;
o += `\n_– means the website does not publish that detail. Nothing was guessed._\n`;
process.stdout.write(o);
