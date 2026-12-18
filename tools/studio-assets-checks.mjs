// Checks for src/pages/client/design-studio/studioAssets.ts and the files it points at. Run: node tools/studio-assets-checks.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const read = p => fs.readFileSync(new URL(p, root));
const src = read('src/pages/client/design-studio/studioAssets.ts').toString('utf8');
const M = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64'));
let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log('FAIL ' + name); } };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
// authored scrub top: bbox y -0.95..0.936 at scale 0.54, position y -0.05 (garmentCapabilities TOP_T)
const AUTHORED_CENTRE_Y = (-0.95 + 0.936) / 2 * 0.54 - 0.05;
const glbBox = buf => {
  const json = JSON.parse(buf.subarray(20, 20 + buf.readUInt32LE(12)).toString('utf8')), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes) for (const p of m.primitives) { const a = json.accessors[p.attributes.POSITION]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], a.min[i]); hi[i] = Math.max(hi[i], a.max[i]); } }
  return { lo, hi, nodes: json.nodes.map(n => n.name) };
};

for (const a of M.UV_BAKED_ASSETS) {
  const glb = read('public' + a.glb), man = read('public' + a.manifest);
  ok(sha(glb) === a.glbSha256, `${a.id}: GLB sha256 matches the registry`);
  ok(sha(man) === a.mappingSha256, `${a.id}: manifest sha256 matches the registry`);
  const m = JSON.parse(man.toString('utf8'));
  ok(m.processed_sha256 === a.glbSha256, `${a.id}: manifest names this exact GLB`);
  ok(m.mapping_version === a.mappingVersion, `${a.id}: manifest version matches`);
  const { lo, hi, nodes } = glbBox(glb), h = (hi[1] - lo[1]) * a.transform.scale;
  ok(a.parts.every(p => nodes.includes(p.node)), `${a.id}: every registered part is a node of the GLB`);
  ok(m.panels.every(p => a.parts.some(x => x.node === p.part)), `${a.id}: every manifest panel belongs to a registered part`);
  const centre = (hi[1] + lo[1]) / 2 * a.transform.scale + a.transform.position[1];
  if (a.slug === 'scrub-top') {
    ok(Math.abs(h - 1.018) < 0.01, `${a.id}: framed height ${h.toFixed(3)} matches the authored scrub top (1.018)`);
    ok(Math.abs(centre - AUTHORED_CENTRE_Y) < 0.01, `${a.id}: vertical centre matches the authored scrub top`);
  // a skirt is shorter than trousers and tops
  } else ok(h > (a.slug === 'pleated-skirt' ? 0.6 : 0.9) && h < 1.15 && Math.abs(centre - AUTHORED_CENTRE_Y) < 0.08, `${a.id}: framed like the other tops (height ${h.toFixed(3)}, centre ${centre.toFixed(3)})`);
  ok(['rights_pending', 'approved'].includes(a.rights), `${a.id}: rights is a known value`);
  for (const v of ['front', 'back']) {
    ok(sha(read('public' + a.panelSvg[v].url).filter(b => b !== 13)) === a.panelSvg[v].sha256, `${a.id}: ${v} panel SVG sha256 matches the registry`);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of m.panels) if (p.view === v) for (const t of p.mesh.xy) for (const [x, y] of t) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // A laid-out garment (manifest.layout) also frames its outline, which can be wider than the viewer-side triangles.
    if (m.layout) for (const p of m.panels) if (p.view === v) for (const [x, oy] of p.outline) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -oy); y1 = Math.max(y1, -oy); }
    const f = a.frames[v];
    ok(Math.abs(f.x0 - x0) < 1e-5 && Math.abs(f.x1 - x1) < 1e-5 && Math.abs(f.y0 - y0) < 1e-5 && Math.abs(f.y1 - y1) < 1e-5, `${a.id}: ${v} frame equals the manifest extents`);
  }
}

