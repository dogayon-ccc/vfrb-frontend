// Builds the 2D-to-3D evidence for one authored garment GLB: mapping_manifest.json (per-triangle panel xy + GLB uv), panels_front.svg and
// panels_back.svg, and copies the GLB bytes unchanged. Same file formats and conventions as public/studio-assets/scrub-top-pilot01.
// Nothing is traced from pictures: every panel triangle is a triangle of the GLB, so the 2D panel and the 3D surface cannot disagree.
//
//   node tools/bake/bake-asset.mjs <garment> <source.glb> [--out public/studio-assets/<dir>] [--check]
//   garments: pants-straight
//
// --check regenerates in memory and fails if any file on disk differs (determinism / drift guard); it writes nothing.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readGarmentGlb, axisTable, axisTableRobust } from './glbRead.mjs';
import { deriveParts } from './derive-single-mesh.mjs';
import { shadePng } from './shade.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const r5 = x => Number(x.toFixed(5)), r6 = x => Number(x.toFixed(6));

// tube: hollow ring around a vertical axis, only the outer wall on the viewer's side belongs to a panel.
// surface: a patch lying on the garment, belongs to the view its normal faces.
export // Meshy short-sleeve top: sleeves are cut off by a slanted armhole line from the armpit (ax, ay) with slope k (x per y); the body keeps the shoulder slope.
// collar = optional neck-area piece (|x| < x, y > y). Sleeves lie out and the collar above the body in the flat view only (the GLB keeps its shape).
// armhole [[y, x], ...] (|x| of the silhouette armpit gap, y ascending): a convex polyline = max of its segment lines, so a sleeve is on the outer side of all of them and the body inside any.
const armLines = pts => pts.slice(1).map(([y, x], i) => { const [y0, x0] = pts[i], s = (x - x0) / (y - y0); return { s, at: +(x0 - s * y0).toFixed(4) }; });
function meshyTop(name, { ax, ay, k, armhole, collar, vneck, out = 0.2, trims, robustSleeves, sideSleeves }) {
  const AL = armhole ? armLines(armhole) : [{ s: k, at: +(ax - k * ay).toFixed(4) }], P = { kind: 'tube', views: ['front', 'back'] };
  if (AL.some((l, i) => i && l.s < AL[i - 1].s)) throw new Error(`${name}: armhole polyline must be convex`);
  const sideR = AL.map(l => [[1, -l.s], l.at]), sideL = AL.map(l => [[-1, -l.s], l.at]);
  // Body pieces never overlap: a plain union repeats each triangle up to lines^2 times and bloats the manifest.
  const outside = side => side.map((l, i) => [...side.slice(0, i).map(p => [...p, 1]), [...l, -1]]);
  const inBs = outside(sideR).flatMap(r => outside(sideL).map(l => [...r, ...l]));
  // vneck {x, top, y}: the opening runs from (±x, top) down to (0, y); it becomes the 'collar' piece, laid above the body in the flat view.
  const sv = vneck ? (vneck.top - vneck.y) / vneck.x : 0, A = [-sv, 1], B = [sv, 1];
  const body = [[[1, ay, -1]], ...inBs.flatMap(inB => vneck ? [[[1, ay, 1], [A, vneck.y, -1], ...inB], [[1, ay, 1], [B, vneck.y, -1], ...inB]]  : [[[1, ay, 1], ...inB]])];
  const rest = [...(vneck ? [{ name: 'neck_inside', cut: [[A, vneck.y, 1], [B, vneck.y, 1]] }] : []), { name: 'body', union: body, ...(robustSleeves ? { robustAxis: true, splitZ: true } : {}) },
    { name: 'sleeve_l', cut: [...sideL.map(l => [...l, 1]), [1, ay, 1]], ...(sideSleeves ? { robustAxis: true, splitX: true } : robustSleeves ? { robustAxis: true, splitZ: true } : {}) }, { name: 'sleeve_r', cut: [...sideR.map(r => [...r, 1]), [1, ay, 1]], ...(sideSleeves ? { robustAxis: true, splitX: true } : robustSleeves ? { robustAxis: true, splitZ: true } : {}) }, ...(trims?.buttons ? [{ name: 'buttons', tag: 'buttons' }] : []), ...(trims?.pocket ? [{ name: 'pocket', tag: 'pocket' }] : [])];
  return {
    id: `vfrb.${name}-meshy.pilot01`, dir: `${name}-meshy-pilot01`, glb: `${name}-meshy-pilot01.glb`, dropSpecks: true, shade: true, derive: { rest, ...(trims ? { trims } : {}), ...(collar ? { outline: { name: 'collar', from: 'body', ...collar } } : {}) },
    layout: { sleeve_l: { out }, sleeve_r: { out }, ...(collar ? { collar: { up: 'clear' } } : {}), ...(vneck ? { neck_inside: { up: 0.34 } } : {}) },
    parts: Object.fromEntries([...(collar ? [{ name: 'collar' }] : []), ...rest].map(r => [r.name, r.tag ? { kind: 'surface', views: ['front'] } : robustSleeves && (r.name.startsWith('sleeve') || r.name === 'body') ? { ...P, robustAxis: true, splitByUv: true, ...(sideSleeves && r.name.startsWith('sleeve') ? { project: 'side', views: ['front'] } : {}) } : P])),
  };
}
// Coverall = meshyTop (sleeves, collar) with the body cut at the crotch and a leg pair below it; crotchY is the silhouette crotch height.
function coverall({ crotchY = -0.165, ay = 0.02, armhole = [[0.02, 0.245], [0.3, 0.215], [0.55, 0.225], [0.79, 0.285]] } = {}) {
  const g = meshyTop('lab-coverall', { robustSleeves: true, sideSleeves: true, ay, armhole, out: 0.2, collar: { front: [[0, 0.745], [0.131, 0.782], [0.1, 0.91]], back: 0.89 } }), P = { kind: 'tube', views: ['front', 'back'] };
  g.derive.rest.find(r => r.name === 'body').union.forEach(c => c.push([1, crotchY, 1]));
  g.derive.rest.push({ name: 'leg_l', xSign: -1, xAt: 0.006, cut: [[1, crotchY, -1]] }, { name: 'leg_r', xSign: 1, xAt: 0.006, cut: [[1, crotchY, -1]] });
  g.parts.leg_l = P; g.parts.leg_r = P; g.layout.leg_l = { out: 0.08 }; g.layout.leg_r = { out: 0.08 };
  return g;
}
const SOFT = { gain: 0.55, blur: 11 };
const GARMENTS = {
  'pants-straight': {
    id: 'vfrb.pants-straight.pilot01', dir: 'pants-straight-pilot01', glb: 'pants-straight-pilot01.glb',
    parts: {
      leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] },
      side_pockets: { kind: 'surface', views: ['front'] }, fly: { kind: 'surface', views: ['front'] }, back_pockets: { kind: 'surface', views: ['back'] },
    },
  },
  'pants-jogger': {
    id: 'vfrb.pants-jogger.pilot01', dir: 'pants-jogger-pilot01', glb: 'pants-jogger-pilot01.glb',
    parts: {
      leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] },
      cuffs: { kind: 'tube', views: ['front', 'back'] }, side_pockets: { kind: 'surface', views: ['front'] }, drawstring: { kind: 'surface', views: ['front'] },
    },
  },
  // Single-mesh source (Meshy export): split by plane into approximate parts first, see derive-single-mesh.mjs.
  'pants-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.pants-meshy.pilot01', dir: 'pants-meshy-pilot01', glb: 'pants-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1 }, { name: 'leg_r', xSign: 1 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'jogger-meshy': {
    layout: { waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.jogger-meshy.pilot01', dir: 'jogger-meshy-pilot01', glb: 'jogger-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1, cut: [[1, -0.82, 1]] }, { name: 'leg_r', xSign: 1, cut: [[1, -0.82, 1]] }, { name: 'cuffs', union: [[[0, 0, -1], [1, -0.82, -1]], [[0, 0, 1], [1, -0.82, -1]]] }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] }, cuffs: { kind: 'tube', views: ['front', 'back'] } },
  },
  'slacks-male-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.slacks-male-meshy.pilot01', dir: 'slacks-male-meshy-pilot01', glb: 'slacks-male-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1 }, { name: 'leg_r', xSign: 1 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'shorts-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.shorts-meshy.pilot01', dir: 'shorts-meshy-pilot01', glb: 'shorts-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.1 }, rest: [{ name: 'leg_l', xSign: -1 }, { name: 'leg_r', xSign: 1 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'pantsuit-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.pantsuit-meshy.pilot01', dir: 'pantsuit-meshy-pilot01', glb: 'pantsuit-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1, xAt: 0.025 }, { name: 'leg_r', xSign: 1, xAt: 0.025 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'creased-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.creased-meshy.pilot01', dir: 'creased-meshy-pilot01', glb: 'creased-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1 }, { name: 'leg_r', xSign: 1 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'pencil-skirt-meshy': {
    layout: { waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.pencil-skirt-meshy.pilot01', dir: 'pencil-skirt-meshy-pilot01', glb: 'pencil-skirt-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.1 }, rest: [{ name: 'skirt_body' }] },
    parts: { skirt_body: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'skirt-school-meshy': {
    layout: { waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.skirt-school-meshy.pilot01', dir: 'skirt-school-meshy-pilot01', glb: 'skirt-school-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.1 }, rest: [{ name: 'skirt_body' }] },
    parts: { skirt_body: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'scrub-top-women-meshy': meshyTop('scrub-top-women', { robustSleeves: true, sideSleeves: true, ay: 0.09, armhole: [[0.09, 0.31], [0.17, 0.315], [0.3, 0.327], [0.42, 0.357], [0.57, 0.41]], vneck: { x: 0.17, top: 0.68, y: 0.4 } }),
  'blazer-long-meshy': meshyTop('blazer-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.524], [-0.5, 0.46], [-0.2, 0.418], [0.05, 0.388], [0.3, 0.385], [0.7, 0.43]], out: 0.15 }),
  'collarless-blazer-long-meshy': meshyTop('collarless-blazer-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.525], [0, 0.39], [0.75, 0.43]], out: 0.15 }),
  'lab-coat-long-meshy': meshyTop('lab-coat-long', { robustSleeves: true, sideSleeves: true, ay: -0.45, armhole: [[-0.45, 0.377], [0, 0.357], [0.4, 0.35], [0.75, 0.375]], out: 0.15 }),
  'scrub-top-men-meshy': meshyTop('scrub-top-men', { robustSleeves: true, sideSleeves: true, ay: 0.05, armhole: [[0.05, 0.378], [0.25, 0.385], [0.62, 0.42]], vneck: { x: 0.18, top: 0.71, y: 0.42 } }),
  'polo-meshy': meshyTop('polo', { robustSleeves: true, sideSleeves: true, ax: 0.43, ay: 0.04, k: 0.19, collar: { front: [[0, 0.672], [0.207, 0.645], [0.245, 0.825]], back: 0.848 } }),
  'polo-male-meshy': meshyTop('polo-male', { robustSleeves: true, sideSleeves: true, ax: 0.45, ay: 0.07, k: 0.25, collar: { front: [[0, 0.8], [0.235, 0.698], [0.228, 0.84]], back: 0.85 } }),
  'polo-female-meshy': meshyTop('polo-female', { robustSleeves: true, sideSleeves: true, ax: 0.44, ay: 0.11, k: 0.10, collar: { front: [[0, 0.668], [0.148, 0.582], [0.2, 0.695], [0.24, 0.81]], back: 0.815 } }),
  'polo-female-long-meshy': meshyTop('polo-female-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.584], [-0.2, 0.43], [0.2, 0.437], [0.4, 0.46], [0.6, 0.5], [0.75, 0.54]], out: 0.15, collar: { front: [[0, 0.705], [0.07, 0.7], [0.212, 0.6], [0.255, 0.69], [0.302, 0.805]], back: 0.825 } }),
  'polo-male-long-meshy': meshyTop('polo-male-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.64], [-0.4, 0.51], [0, 0.48], [0.2, 0.475], [0.4, 0.515], [0.69, 0.6]], out: 0.15, collar: { front: [[0, 0.7], [0.03, 0.69], [0.18, 0.61], [0.235, 0.69], [0.285, 0.815]], back: 0.85 } }),
  'polo-unisex-long-meshy': meshyTop('polo-unisex-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.6], [-0.4, 0.5], [0, 0.455], [0.23, 0.45], [0.4, 0.495], [0.7, 0.59]], out: 0.15, collar: { front: [[0, 0.73], [0.08, 0.73], [0.215, 0.66], [0.245, 0.74], [0.25, 0.84]], back: 0.87 } }),
  'buttondown-unisex-short-meshy': meshyTop('buttondown-unisex-short', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.62], [0, 0.52], [0.2, 0.51], [0.4, 0.52], [0.65, 0.6]], out: 0.15, collar: { front: [[0, 0.67], [0.08, 0.68], [0.255, 0.57], [0.275, 0.66], [0.23, 0.815]], back: 0.84 } }),
  'buttondown-unisex-long-meshy': meshyTop('buttondown-unisex-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.5], [-0.3, 0.432], [0.2, 0.432], [0.4, 0.475], [0.71, 0.58]], out: 0.15, collar: { front: [[0, 0.8], [0.06, 0.79], [0.15, 0.69], [0.22, 0.78], [0.23, 0.84]], back: 0.85 } }),
  'buttondown-female-short-meshy': meshyTop('buttondown-female-short', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.75], [0.07, 0.46], [0.4, 0.475], [0.74, 0.505]], out: 0.15, collar: { front: [[0, 0.69], [0.03, 0.68], [0.175, 0.565], [0.235, 0.7], [0.29, 0.83]], back: 0.86 } }),
  'mandarin-blouse-short-meshy': meshyTop('mandarin-blouse-short', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.75], [0.2, 0.5], [0.4, 0.545], [0.66, 0.63]], out: 0.15, collar: { front: [[0, 0.67], [0.06, 0.7], [0.18, 0.76], [0.235, 0.82]], back: 0.86 } }),
  'mandarin-blouse-long-meshy': meshyTop('mandarin-blouse-long', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.62], [-0.68, 0.49], [-0.2, 0.36], [0.1, 0.38], [0.4, 0.44], [0.71, 0.525]], out: 0.15, collar: { front: [[0, 0.71], [0.07, 0.73], [0.17, 0.775], [0.215, 0.83]], back: 0.865 } }),
  // 2026-12-29 owner-generated models (Meshy image-to-3D, decimated to ~50k triangles, planar UVs added by add-uv.mjs).
  'open-front-blazer-meshy': { ...meshyTop('open-front-blazer', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.53], [-0.1, 0.39], [0.2, 0.385], [0.7, 0.43]], out: 0.15, collar: { front: [[0, -0.34], [0.07, -0.22], [0.18, 0.12], [0.29, 0.45], [0.31, 0.74], [0.27, 0.9]], back: 0.86 } }), soft: SOFT },
  'vneck-jacket-meshy': meshyTop('vneck-jacket', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.66], [-0.5, 0.515], [-0.18, 0.422], [0.06, 0.398], [0.35, 0.405], [0.7, 0.46]], out: 0.15 }),
  'tunic-blouse-meshy': meshyTop('tunic-blouse', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.65], [0.2, 0.355], [0.3, 0.368], [0.5, 0.4], [0.68, 0.45]], out: 0.15, collar: { front: [[0, 0.79], [0.09, 0.8], [0.18, 0.85], [0.21, 0.9]], back: 0.87 } }),
  'wrap-tunic-meshy': meshyTop('wrap-tunic', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.95], [0.38, 0.3], [0.5, 0.305], [0.65, 0.33], [0.85, 0.38]], out: 0.15, collar: { front: [[0, 0.71], [0.07, 0.74], [0.14, 0.82], [0.17, 0.88]], back: 0.89 } }),
  'roundneck-short-male-meshy': meshyTop('roundneck-short-male', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.75], [0.14, 0.48], [0.4, 0.485], [0.74, 0.53]], out: 0.15, collar: { front: [[0, 0.79], [0.1, 0.805], [0.19, 0.86], [0.23, 0.93]], back: 0.9 } }),
  'keyhole-dress-meshy': { ...meshyTop('keyhole-dress', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.95], [0.3, 0.292], [0.5, 0.305], [0.7, 0.33], [0.86, 0.36]], out: 0.15 }), soft: SOFT },
  'shift-dress-belted-meshy': { ...meshyTop('shift-dress-belted', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.6], [0.45, 0.268], [0.6, 0.27], [0.75, 0.283], [0.92, 0.315]], out: 0.15 }), soft: SOFT },
  'notch-sheath-dress-meshy': { ...meshyTop('notch-sheath-dress', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.95], [0.2, 0.285], [0.45, 0.292], [0.65, 0.322], [0.88, 0.4]], out: 0.15 }), soft: SOFT },
  // 2026-12-31 owner-generated models; the double-breasted blazer is the jacket half of the VFRB set mesh, cut at its hem.
  'utility-shirt-meshy': meshyTop('utility-shirt', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.455], [-0.3, 0.425], [0.2, 0.42], [0.4, 0.46], [0.7, 0.55]], out: 0.15, collar: { front: [[0, 0.81], [0.07, 0.77], [0.22, 0.66], [0.235, 0.8], [0.19, 0.9]], back: 0.88 } }),
  'scarf-blouse-meshy': meshyTop('scarf-blouse', { robustSleeves: true, ay: 0.12, armhole: [[0.12, 0.515], [0.45, 0.455], [0.75, 0.49]], out: 0.15 }),
  'db-blazer-meshy': { ...meshyTop('db-blazer', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.515], [-0.2, 0.415], [0.2, 0.38], [0.45, 0.39], [0.72, 0.45]], out: 0.15 }), soft: SOFT },
  'keyhole-blouse-meshy': meshyTop('keyhole-blouse', { robustSleeves: true, ay: 0.25, armhole: [[0.25, 0.49], [0.5, 0.425], [0.82, 0.47]], out: 0.15 }),
  'vest-blouse-meshy': meshyTop('vest-blouse', { robustSleeves: true, ay: 0.1, armhole: [[0.1, 0.545], [0.42, 0.505], [0.72, 0.57]], out: 0.15 }),
  'slim-trousers-meshy': {
    layout: { leg_l: { out: 0.08 }, leg_r: { out: 0.08 }, waistband: { up: 0.14 } },
    shade: true, id: 'vfrb.slim-trousers-meshy.pilot01', dir: 'slim-trousers-meshy-pilot01', glb: 'slim-trousers-meshy-pilot01.glb',
    derive: { band: { name: 'waistband', top: 0.07 }, rest: [{ name: 'leg_l', xSign: -1 }, { name: 'leg_r', xSign: 1 }] },
    parts: { leg_l: { kind: 'tube', views: ['front', 'back'] }, leg_r: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
  'mandarin-short-female-meshy': meshyTop('mandarin-short-female', { robustSleeves: true, sideSleeves: true, ax: 0.27, ay: 0.02, k: 0.2, collar: { front: [[0, 0.448], [0.04, 0.47], [0.128, 0.54], [0.14, 0.562]], back: 0.555 } }),
  'dress-bir-meshy': meshyTop('dress-bir', { robustSleeves: true, sideSleeves: true, ax: 0.3, ay: 0.35, k: 0 }),
  'dress-maternity-meshy': meshyTop('dress-maternity', { robustSleeves: true, sideSleeves: true, ax: 0.35, ay: 0.02, k: 0 }),
  'barong-long-male-meshy': meshyTop('barong-long-male', { robustSleeves: true, sideSleeves: true, ax: 0.5, ay: -0.95, k: -0.05, out: 0.12, collar: { front: [[0, 0.765], [0.09, 0.655], [0.205, 0.808]], back: 0.856 } }),
  'barong-male-meshy': meshyTop('barong-male', { robustSleeves: true, sideSleeves: true, ax: 0.5, ay: -0.1, k: 0.2, out: 0.12, collar: { front: [[0, 0.673], [0.1, 0.553], [0.17, 0.672], [0.217, 0.775], [0.22, 0.81]], back: 0.845 }, trims: { buttons: { xMax: 0.05 } } }),
  'twotone-male-meshy': meshyTop('twotone-male', { robustSleeves: true, sideSleeves: true, ax: 0.46, ay: -0.12, k: 0.1, collar: { front: [[0, 0.74], [0.158, 0.62], [0.235, 0.795]], back: 0.815 } }),
  'jack-male-meshy': meshyTop('jack-male', { robustSleeves: true, sideSleeves: true, ax: 0.46, ay: -0.12, k: 0.1, collar: { front: [[0, 0.8], [0.245, 0.598], [0.24, 0.845]], back: 0.845 } }),
  'asymblouse-female-meshy': meshyTop('asymblouse-female', { robustSleeves: true, sideSleeves: true, ax: 0.46, ay: -0.12, k: 0.1 }),
  'notchjacket-female-meshy': meshyTop('notchjacket-female', { robustSleeves: true, sideSleeves: true, ax: 0.46, ay: -0.2, k: 0.1, collar: { front: [[0, 0.41], [0.258, 0.55], [0.218, 0.625], [0.368, 0.607], [0.342, 0.74], [0.3, 0.812]], back: 0.815 } }),
  'peplum-female-meshy': meshyTop('peplum-female', { robustSleeves: true, sideSleeves: true, ax: 0.46, ay: -0.12, k: 0.1 }),
  'mandarin-long-male-meshy': meshyTop('mandarin-long-male', { robustSleeves: true, sideSleeves: true, ay: -0.95, armhole: [[-0.95, 0.495], [0, 0.39], [0.75, 0.425]], out: 0.15, collar: { front: [[0, 0.715], [0.11, 0.737], [0.175, 0.785], [0.205, 0.845]], back: 0.856 } }),
  'mandarin-short-male-meshy': meshyTop('mandarin-short-male', { robustSleeves: true, sideSleeves: true, ax: 0.5, ay: -0.1, k: 0.2, out: 0.12, collar: { front: [[0, 0.675], [0.1, 0.72], [0.2, 0.81], [0.237, 0.88]], back: 0.883 }, trims: { buttons: {} } }),
  'roundneck-long-meshy': meshyTop('roundneck-long', { robustSleeves: true, sideSleeves: true, ax: 0.5, ay: -0.95, k: -0.05, out: 0.15 }),
  // Garment-only Lab Coverall: arms hang beside the torso (vertical armhole), legs split at the crotch.
  'lab-coverall-meshy': coverall(),
  'roundneck-short-female-meshy': meshyTop('roundneck-short-female', { robustSleeves: true, sideSleeves: true, ax: 0.20, ay: 0.03, k: 0.30, out: 0.15 }),
  'buttondown-long-female-meshy': meshyTop('buttondown-long-female', { robustSleeves: true, sideSleeves: true, ay: -0.45, armhole: [[-0.45, 0.28], [-0.3, 0.237], [-0.1, 0.18], [0.08, 0.18], [0.2, 0.2], [0.31, 0.236]], out: 0.3, collar: { front: [[0, 0.284], [0.103, 0.248], [0.116, 0.33], [0.102, 0.372]], back: 0.362 } }),
  'blouse-meshy': meshyTop('blouse', { robustSleeves: true, sideSleeves: true, ax: 0.45, ay: 0.05, k: 0.2 }),
  'collarless-blazer-meshy': meshyTop('collarless-blazer', { robustSleeves: true, sideSleeves: true, ax: 0.465, ay: 0, k: 0.2, out: 0.12 }),
  'skirt-pencil': {
    id: 'vfrb.skirt-pencil.pilot01', dir: 'skirt-pencil-pilot01', glb: 'skirt-pencil-pilot01.glb',
    parts: { skirt_body: { kind: 'tube', views: ['front', 'back'] }, waistband: { kind: 'tube', views: ['front', 'back'] } },
  },
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = v => Math.hypot(v[0], v[1], v[2]);
const vtx = (p, i) => [p.position[i * 3], p.position[i * 3 + 1], p.position[i * 3 + 2]];


// Fraction of a part's triangles whose normal points away from the part's own centre line: ~1 right way out, ~0 inside out, ~0.5 double wall.
function outwardShare(p) {
  const axis = axisTable(p); let out = 0, n = 0;
  for (let t = 0; t < p.index.length / 3; t++) {
    const ids = [p.index[t * 3], p.index[t * 3 + 1], p.index[t * 3 + 2]], c = [0, 1, 2].map(k => ids.reduce((s, i) => s + p.position[i * 3 + k], 0) / 3), nr = [0, 1, 2].map(k => ids.reduce((s, i) => s + p.normal[i * 3 + k], 0)), [ax, az] = axis(c[1]);
    if ((c[0] - ax) * nr[0] + (c[2] - az) * nr[2] > 0) out++; n++;
  }
  return out / n;
}

// A part whose triangles all point inward is a mirrored copy built without flipping: reverse winding and normals so every part faces outward.
export function repairInsideOut(parts, spec) {
  const fixed = [];
  const out = parts.map(p => {
    if (spec.parts[p.name]?.kind !== 'tube' || outwardShare(p) > 0.1) return p;
    fixed.push(p.name);
    const index = Uint32Array.from(p.index); for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]];
    return { ...p, index, normal: p.normal.map(v => -v) };
  });
  return { parts: out, fixed };
}

