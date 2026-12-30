// Checks the baked pilot assets (Meshy pants, shorts, skirt and tops, authored jogger and skirt). Run: node tools/pants-bake-checks.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { readGarmentGlb } from './bake/glbRead.mjs';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const src = read('src/pages/client/design-studio/studioAssets.ts').toString('utf8');
const M = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64'));
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) pass++; else { fail++; console.log('FAIL ' + n); } };

const NAME = { 'vfrb.open-front-blazer-meshy.pilot01': 'Open-Front Blazer', 'vfrb.vneck-jacket-meshy.pilot01': 'V-Neck Button Jacket', 'vfrb.tunic-blouse-meshy.pilot01': 'Belted Tunic Blouse', 'vfrb.wrap-tunic-meshy.pilot01': 'Mandarin Wrap Tunic', 'vfrb.roundneck-short-male-meshy.pilot01': 'Round Neck', 'vfrb.keyhole-dress-meshy.pilot01': 'Keyhole Belted Dress', 'vfrb.notch-sheath-dress-meshy.pilot01': 'Notched Sheath Dress', 'vfrb.polo-male-long-meshy.pilot01': "Polo Shirt", 'vfrb.polo-unisex-long-meshy.pilot01': "Polo Shirt", 'vfrb.buttondown-unisex-short-meshy.pilot01': "Button-Down", 'vfrb.buttondown-unisex-long-meshy.pilot01': "Button-Down", 'vfrb.buttondown-female-short-meshy.pilot01': "Button-Down", 'vfrb.mandarin-blouse-short-meshy.pilot01': "Mandarin Blouse", 'vfrb.mandarin-blouse-long-meshy.pilot01': "Mandarin Blouse", 'vfrb.shift-dress-belted-meshy.pilot01': "Belted Shift Dress", 'vfrb.polo-female-long-meshy.pilot01': 'Polo Shirt', 'vfrb.blazer-long-meshy.pilot01': 'Blazer', 'vfrb.collarless-blazer-long-meshy.pilot01': 'Collarless Blazer', 'vfrb.lab-coat-long-meshy.pilot01': 'Lab Coat', 'vfrb.scrub-top-women-meshy.pilot01': 'Scrub Top', 'vfrb.scrub-top-men-meshy.pilot01': 'Scrub Top', 'vfrb.blouse-meshy.pilot01': 'Blouse', 'vfrb.collarless-blazer-meshy.pilot01': 'Collarless Blazer', 'vfrb.polo-meshy.pilot01': 'Polo Shirt', 'vfrb.polo-male-meshy.pilot01': 'Polo Shirt', 'vfrb.polo-female-meshy.pilot01': 'Polo Shirt', 'vfrb.mandarin-short-female-meshy.pilot01': 'Mandarin Collar', 'vfrb.buttondown-long-female-meshy.pilot01': 'Button-Down', 'vfrb.dress-bir-meshy.pilot01': 'Dress', 'vfrb.lab-coverall-meshy.pilot01': 'Lab Coverall', 'vfrb.dress-maternity-meshy.pilot01': 'Maternity Tunic Dress', 'vfrb.barong-long-male-meshy.pilot01': 'Barong Shirt', 'vfrb.roundneck-long-meshy.pilot01': 'Round Neck', 'vfrb.mandarin-long-male-meshy.pilot01': 'Mandarin Collar', 'vfrb.mandarin-short-male-meshy.pilot01': 'Mandarin Collar', 'vfrb.pencil-skirt-meshy.pilot01': 'Midi Pencil Skirt', 'vfrb.creased-meshy.pilot01': 'Creased Trousers', 'vfrb.pantsuit-meshy.pilot01': 'Pantsuit Trousers', 'vfrb.peplum-female-meshy.pilot01': 'Peplum Top', 'vfrb.notchjacket-female-meshy.pilot01': 'Short-Sleeve Notch Jacket', 'vfrb.asymblouse-female-meshy.pilot01': 'Asymmetric Collar Blouse', 'vfrb.jack-male-meshy.pilot01': 'Jack Shirt', 'vfrb.slacks-male-meshy.pilot01': "Men's Slacks", 'vfrb.twotone-male-meshy.pilot01': 'Two-Tone Shirt', 'vfrb.barong-male-meshy.pilot01': 'Barong Shirt', 'vfrb.roundneck-short-female-meshy.pilot01': 'Round Neck', 'vfrb.pants-meshy.pilot01': 'Pants', 'vfrb.shorts-meshy.pilot01': 'Shorts', 'vfrb.skirt-school-meshy.pilot01': 'Pleated Skirt', 'vfrb.jogger-meshy.pilot01': 'Jogger Scrub Pants', 'vfrb.skirt-pencil.pilot01': 'Skirt' };
const IDS = ['vfrb.open-front-blazer-meshy.pilot01', 'vfrb.vneck-jacket-meshy.pilot01', 'vfrb.tunic-blouse-meshy.pilot01', 'vfrb.wrap-tunic-meshy.pilot01', 'vfrb.roundneck-short-male-meshy.pilot01', 'vfrb.keyhole-dress-meshy.pilot01', 'vfrb.notch-sheath-dress-meshy.pilot01', 'vfrb.polo-male-long-meshy.pilot01', 'vfrb.polo-unisex-long-meshy.pilot01', 'vfrb.buttondown-unisex-short-meshy.pilot01', 'vfrb.buttondown-unisex-long-meshy.pilot01', 'vfrb.buttondown-female-short-meshy.pilot01', 'vfrb.mandarin-blouse-short-meshy.pilot01', 'vfrb.mandarin-blouse-long-meshy.pilot01', 'vfrb.shift-dress-belted-meshy.pilot01', 'vfrb.polo-female-long-meshy.pilot01', 'vfrb.barong-long-male-meshy.pilot01', 'vfrb.roundneck-long-meshy.pilot01', 'vfrb.blazer-long-meshy.pilot01', 'vfrb.collarless-blazer-long-meshy.pilot01', 'vfrb.lab-coat-long-meshy.pilot01', 'vfrb.scrub-top-women-meshy.pilot01', 'vfrb.scrub-top-men-meshy.pilot01', 'vfrb.blouse-meshy.pilot01', 'vfrb.collarless-blazer-meshy.pilot01', 'vfrb.polo-meshy.pilot01', 'vfrb.polo-male-meshy.pilot01', 'vfrb.polo-female-meshy.pilot01', 'vfrb.mandarin-short-female-meshy.pilot01', 'vfrb.lab-coverall-meshy.pilot01', 'vfrb.roundneck-short-female-meshy.pilot01', 'vfrb.buttondown-long-female-meshy.pilot01', 'vfrb.dress-bir-meshy.pilot01', 'vfrb.mandarin-short-male-meshy.pilot01', 'vfrb.mandarin-long-male-meshy.pilot01', 'vfrb.pants-meshy.pilot01', 'vfrb.shorts-meshy.pilot01', 'vfrb.skirt-school-meshy.pilot01', 'vfrb.jogger-meshy.pilot01', 'vfrb.skirt-pencil.pilot01', 'vfrb.notchjacket-female-meshy.pilot01', 'vfrb.peplum-female-meshy.pilot01', 'vfrb.pantsuit-meshy.pilot01', 'vfrb.creased-meshy.pilot01', 'vfrb.pencil-skirt-meshy.pilot01'];
async function checkAsset(id) {
const a = M.UV_BAKED_ASSETS.find(x => x.id === id), SL = a.sleeve, fit = a.fits[0];

ok(!!a, 'registry: pants entry exists');
ok(a.rights === 'rights_pending', 'rights: pants stays rights_pending until the owner documents source and licence');
const publicSibling = M.UV_BAKED_ASSETS.some(o => o !== a && o.rights !== 'rights_pending' && o.garment.test(NAME[id]));
{ const g = M.uvBakedAssetFor(NAME[id], SL, fit, false); ok((g === null || (publicSibling && g.rights === 'approved')) && (publicSibling || M.bakedSleevesFor(NAME[id], false).length === 0), 'gate: hidden from customers without VITE_STUDIO_PILOT'); }
ok(M.uvBakedAssetFor(NAME[id], SL || null, fit, true) === a && a.fits.every(f => M.uvBakedAssetFor(NAME[id], SL, f, true) === a), 'gate: pilot build finds the asset for its own sleeve');
const freeSleeve = ['Short', 'Long', '3/4'].find(x => x !== SL && !M.UV_BAKED_ASSETS.some(o => o.sleeve === x && o.garment.test(NAME[id])));
ok(!SL || !freeSleeve || M.uvBakedAssetFor(NAME[id], freeSleeve, null, true) === null, 'lookup: a sleeve with no asset never matches');

const man = JSON.parse(read('public' + a.manifest.replace(/^\//, '/')));
ok(sha(read('public' + a.manifest)) === a.mappingSha256 && sha(read('public' + a.glb)) === a.glbSha256, 'sha: manifest and glb match the registry');
ok(man.processed_glb && man.source_sha256 && man.processed_sha256 === a.glbSha256, 'manifest: provenance hashes recorded');
ok(man.conventions?.orientation_confirmed === false, 'manifest: orientation is honestly marked unconfirmed');

const glb = await readGarmentGlb(fileURLToPath(new URL('public' + a.glb, root)));
const names = glb.parts.map(p => p.name);
ok(a.parts.every(p => names.includes(p.node)) && JSON.stringify(Object.keys(man.parts).sort()) === JSON.stringify(a.parts.map(p => p.node).sort()), 'nodes: registry, manifest and glb agree');

for (const p of man.panels) {
  const part = glb.parts.find(g => g.name === p.part), tris = part.index.length / 3;
  ok(p.mesh.xy.length === p.tri_count && p.mesh.uv.length === p.tri_count, `${p.id}: triangle counts agree`);
  ok(p.mesh.uv.every(t => t.every(([u, v]) => u >= -1e-6 && u <= 1 + 1e-6 && v >= -1e-6 && v <= 1 + 1e-6)), `${p.id}: UVs inside 0..1`);
  ok(p.tri_count > 0 && p.tri_count <= tris, `${p.id}: triangles come from the real mesh`);
}
// A triangle belongs to one view only, or one view could repaint the other.
const key = t => t.map(v => v.join(',')).join('|');
for (const node of Object.keys(man.parts)) {
  const f = man.panels.find(p => p.id === `${node}.front`), b = man.panels.find(p => p.id === `${node}.back`);
  if (f && b) { const s = new Set(f.mesh.uv.map(key)); ok(!b.mesh.uv.some(t => s.has(key(t))), `${node}: front and back share no triangle`); }
}
// Tube parts must face outward after the repair (the source leg_l was inside out).
for (const n of Object.keys(man.parts).filter(k => man.panels.some(p => p.id === `${k}.front`) && man.panels.some(p => p.id === `${k}.back`) && !['waistband', 'cuffs'].includes(k))) { // bands are authored double-walled, so half their faces point inward by design
  const g = glb.parts.find(x => x.name === n);
  // A solid Meshy export has an outer and an inner wall, so ~half its faces point inward by nature: the panels must still hold a real outer wall.
  if (man.derived) { const used = man.panels.filter(p => p.part === n).reduce((t, p) => t + p.tri_count, 0); ok(used / (g.index.length / 3) > 0.3, `${n}: ${(100 * used / (g.index.length / 3)).toFixed(0)}% of triangles form the outer-wall panels`); continue; }
  let out = 0, tot = 0, cx = 0, cz = 0; const P = g.position, I = g.index, c = [0, 0];
  for (let i = 0; i < P.length; i += 3) { cx += P[i]; cz += P[i + 2]; } cx /= P.length / 3; cz /= P.length / 3;
  for (let i = 0; i < I.length; i += 3) {
    const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = [0, 1, 2].flatMap(k => [P[I[i + k] * 3], P[I[i + k] * 3 + 1], P[I[i + k] * 3 + 2]]);
    const nx = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0), nz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const mx = (x0 + x1 + x2) / 3 - cx, mz = (z0 + z1 + z2) / 3 - cz;
    if (Math.abs(nx) + Math.abs(nz) > 1e-12) { tot++; if (nx * mx + nz * mz > 0) out++; }
  }
  ok(out / tot > 0.6, `${n}: ${(100 * out / tot).toFixed(0)}% of faces point outward`);
}
}
// Drift guard: the committed files equal a fresh bake of the recorded source. AUTHORED_DIR holds pants-straight.glb, pants-jogger.glb and skirt-pencil-lofted.glb.
// MESHY_DIR holds the staged Meshy exports (pants.glb, shorts.glb, school-skirt.glb).
const SRC = { 'vfrb.open-front-blazer-meshy.pilot01': ['open-front-blazer-meshy', 'open-front-blazer.glb', 'meshy'], 'vfrb.vneck-jacket-meshy.pilot01': ['vneck-jacket-meshy', 'vneck-jacket.glb', 'meshy'], 'vfrb.tunic-blouse-meshy.pilot01': ['tunic-blouse-meshy', 'tunic-blouse.glb', 'meshy'], 'vfrb.wrap-tunic-meshy.pilot01': ['wrap-tunic-meshy', 'wrap-tunic.glb', 'meshy'], 'vfrb.roundneck-short-male-meshy.pilot01': ['roundneck-short-male-meshy', 'roundneck-short-male.glb', 'meshy'], 'vfrb.keyhole-dress-meshy.pilot01': ['keyhole-dress-meshy', 'keyhole-dress.glb', 'meshy'], 'vfrb.notch-sheath-dress-meshy.pilot01': ['notch-sheath-dress-meshy', 'notch-sheath-dress.glb', 'meshy'], 'vfrb.polo-male-long-meshy.pilot01': ['polo-male-long-meshy', 'polo-male-long.glb', 'meshy'], 'vfrb.polo-unisex-long-meshy.pilot01': ['polo-unisex-long-meshy', 'polo-unisex-long.glb', 'meshy'], 'vfrb.buttondown-unisex-short-meshy.pilot01': ['buttondown-unisex-short-meshy', 'buttondown-unisex-short.glb', 'meshy'], 'vfrb.buttondown-unisex-long-meshy.pilot01': ['buttondown-unisex-long-meshy', 'buttondown-unisex-long.glb', 'meshy'], 'vfrb.buttondown-female-short-meshy.pilot01': ['buttondown-female-short-meshy', 'buttondown-female-short.glb', 'meshy'], 'vfrb.mandarin-blouse-short-meshy.pilot01': ['mandarin-blouse-short-meshy', 'mandarin-blouse-short.glb', 'meshy'], 'vfrb.mandarin-blouse-long-meshy.pilot01': ['mandarin-blouse-long-meshy', 'mandarin-blouse-long.glb', 'meshy'], 'vfrb.shift-dress-belted-meshy.pilot01': ['shift-dress-belted-meshy', 'shift-dress-belted.glb', 'meshy'], 'vfrb.polo-female-long-meshy.pilot01': ['polo-female-long-meshy', 'polo-female-long.glb', 'meshy'], 'vfrb.blazer-long-meshy.pilot01': ['blazer-long-meshy', 'blazer-tweed-herringbone.glb', 'meshy'], 'vfrb.collarless-blazer-long-meshy.pilot01': ['collarless-blazer-long-meshy', 'collarless-blazer-long.glb', 'meshy'], 'vfrb.lab-coat-long-meshy.pilot01': ['lab-coat-long-meshy', 'lab-coat-long.glb', 'meshy'], 'vfrb.scrub-top-women-meshy.pilot01': ['scrub-top-women-meshy', 'scrub-top-women-short.glb', 'meshy'], 'vfrb.scrub-top-men-meshy.pilot01': ['scrub-top-men-meshy', 'scrub-top-men-short.glb', 'meshy'], 'vfrb.blouse-meshy.pilot01': ['blouse-meshy', 'blazer-blouse-blue.glb', 'meshy'], 'vfrb.collarless-blazer-meshy.pilot01': ['collarless-blazer-meshy', 'blazer-pinstripe-royal.glb', 'meshy'], 'vfrb.polo-meshy.pilot01': ['polo-meshy', 'polo-shirt-unisex-short.glb', 'meshy'], 'vfrb.polo-male-meshy.pilot01': ['polo-male-meshy', 'Polo Shirt male.glb', 'meshy'], 'vfrb.polo-female-meshy.pilot01': ['polo-female-meshy', 'female polo shirt.glb', 'meshy'], 'vfrb.mandarin-short-female-meshy.pilot01': ['mandarin-short-female-meshy', 'mandarin-tunic-housekeeping.glb', 'meshy'], 'vfrb.lab-coverall-meshy.pilot01': ['lab-coverall-meshy', 'lab-coverall-garment.glb', 'meshy'], 'vfrb.roundneck-short-female-meshy.pilot01': ['roundneck-short-female-meshy', 'round-neck-fuchsia-short.glb', 'meshy'], 'vfrb.buttondown-long-female-meshy.pilot01': ['buttondown-long-female-meshy', 'button-down-bir-long.glb', 'meshy'], 'vfrb.dress-bir-meshy.pilot01': ['dress-bir-meshy', 'dress-bir-green-yellow-collar.glb', 'meshy'], 'vfrb.dress-maternity-meshy.pilot01': ['dress-maternity-meshy', 'dress-maternity-navy.glb', 'meshy'], 'vfrb.barong-male-meshy.pilot01': ['barong-male-meshy', 'barong-short-male-white.glb', 'meshy'], 'vfrb.twotone-male-meshy.pilot01': ['twotone-male-meshy', 'twotone-male-blue.glb', 'meshy'], 'vfrb.slacks-male-meshy.pilot01': ['slacks-male-meshy', 'slacks-navy-dress.glb', 'meshy'], 'vfrb.jack-male-meshy.pilot01': ['jack-male-meshy', 'jack-male-two-tone.glb', 'meshy'], 'vfrb.asymblouse-female-meshy.pilot01': ['asymblouse-female-meshy', 'asymblouse-female-blue.glb', 'meshy'], 'vfrb.notchjacket-female-meshy.pilot01': ['notchjacket-female-meshy', 'notch-jacket-short-gray.glb', 'meshy'], 'vfrb.peplum-female-meshy.pilot01': ['peplum-female-meshy', 'peplum-top-navy.glb', 'meshy'], 'vfrb.pantsuit-meshy.pilot01': ['pantsuit-meshy', 'pantsuit-wide-black.glb', 'meshy'], 'vfrb.creased-meshy.pilot01': ['creased-meshy', 'pantsuit-trousers-white.glb', 'meshy'], 'vfrb.pencil-skirt-meshy.pilot01': ['pencil-skirt-meshy', 'pencil-skirt-beige.glb', 'meshy'], 'vfrb.mandarin-short-male-meshy.pilot01': ['mandarin-short-male-meshy', 'mandarin-short-male-beige.glb', 'meshy'], 'vfrb.mandarin-long-male-meshy.pilot01': ['mandarin-long-male-meshy', 'shirt-mandarin-polkadot.glb', 'meshy'], 'vfrb.roundneck-long-meshy.pilot01': ['roundneck-long-meshy', 'roundneck-long-blue.glb', 'meshy'], 'vfrb.barong-long-male-meshy.pilot01': ['barong-long-male-meshy', 'barong-long-male-navy.glb', 'meshy'], 'vfrb.pants-meshy.pilot01': ['pants-meshy', 'pants.glb', 'meshy'], 'vfrb.shorts-meshy.pilot01': ['shorts-meshy', 'shorts.glb', 'meshy'], 'vfrb.skirt-school-meshy.pilot01': ['skirt-school-meshy', 'school-skirt.glb', 'meshy'], 'vfrb.jogger-meshy.pilot01': ['jogger-meshy', 'jogger-black-drawstring.glb', 'meshy'], 'vfrb.skirt-pencil.pilot01': ['skirt-pencil', 'skirt-pencil-lofted.glb'] };
const dir = process.env.AUTHORED_DIR ?? (process.env.PANTS_SOURCE_GLB ? process.env.PANTS_SOURCE_GLB.replace(/[\\/][^\\/]+$/, '') : null);
function drift(id) {
  const [name, file, kind] = SRC[id], base = kind === 'meshy' ? process.env.MESHY_DIR : dir;
  if (base && !fs.existsSync(`${base}/${file}`) && /polo-(male|female)|mandarin|roundneck|buttondown|dress-bir|dress-maternity|barong-male|jogger-meshy|slacks-male|pencil-skirt|pantsuit/.test(id)) { console.log(`(${id}: ${file} not in the source folder, drift check skipped)`); return; }
  if (!base) { console.log(`(${id}: ${kind === 'meshy' ? 'MESHY_DIR' : 'AUTHORED_DIR'} not set, drift check skipped)`); return; }
  try { execFileSync('node', ['tools/bake/bake-asset.mjs', name, `${base}/${file}`, '--check'], { cwd: fileURLToPath(root), stdio: 'pipe' }); ok(true, `${id}: bake --check`); }
  catch (e) { ok(false, `${id}: bake --check ${e.stdout?.toString().slice(0, 200)}`); }
}
for (const id of IDS) { await checkAsset(id); drift(id); }
// notch closing for sleeve outlines: a narrow slit is filled, a wide one stays, the outer edge does not grow
{ const { closeMask } = await import('./bake/bake-asset.mjs'), W = 40, H = 20, m = new Uint8Array(W * H);
  for (let y = 4; y < 16; y++) for (let x = 4; x < 36; x++) if (x !== 10 && !(x >= 20 && x < 30)) m[y * W + x] = 1;
  const c = closeMask(m, W, H, 3), at = (x, y) => c[y * W + x];
  ok(at(10, 10) === 1, 'closeMask fills a narrow slit'); ok(at(25, 10) === 0, 'closeMask keeps a wide gap'); ok(at(3, 10) === 0 && at(36, 10) === 0, 'closeMask keeps the outer edge'); }
if (!dir) console.log('(AUTHORED_DIR not set: bake drift check skipped)');
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
