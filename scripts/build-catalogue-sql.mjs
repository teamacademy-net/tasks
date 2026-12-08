// Turns a website-research JSON file (catalogue/*.json) into SQL that loads
// every item into catalogue_candidates as "pending review".
// It never touches the products table, and items whose URL is already in the
// review queue are skipped, so re-running after a website refresh is safe.
//
// Usage: node scripts/build-catalogue-sql.mjs catalogue/teamacademy-2026-12-08.json > supabase/04_catalogue_research.sql
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) { console.error('Give the research JSON file as the first argument.'); process.exit(1); }
const d = JSON.parse(readFileSync(file, 'utf8'));
const q = v => (v === undefined || v === null || v === '') ? 'null' : `'${String(v).replace(/'/g, "''")}'`;
const arr = a => `array[${(a || []).map(q).join(', ')}]::text[]`;

const rows = d.items.map(i => `  (${[q(i.tracker), q(i.name), q(i.description), q(i.category), q(i.product_url),
  q(i.published_price), q(i.duration), q(i.modules), q(d.source_site), q(i.source_url), q(d.researched_on), arr(i.flags)].join(', ')})`);

const out = `-- =====================================================================
-- 04_catalogue_research.sql  (generated from ${file})
-- Website research of ${d.source_site}, done on ${d.researched_on}.
-- Loads ${d.items.length} products into the REVIEW QUEUE only (catalogue_candidates,
-- status "pending"). Nothing appears in the trackers until the admin approves it
-- in the app (Team Academy > Review research). Safe to run more than once:
-- an item whose web address is already in the queue is skipped, and existing
-- products are never changed or deleted.
-- =====================================================================
insert into public.catalogue_candidates
  (suggested_tracker, name, description, category, product_url, published_price,
   duration, modules, source_site, source_url, researched_on, flags)
select v.t, v.name, v.description, v.category, v.url, v.price, v.duration, v.modules,
       v.site, v.src, v.researched::date, v.flags
from (values
${rows.join(',\n')}
) as v(t, name, description, category, url, price, duration, modules, site, src, researched, flags)
where not exists (select 1 from public.catalogue_candidates c where lower(c.product_url) = lower(v.url));

-- Not imported (for your information):
${(d.not_imported || []).map(n => `--  * ${n.what}: ${n.finding.replace(/\n/g, ' ')}`).join('\n')}
`;
process.stdout.write(out);