function allTriangles(p) {
  const out = [];
  for (let t = 0; t < p.index.length / 3; t++) { const ids = [p.index[t * 3], p.index[t * 3 + 1], p.index[t * 3 + 2]]; out.push({ ids, P: ids.map(i => vtx(p, i)) }); }
  return out;
}

function selectTriangles(p, spec, view) {
  const axis = spec.kind === 'tube' ? (spec.robustAxis ? axisTableRobust(p) : axisTable(p)) : null, out = [];
  let area3 = 0, areaXY = 0, grazing = 0;
  for (let t = 0; t < p.index.length / 3; t++) {
    const ids = [p.index[t * 3], p.index[t * 3 + 1], p.index[t * 3 + 2]], P = ids.map(i => vtx(p, i));
    const a2 = len(cross(sub(P[1], P[0]), sub(P[2], P[0])));
    if (a2 < 1e-12) continue; // zero-area face: covers nothing
    const nrm = [0, 1, 2].map(k => ids.reduce((s, i) => s + p.normal[i * 3 + k], 0));
    const c = [0, 1, 2].map(k => (P[0][k] + P[1][k] + P[2][k]) / 3);
    if (axis) {
      const [ax, az] = axis(c[1]), outward = (c[0] - ax) * nrm[0] + (c[2] - az) * nrm[2] > 0, u = spec.splitByUv ? ids.reduce((q, i) => q + p.uv[i * 2], 0) / 3 : 0, side = spec.splitByUv ? (view === 'front' ? u < 0.5 : u >= 0.5) : view === 'front' ? c[2] > az : c[2] < az;
      if (!outward || !side) continue;
    } else if (view === 'front' ? c[2] <= 0 : c[2] >= 0) continue; // a patch belongs to the side of the garment it sits on
    out.push({ ids, P });
    area3 += a2 / 2; areaXY += Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) / 2;
    if (Math.abs(nrm[2]) / (len(nrm) || 1) < 0.2) grazing++;
  }
  return { tris: out, projectedAreaRatio: area3 ? areaXY / area3 : 0, grazingPct: out.length ? (grazing / out.length) * 100 : 0 };
}

