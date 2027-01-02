// Closest-match ranking for the reference start path: pure logic, no image reading. Run: node tools/reference-match-checks.mjs
import { build } from 'esbuild';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath as f2p, pathToFileURL } from 'node:url';
const root = f2p(new URL('../', import.meta.url));
const out = join(mkdtempSync(join(tmpdir(), 'rm-')), 'rm.mjs');
await build({ entryPoints: [join(root, 'src/pages/client/design-studio/referenceMatch.ts')], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const M = await import(pathToFileURL(out).href);
const { CATALOG } = await import(pathToFileURL(join(root, 'src/pages/client/design-studio/garmentCatalog.ts')).href).catch(() => ({ CATALOG: null }));
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); };
const all = ['Polo Shirt', 'T-Shirt', 'Round Neck', 'Mandarin Collar', 'Button-Down', 'Blouse', 'Scrub Top', 'Blazer', 'Collarless Blazer', 'Lab Coat', 'Lab Coverall', 'Dress', 'Pants', 'Shorts', 'Skirt', 'Pleated Skirt', 'Jogger Scrub Pants'];
let r = M.closestMatches({ piece: 'top', sleeve: 'Short', neck: 'collar' }, all);
ok(r.slice(0, 3).map(x => x.garment).sort().join() === 'Blouse,Button-Down,Polo Shirt' && r[0].garment === 'Polo Shirt', 'short-sleeve collared top: polo, button-down and blouse lead, polo first by catalog order');
r = M.closestMatches({ piece: 'top', sleeve: '3/4', neck: 'vneck' }, all);
ok(r[0]?.garment === 'Scrub Top', 'three-quarter V-neck top is the scrub top');
r = M.closestMatches({ piece: 'skirt', sleeve: 'None', neck: 'none' }, all);
ok(r.map(x => x.garment).sort().join() === 'Pleated Skirt,Skirt', 'skirt answers offer only skirts and ask nothing about sleeves');
r = M.closestMatches({ piece: 'top', sleeve: 'Short', neck: 'collar' }, ['Pants', 'Skirt']);
ok(r.length === 0, 'nothing close in the catalog gives an empty list, never an invented garment');
r = M.closestMatches({ piece: 'top', sleeve: 'Short', neck: 'round' }, ['T-Shirt', 'T-Shirt', 'Hoodie']);
ok(r.length === 1 && r[0].garment === 'T-Shirt', 'duplicates collapse and unknown names are ignored');
ok(M.closestMatches({ piece: 'coat', sleeve: 'Long', neck: 'lapel' }, all, 2).length === 2, 'limit is honoured');
ok(all.every(g => M.hasOwnFeatures(g)), 'every shipped base garment has a feature row');
if (CATALOG) {
  const names = new Set(); for (const c of CATALOG) for (const fam of c.families) names.add(fam.id);
  const base = [...names].filter(n => all.includes(n));
  ok(base.every(n => M.hasOwnFeatures(n)), 'catalog garments with known names resolve to a feature row');
}
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