const pilot = M.UV_BAKED_ASSETS[0];
ok(M.uvBakedAssetFor('Scrub Top', 'Short', 'male', false) === (pilot.rights === 'approved' ? pilot : null), 'rights gate: pending asset stays hidden without the pilot flag');
ok(M.uvBakedAssetFor('Scrub Top', 'Short', 'male', true)?.id === pilot.id, 'rights gate: pending asset opens with the pilot flag');
ok(M.uvBakedAssetFor('scrub top', 'Short', 'male', true)?.id === pilot.id, 'garment match ignores case; male fit accepted');
ok(M.uvBakedAssetFor('Scrub Top', 'Short', 'unisex', true)?.id === 'vfrb.scrub-top.pilot01', 'unisex scrub opens the unisex (authored) panels, not the men\'s cut');
ok(M.uvBakedAssetFor('Scrub Top', '3/4', 'male', true) === null, 'a different sleeve has no baked asset');
ok(M.uvBakedAssetFor('Scrub Top', 'Short', 'kids', true) === null, 'an unlisted fit has no baked asset');
const [mens, womens] = ['vfrb.tee.mens', 'vfrb.tee.womens'].map(id => M.UV_BAKED_ASSETS.find(a => a.id === id));
ok(M.uvBakedAssetFor('T-Shirt', 'Short', 'male', false) === mens && M.uvBakedAssetFor('T-Shirt', 'Short', 'unisex', false) === null, "T-shirt: the men's cut is male only; no unisex GLB exists");
ok(M.uvBakedAssetFor('T-Shirt', 'Short', 'female', false) === womens, "T-shirt: women's fit uses the women's cut");
ok(M.uvBakedAssetFor('T-Shirt', 'Long', 'male', true) === null, 'T-shirt: long sleeves have no baked asset');
const tee = { garment: 'T-Shirt', sleeve: 'Short', fit: 'male' };
ok(M.bakedAssetForDesign(tee, null, false) === mens, 'gate: a new T-shirt opens the panel editor');
ok(M.bakedAssetForDesign(tee, { front: [{ text: 'old logo' }], back: [] }, false) === null && M.bakedAssetForDesign(tee, { back: [{}] }, false) === null, 'gate: saved silhouette logos keep the classic editor');
ok(M.bakedAssetForDesign({ ...tee, patterns: { body: 'stripes' } }, null, false) === null && M.bakedAssetForDesign({ ...tee, patterns: { body: 'solid' } }, null, false) === mens, 'gate: patterns keep the classic editor, solid does not');
ok(M.bakedAssetForDesign({ ...tee, inspirationId: 'x' }, null, false) === null, 'gate: a design opened from a photo stays classic');
ok(M.bakedAssetForDesign({ ...tee, assetId: mens.id, patterns: { body: 'stripes' } }, { front: [{}] }, false) === mens, 'gate: a design saved on this asset stays on it');
ok(M.uvBakedAssetFor('Blazer', 'Short', 'male', true) === null && M.uvBakedAssetFor(null, 'Short', 'male', true) === null, 'other garments and blank designs have none');
ok(M.pilotEnabled() === false, 'pilot flag is off when the build env is unset');

const ref = M.assetRefFor(pilot);
ok(ref.assetId === pilot.id && ref.assetVersion === pilot.version && ref.mappingHash === pilot.mappingSha256, 'asset reference carries id, version and mapping hash');
ok(M.assetRefFor(null) === null, 'no asset, no reference');
ok(JSON.stringify(M.cleanAssetRef({ ...ref, name: 'x', colors: {} })) === JSON.stringify(ref), 'cleanAssetRef keeps only the three fields');
ok(M.cleanAssetRef({}) === null && M.cleanAssetRef(null) === null && M.cleanAssetRef('x') === null, 'cleanAssetRef: old records without the fields give null');
ok(M.cleanAssetRef({ ...ref, mappingHash: 'nothex' }) === null, 'cleanAssetRef rejects a malformed hash');
ok(M.cleanAssetRef({ ...ref, assetId: '../../etc' }) === null && M.cleanAssetRef({ ...ref, assetVersion: 5 }) === null, 'cleanAssetRef rejects path-like ids and non-string versions');
ok(M.isAssetCurrent(null) && M.isAssetCurrent(ref), 'current reference (and none) is current');
ok(!M.isAssetCurrent({ ...ref, mappingHash: 'a'.repeat(64) }) && !M.isAssetCurrent({ ...ref, assetVersion: '0.9.0' }), 'a changed mapping or version is flagged stale');

const ser = read('src/pages/client/design-studio/designSerialization.ts').toString('utf8');
ok(/const assetRef = baked \?/.test(ser) && /if \(assetRef\) Object\.assign\(out, assetRef\)/.test(ser), 'serializeDesign writes the asset fields only when a baked asset applies');
ok(/const savedAsset = cleanAssetRef\(sc\);[\s\S]{0,60}Object\.assign\(cfg, savedAsset\)/.test(ser), 'deserializeDesign restores the fields only when they are well-formed');