// Outline of a triangle set projected to the panel: rasterise the triangles, fill enclosed gaps, trace the outer boundary of the mask.
// Used for the SVG only; the 2D-to-3D mapping always uses the exact triangles. 1 px = 1/PX_PER_UNIT panel units, flattened by simplify().
const PX_PER_UNIT = 1500, SLEEVE_CLOSE = 0.06; // panel units
// Morphological closing (grow r px, then shrink r px): fills notches and slits narrower than 2r, leaves the outer boundary in place.
export function closeMask(m, W, H, r) {
  const step = (src, v) => src.map((c, i) => (c === v || (i % W && src[i - 1] === v) || (i % W < W - 1 && src[i + 1] === v) || src[i - W] === v || src[i + W] === v ? v : c));
  for (let i = 0; i < r; i++) m = step(m, 1);
  for (let i = 0; i < r; i++) m = step(m, 0);
  return m;
}
function silhouetteLoops(tris, mapXY, close = 0) {
  const T = tris.map(({ P }) => P.map(mapXY)), r = Math.round(close * PX_PER_UNIT), pad = r + 2;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const t of T) for (const [x, y] of t) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const W = Math.ceil((x1 - x0) * PX_PER_UNIT) + 2 * pad, H = Math.ceil((y1 - y0) * PX_PER_UNIT) + 2 * pad, px = ([x, y]) => [(x - x0) * PX_PER_UNIT + pad, (y1 - y) * PX_PER_UNIT + pad];
  let m = new Uint8Array(W * H);
  for (const t of T) {
    const [a, b, c] = t.map(px), d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
      const qx = x + 0.5, qy = y + 0.5, l1 = ((b[1] - c[1]) * (qx - c[0]) + (c[0] - b[0]) * (qy - c[1])) / d, l2 = ((c[1] - a[1]) * (qx - c[0]) + (a[0] - c[0]) * (qy - c[1])) / d, l3 = 1 - l1 - l2;
      if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9) m[y * W + x] = 1;
    }
  }
  if (r) m = closeMask(m, W, H, r);
  // fill every gap the outside cannot reach, so the outline has no holes
  const out = new Uint8Array(W * H), stack = [0];
  out[0] = 1;
  while (stack.length) { const i = stack.pop(), x = i % W, y = (i - x) / W; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!out[j] && !m[j]) { out[j] = 1; stack.push(j); } } }
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !out[y * W + x];
  const next = new Map(), V = W + 1, id = (x, y) => y * V + x;
  const link = (ax, ay, bx, by) => { const k = id(ax, ay); (next.get(k) ?? next.set(k, []).get(k)).push(id(bx, by)); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
    if (!on(x, y - 1)) link(x, y, x + 1, y);
    if (!on(x + 1, y)) link(x + 1, y, x + 1, y + 1);
    if (!on(x, y + 1)) link(x + 1, y + 1, x, y + 1);
    if (!on(x - 1, y)) link(x, y + 1, x, y);
  }
  const loops = [];
  for (const [start] of [...next.entries()].sort((a, b) => a[0] - b[0])) {
    while (next.get(start)?.length) {
      const pts = []; let cur = start;
      do { pts.push(cur); const outs = next.get(cur); cur = outs.shift(); } while (cur !== start && next.get(cur)?.length);
      if (cur !== start) continue;
      loops.push(pts.map(v => [x0 + ((v % V) - pad) / PX_PER_UNIT, y1 - (Math.floor(v / V) - pad) / PX_PER_UNIT]));
    }
  }
  return loops;
}

