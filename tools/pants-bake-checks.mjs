// Checks the pants-straight pilot asset. Run: node tools/pants-bake-checks.mjs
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

const a = M.UV_BAKED_ASSETS.find(x => x.id === 'vfrb.pants-straight.pilot01');
ok(!!a, 'registry: pants entry exists');
ok(a.rights === 'rights_pending', 'rights: pants stays rights_pending until the owner documents source and licence');
ok(M.uvBakedAssetFor('Pants', '', 'unisex', false) === null && M.uvBakedAssetFor('Pants', null, null, false) === null && M.bakedSleevesFor('Pants', false).length === 0, 'gate: hidden from customers without VITE_STUDIO_PILOT');
ok(M.uvBakedAssetFor('Pants', null, null, true) === a && M.uvBakedAssetFor('Pants', '', 'unisex', true) === a, 'gate: pilot build finds pants for a null or empty sleeve');
ok(M.uvBakedAssetFor('Pants', 'Short', null, true) === null, 'lookup: a sleeve value never matches pants');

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
for (const n of ['leg_l', 'leg_r']) {
  const g = glb.parts.find(x => x.name === n); let out = 0, tot = 0, cx = 0, cz = 0; const P = g.position, I = g.index, c = [0, 0];
  for (let i = 0; i < P.length; i += 3) { cx += P[i]; cz += P[i + 2]; } cx /= P.length / 3; cz /= P.length / 3;
  for (let i = 0; i < I.length; i += 3) {
    const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = [0, 1, 2].flatMap(k => [P[I[i + k] * 3], P[I[i + k] * 3 + 1], P[I[i + k] * 3 + 2]]);
    const nx = (y1 - y0) * (z2 - z0) - (z1 - z0) * (y2 - y0), nz = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
    const mx = (x0 + x1 + x2) / 3 - cx, mz = (z0 + z1 + z2) / 3 - cz;
    if (Math.abs(nx) + Math.abs(nz) > 1e-12) { tot++; if (nx * mx + nz * mz > 0) out++; }
  }
  ok(out / tot > 0.6, `${n}: ${(100 * out / tot).toFixed(0)}% of faces point outward`);
}
// Drift guard: the committed files equal a fresh bake of the recorded source.
const srcGlb = process.env.PANTS_SOURCE_GLB;
if (srcGlb) { try { execFileSync('node', ['tools/bake/bake-asset.mjs', 'pants-straight', srcGlb, '--check'], { cwd: fileURLToPath(root), stdio: 'pipe' }); ok(true, 'bake: --check'); } catch (e) { ok(false, 'bake --check: ' + e.stdout?.toString().slice(0, 200)); } }
else console.log('(PANTS_SOURCE_GLB not set: bake drift check skipped)');
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