const mesh = read('src/pages/client/design-studio/UvBakedGarmentMesh.tsx').toString('utf8');
const viewer = read('src/pages/client/DesignStudio3D.tsx').toString('utf8');
ok(/mappingSha256/.test(mesh) && /hash mismatch/.test(mesh) && /processed_sha256 !== asset\.glbSha256/.test(mesh), 'mesh: the manifest is hash-checked and must name the registered GLB');
ok(/b\.dispose\(\)/.test(mesh) && /material[\s\S]{0,80}dispose/.test(mesh), 'mesh: baker targets and materials are disposed on unmount');
ok(!/localStorage|sessionStorage/.test(mesh), 'mesh: no browser storage');
ok(/bakedAssetForDesign\(\{ \.\.\.cfg,/.test(viewer) && /fallback=\{scannedMesh\}/.test(viewer), 'viewer: the baked tier is chosen through the registry and falls back to the scanned model');
ok(!/uvBakedAssetFor|UvBakedGarmentMesh/.test(read('src/pages/client/design-studio/garmentMeshManifest.ts').toString('utf8')), 'viewer: the manifest loader does not depend on the baked tier');

// Round Neck: only the long sleeve has the flat-panel asset; its short sleeve keeps its older model.
const crew = M.uvBakedAssetFor('Round Neck', 'Long', null, false);
ok(crew?.id === 'vfrb.tee.long' && ['unisex', 'male', 'female'].every(f => M.uvBakedAssetFor('Round Neck', 'Long', f, false) === crew), 'crew: Round Neck Long opens the long-sleeve panels for every fit');
ok(M.uvBakedAssetFor('Round Neck', 'Short', 'female', false) === null && M.uvBakedAssetFor('T-Shirt', 'Long', 'male', false) === null, 'crew: no other sleeve is claimed');
ok(M.bakedAssetForDesign({ garment: 'Round Neck', sleeve: 'Long' }, { front: [{}] }, false) === null && M.bakedAssetForDesign({ garment: 'Round Neck', sleeve: 'Long', patterns: { body: 'checker' } }, null, false) === null, 'crew: an older design with artwork or a pattern stays in the classic editor');
ok(M.bakedSleevesFor('Round Neck', false).join() === 'Long' && M.bakedSleevesFor('Scrub Top', false).length === 0, 'crew: sleeve labels list only approved panel sleeves');
// Flat pieces must not overlap, or part of one could not be edited. Sampled points of one piece may not fall inside another.
const inside = ([x, y], ring) => ring.reduce((hit, [ax, ay], i) => { const [bx, by] = ring[(i + ring.length - 1) % ring.length]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !hit : hit; }, false);
const shrink = r => { const cx = r.reduce((t, p) => t + p[0], 0) / r.length, cy = r.reduce((t, p) => t + p[1], 0) / r.length; return r.map(([x, y]) => [x + (cx - x) * 0.02, y + (cy - y) * 0.02]); }; // pieces may touch along a seam
for (const a of M.UV_BAKED_ASSETS.filter(x => x.exactOutline)) for (const v of ['front', 'back']) {
  const rings = [...read('public' + a.panelSvg[v].url).toString('utf8').matchAll(/ d="M([^"]+)Z"/g)].map(m => m[1].split(' L').map(p => p.split(',').map(Number)));
  const ids = [...read('public' + a.panelSvg[v].url).toString('utf8').matchAll(/<path[^>]*data-panel="([^"]+)"[^>]* d="M([^"]+)Z"/g)].map(m => m[1].split('.')[0]);
  const base = rings.map((r, i) => [r, ids[i]]).filter(([, n]) => !(a.parts.find(x => x.node === n)?.detail) && !['fly', 'drawstring', 'waistband', 'cuffs', 'collar', 'buttons', 'pocket'].includes(n)); // buttons and pocket overlay the body; collar sits in a notch of the body, so the shrink-to-centre test would hit the shared seam; pockets, fly, drawstring and the waistband/cuff bands sit on top of a base piece by construction
  // pieces sit side by side in the assembled view, so they may share a seam: they fail only when more than 3% of a piece lies inside another
  const share = (r, o) => { const xs = r.map(p => p[0]), ys = r.map(p => p[1]); let n = 0, hit = 0; for (let i = 0; i < 48; i++) for (let j = 0; j < 48; j++) { const q = [Math.min(...xs) + (i + 0.5) * (Math.max(...xs) - Math.min(...xs)) / 48, Math.min(...ys) + (j + 0.5) * (Math.max(...ys) - Math.min(...ys)) / 48]; if (inside(q, r)) { n++; if (inside(q, o)) hit++; } } return n ? hit / n : 0; };
  ok(base.length >= 1 && base.every(([r], i) => base.every(([o], j) => i === j || share(r, o) < 0.03)), `${a.id}: ${v} base flat pieces do not overlap`);
}

// The _l part sits on the canvas left (the viewer's left = the wearer's right) exactly when lrSwap is set; xMirror flips the SVG x axis.
const lrSide = a => { const svg = read('public' + a.panelSvg.front.url).toString('utf8'), xs = {}; for (const m of svg.matchAll(/data-panel="([a-z]+)_([lr])\.front"[^>]* d="M([^"]+)Z"/g)) { const v = m[3].split(' L').map(p => +p.split(',')[0]); (xs[m[2]] ??= []).push(v.reduce((t, x) => t + x, 0) / v.length); } return xs.l && xs.r ? (a.xMirror ? xs.l[0] > xs.r[0] : xs.l[0] < xs.r[0]) : null; };
for (const a of M.UV_BAKED_ASSETS) { const left = lrSide(a); if (left !== null) ok(!!a.lrSwap === left, `${a.id}: lrSwap=${!!a.lrSwap} matches the canvas side of its _l part`); }
ok(M.UV_BAKED_ASSETS.every(a => { const r = M.cleanAssetRef(JSON.parse(JSON.stringify(M.assetRefFor(a)))); return r && M.isAssetCurrent(r) && r.assetId === a.id; }), 'every asset ref survives save and restore and is current');
ok(M.UV_BAKED_ASSETS.every(a => !a.shade || (a.shade.front.endsWith('shade_front.png') && fs.existsSync(new URL('public' + a.shade.front, root)) && fs.existsSync(new URL('public' + a.shade.back, root)))), 'every shade file the registry names exists');
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