const ringArea = r => r.reduce((s, [x, y], i) => { const [u, v] = r[(i + 1) % r.length]; return s + x * v - u * y; }, 0) / 2;
function simplify(loop, tol) {
  const d = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const far = loop.reduce((m, p, i) => (Math.hypot(p[0] - loop[0][0], p[1] - loop[0][1]) > Math.hypot(loop[m][0] - loop[0][0], loop[m][1] - loop[0][1]) ? i : m), 0);
  const keep = new Set([0, far]), stack = [[0, far], [far, loop.length]];
  while (stack.length) {
    const [a, b] = stack.pop(); let worst = -1, w = tol;
    for (let i = a + 1; i < b; i++) { const di = d(loop[i], loop[a], loop[b % loop.length]); if (di > w) { w = di; worst = i; } }
    if (worst > 0) { keep.add(worst); stack.push([a, worst], [worst, b]); }
  }
  return [...keep].sort((x, y) => x - y).map(i => loop[i]);
}

// Minimal binary glTF writer (no Draco, no extensions) so the processed asset loads without a decoder download. Deterministic bytes.
export function writeGlb(parts, srcJson) {
  const chunks = [], bufferViews = [], accessors = [], meshes = [], nodes = []; let off = 0;
  const add = (ta, target) => { const buf = Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength); bufferViews.push({ buffer: 0, byteOffset: off, byteLength: buf.length, target }); chunks.push(buf); off += buf.length; const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; } return bufferViews.length - 1; };
  const matIndex = name => Math.max(0, (srcJson.materials ?? []).findIndex(m => m.name === name));
  parts.forEach((p, i) => {
    const nv = p.position.length / 3, lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < nv; v++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p.position[v * 3 + k]); hi[k] = Math.max(hi[k], p.position[v * 3 + k]); }
    const wide = nv > 65535, idx = wide ? Uint32Array.from(p.index) : Uint16Array.from(p.index);
    accessors.push({ bufferView: add(Float32Array.from(p.position), 34962), componentType: 5126, count: nv, type: 'VEC3', min: lo, max: hi });
    accessors.push({ bufferView: add(Float32Array.from(p.normal), 34962), componentType: 5126, count: nv, type: 'VEC3' });
    accessors.push({ bufferView: add(Float32Array.from(p.uv), 34962), componentType: 5126, count: nv, type: 'VEC2' });
    accessors.push({ bufferView: add(idx, 34963), componentType: wide ? 5125 : 5123, count: idx.length, type: 'SCALAR' });
    const a = accessors.length - 4;
    meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: a, NORMAL: a + 1, TEXCOORD_0: a + 2 }, indices: a + 3, material: matIndex(p.material), mode: 4 }] });
    nodes.push({ name: p.name, mesh: i });
  });
  const json = Buffer.from(JSON.stringify({ asset: { version: '2.0', generator: 'vfrb tools/bake/bake-asset.mjs' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: srcJson.materials ?? [], accessors, bufferViews, buffers: [{ byteLength: off }] }));
  const jp = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 0x20)]), bin = Buffer.concat(chunks), total = 12 + 8 + jp.length + 8 + bin.length, head = Buffer.alloc(12);
  head.write('glTF', 0, 'latin1'); head.writeUInt32LE(2, 4); head.writeUInt32LE(total, 8);
  const ch = (n, t) => { const h = Buffer.alloc(8); h.writeUInt32LE(n, 0); h.write(t, 4, 'latin1'); return h; };
  return Buffer.concat([head, ch(jp.length, 'JSON'), jp, ch(bin.length, 'BIN\0'), bin]);
}

export async function bake(name, glbFile, spec = null) {
  let g = spec ?? GARMENTS[name]; if (!g) throw new Error(`unknown garment ${name}`);
  if (process.env.VFRB_EXPLODED !== "1" && g.layout) { // assembled flat view: pieces sit where they are sewn, each parted by a thin seam gap so the cuts are visible
    const f = +(process.env.VFRB_SEAM ?? 0.18);
    g = { ...g, layout: Object.fromEntries(Object.entries(g.layout).map(([n, l]) => [n, Object.fromEntries(Object.entries(l).map(([k, v]) => [k, typeof v === 'number' ? +(v * f).toFixed(4) : v]))])) };
    if (!f) { const { layout, ...rest } = g; g = rest; }
  }
  const srcSha = sha(fs.readFileSync(glbFile)), { json: srcJson, parts: srcParts, derived } = g.derive ? await deriveParts(glbFile, g.derive) : await readGarmentGlb(glbFile);
  const { parts, fixed } = repairInsideOut(srcParts, g), bytes = writeGlb(parts, srcJson), glbSha = sha(bytes);
  if (g.layout?.collar?.up === 'clear') { // lift the collar just far enough to clear the body below it in the flat view
    const col = parts.find(p => p.name === 'collar').position, body = parts.find(p => p.name === 'body').position;
    let xm = 0, low = Infinity, top = -Infinity; for (let i = 0; i < col.length; i += 3) { xm = Math.max(xm, Math.abs(col[i])); low = Math.min(low, col[i + 1]); }
    for (let i = 0; i < body.length; i += 3) if (Math.abs(body[i]) <= xm) top = Math.max(top, body[i + 1]);
    g = { ...g, layout: { ...g.layout, collar: { up: +Math.max(0.04, top - low + 0.04).toFixed(4) } } };
  }
  const panels = [], shadeTris = { front: [], back: [] }, svgPaths = { front: [], back: [] }, mapXY = view => P => [view === 'front' ? -P[0] : P[0], P[1]]; // front panel is the mirror image of the garment seen from outside
  for (const [node, spec] of Object.entries(g.parts)) {
    const p = parts.find(x => x.name === node); if (!p) throw new Error(`${node} is not in the GLB`);
    if (!p.uv || !p.normal) throw new Error(`${node} needs UVs and normals`);
    for (const view of spec.views) {
      const { tris, projectedAreaRatio, grazingPct } = selectTriangles(p, spec, view), L = g.layout?.[node], base = mapXY(view);
      // layout moves a piece apart in the flat view only (out = away from the centre line, up = above the body); each triangle keeps its own xy-to-uv map, so 3D is unchanged
      const cx = p.position.filter((_, i) => i % 3 === 0).reduce((t, v) => t + v, 0) / (p.position.length / 3), sg = Math.sign(cx) || 1, cz0 = p.position.filter((_, i) => i % 3 === 2).reduce((t, v) => t + v, 0) / (p.position.length / 3), side = spec.project === 'side';
      // a side-view sleeve is as wide as the arm is deep, so lay it beside the body: its inner edge clears the widest body point in its height range by a seam gap
      let ox = cx + sg * (L?.out ?? 0);
      if (side) {
        let yl = Infinity, yh = -Infinity, zl = Infinity, zh = -Infinity; for (let i = 0; i < p.position.length; i += 3) { yl = Math.min(yl, p.position[i + 1]); yh = Math.max(yh, p.position[i + 1]); zl = Math.min(zl, p.position[i + 2]); zh = Math.max(zh, p.position[i + 2]); } const half = (zh - zl) / 2, bp = parts.find(x => x.name === 'body'); let edge = 0;
        if (bp) for (let i = 0; i < bp.position.length; i += 3) if (bp.position[i + 1] >= yl && bp.position[i + 1] <= yh) edge = Math.max(edge, Math.abs(bp.position[i]));
        ox = sg * Math.max(Math.abs(ox), edge + half + 0.03 * (1 + (L?.out ?? 0)));
      }
      // project 'side' (sleeves): the panel is the sleeve seen from its own side, front = outer face, back = inner face; the garment front edge points to the body centre.
      const m = side ? P => [view === 'front' ? -ox + sg * (P[2] - cz0) : ox - sg * (P[2] - cz0), P[1] + (L?.up ?? 0)] : P => base([P[0] + sg * (L?.out ?? 0), P[1] + (L?.up ?? 0), P[2]]);
      if (!tris.length) throw new Error(`${node}.${view} selects no triangles`);
      if (g.shade) for (const t of tris.map(({ ids, P }) => ({ xy: P.map(q => m(q)), z: P.map(q => (side ? (view === 'front' ? sg * q[0] : -sg * q[0]) : view === 'front' ? q[2] : -q[2])),
        n: ids.map(i => { const [nx, ny, nz] = vtx({ position: p.normal }, i); return side ? (view === 'front' ? [sg * nz, ny, sg * nx] : [-sg * nz, ny, -sg * nx]) : view === 'front' ? [nx, ny, nz] : [-nx, ny, -nz]; }) }))) shadeTris[view].push(t); // loop, not spread: large pieces overflow the call stack
      const xy = tris.map(({ ids, P }) => ids.map((_, k) => m(P[k]).map(r5))), uv = tris.map(({ ids }) => ids.map(i => [r6(p.uv[i * 2]), r6(p.uv[i * 2 + 1])]));
      const outlineTris = spec.kind === 'tube' && !side ? allTriangles(p) : tris, loops = silhouetteLoops(outlineTris, m, side ? SLEEVE_CLOSE : 0).filter(l => l.length >= 3 && Math.abs(ringArea(l)) > 2e-5).map(l => simplify(l, 0.0007));
      // dropSpecks: a plane cut can leave tiny stray loops; keep only loops of at least 2% of the largest (opt-in, so older assets keep their hashes)
      if (g.dropSpecks) { const big = Math.max(...loops.map(l => Math.abs(ringArea(l)))); loops.splice(0, loops.length, ...loops.filter(l => Math.abs(ringArea(l)) >= 0.02 * big)); }
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const t of xy) for (const [x, y] of t) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      panels.push({ id: `${node}.${view}`, part: node, view, material: p.material ?? node, tri_count: tris.length, outline: (loops.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0] ?? []).map(([x, y]) => [r5(x), r5(-y)]),
        loops: loops.length, bbox_mu: [r5(x0), r5(y0), r5(x1), r5(y1)], affine_xy_to_uv: null, projected_area_ratio: Number(projectedAreaRatio.toFixed(4)), grazing_pct: Number(grazingPct.toFixed(2)), mesh: { xy, uv } });
      svgPaths[view].push({ id: `${node}.${view}`, node, d: loops.map(l => `M${l.map(([x, y]) => `${x.toFixed(4)},${(-y).toFixed(4)}`).join(' L')} Z`).join(' ') });
    }
  }
  const frames = {};
  for (const view of ['front', 'back']) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of panels) if (p.view === view) for (const t of p.mesh.xy) for (const [x, y] of t) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    // A laid-out garment also frames its outline, which is wider than the viewer-side triangles; older assets keep their recorded frames.
    if (g.layout) for (const p of panels) if (p.view === view) for (const [x, oy] of p.outline) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, -oy); y1 = Math.max(y1, -oy); }
    frames[view] = { x0, x1, y0, y1 };
  }
  const manifest = {
    mapping_version: '1.0.0', master_id: g.id, ...(derived ? { derived: { method: 'plane cuts of one source mesh (tools/bake/derive-single-mesh.mjs)', region_accuracy: 'approximate', ...derived } } : {}), source_sha256: srcSha, processed_glb: g.glb, processed_sha256: glbSha,
    ...(g.layout ? { layout: g.layout } : {}), conventions: { coordinates: 'glTF (Y up, +Z front)', unit: 'model_units_uncalibrated', uv_origin: 'glTF top-left', front_xy: 'x mirrored (xy.x = -x): the garment seen from outside', back_xy: 'xy.x = +x',
      part_names: 'node names are those of the authored GLB; leg_l is the viewer\'s left (-x) in the front view, as in tools/glb-extract/build_authored_garments.py', orientation_confirmed: false },
    notes: ['2D panels are orthographic print/design panels derived from the 3D mesh, NOT factory sewing patterns.',
      'Every panel triangle is a triangle of the GLB. Tubes (legs, waistband): outer wall only, on the viewer side of the per-height centre line, normal facing the viewer. Surface parts (pockets, fly): triangles whose normal faces the viewer.',
      `Processed from the authored GLB (source_sha256): uncompressed glTF with the same nodes, materials and UVs${fixed.length ? `; winding and normals reversed on ${fixed.join(', ')} because every triangle of that part pointed inward` : ''}.`,
      'Source and licence: see docs/glb-register.md; rights are pending until the owner confirms them.'],
    parts: Object.fromEntries(Object.entries(g.parts).map(([node, s]) => [node, { node, material: parts.find(x => x.name === node).material ?? node, expected_views: s.views, panels: s.views.map(v => `${node}.${v}`),
      ...(s.kind === 'tube' ? { panel_eligibility: { rule: 'outer_wall_only', axis: 'vertical; centre line = mean x,z of the part\'s vertices at each height' } } : {}) }])),
    panels: panels.map(({ loops, ...rest }) => rest),
  };
  // Cloudinary's free plan refuses raw files over 10 MB: only an oversized manifest drops to 4 decimals (0.2 px on a 2048 map).
  let manifestText = JSON.stringify(manifest);
  if (Buffer.byteLength(manifestText) > 10 * 1024 * 1024) manifestText = JSON.stringify(manifest, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v));
  const manifestBytes = Buffer.from(manifestText), svg = {};
  for (const view of ['front', 'back']) {
    const f = frames[view], vb = [f.x0, -f.y1, f.x1 - f.x0, f.y1 - f.y0].map(v => v.toFixed(5)).join(' ');
    svg[view] = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}">\n${svgPaths[view].map(p => `<path id="clip-${p.node}-${view}" data-panel="${p.id}" d="${p.d}" fill="#3d5a80" fill-opacity=".35" stroke="#0b3c42" stroke-width=".002"/>`).join('\n')}\n</svg>\n`);
  }
  const shade = g.shade ? { 'shade_front.png': shadePng(shadeTris.front, frames.front, undefined, g.soft), 'shade_back.png': shadePng(shadeTris.back, frames.back, undefined, g.soft) } : {};
  return { files: { [g.glb]: bytes, 'mapping_manifest.json': manifestBytes, 'panels_front.svg': svg.front, 'panels_back.svg': svg.back, ...shade },
    registry: { ...(g.shade ? { shadeSha256: { front: sha(shade['shade_front.png']), back: sha(shade['shade_back.png']) } } : {}), sourceSha256: srcSha, glbSha256: glbSha, fixed, mappingSha256: sha(manifestBytes), panelSvg: { front: sha(svg.front), back: sha(svg.back) }, frames: Object.fromEntries(Object.entries(frames).map(([k, f]) => [k, Object.fromEntries(Object.entries(f).map(([a, b]) => [a, r5(b)]))])) },
    summary: panels.map(p => `${p.id.padEnd(18)} tris ${String(p.tri_count).padStart(6)}  loops ${String(p.loops ?? '').padStart(2)}  areaRatio ${p.projected_area_ratio}  grazing ${p.grazing_pct}%`), dir: g.dir };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [name, glb, ...rest] = process.argv.slice(2), check = rest.includes('--check'), oi = rest.indexOf('--out');
  if (!name || !glb) { console.error('usage: node tools/bake/bake-asset.mjs <garment> <source.glb> [--out DIR] [--check]'); process.exit(2); }
  const r = await bake(name, glb), out = path.resolve(oi >= 0 ? rest[oi + 1] : path.join(ROOT, 'public', 'studio-assets', r.dir));
  r.summary.forEach(l => console.log(l));
  if (check) {
    const bad = Object.entries(r.files).filter(([f, b]) => !fs.existsSync(path.join(out, f)) || sha(fs.readFileSync(path.join(out, f))) !== sha(b));
    console.log(bad.length ? `DRIFT: ${bad.map(x => x[0]).join(', ')}` : 'check: every file on disk equals the regenerated bytes'); process.exit(bad.length ? 1 : 0);
  }
  fs.mkdirSync(out, { recursive: true });
  for (const [f, b] of Object.entries(r.files)) fs.writeFileSync(path.join(out, f), b);
  console.log(JSON.stringify(r.registry, null, 1));
}
