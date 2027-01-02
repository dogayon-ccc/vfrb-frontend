// Splits one un-parted, UV-less garment mesh (e.g. a Meshy export) into named parts the baker can use.
// Pure geometry, deterministic: parts are cut by plane (x sign, height band), normals come from the faces, UVs are a planar front/back layout.
// Regions are APPROXIMATE (a straight plane cut, not a sewn seam). Nothing is invented: every output triangle is a source triangle, or the piece of one on one side of the cut.
import { readGarmentGlb, axisTable, axisTableRobust } from './glbRead.mjs';

const apply = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

// Weld by position, area-weighted face normals, so a mesh with split vertices still shades smoothly.
function smoothNormals(pos, index) {
  const key = i => `${Math.round(pos[i * 3] * 1e5)},${Math.round(pos[i * 3 + 1] * 1e5)},${Math.round(pos[i * 3 + 2] * 1e5)}`, ids = new Map(), acc = [], of = new Int32Array(pos.length / 3);
  for (let i = 0; i < of.length; i++) { const k = key(i); if (!ids.has(k)) { ids.set(k, acc.length); acc.push([0, 0, 0]); } of[i] = ids.get(k); }
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]].map(i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]]);
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let k = 0; k < 3; k++) for (let q = 0; q < 3; q++) acc[of[index[t + k]]][q] += n[q];
  }
  const out = new Float32Array(pos.length);
  for (let i = 0; i < of.length; i++) { const n = acc[of[i]], l = Math.hypot(...n) || 1; for (let q = 0; q < 3; q++) out[i * 3 + q] = n[q] / l; }
  return out;
}

// Signed volume > 0 means the winding points outward.
const volume = (pos, index) => { let v = 0; for (let t = 0; t < index.length; t += 3) { const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3; v += (pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c])) / 6; } return v; };

// Clips a polygon (vertices {p, n}) to the side of an axis plane: keeps coord[axis] >= at when keep > 0, else <= at.
// axis is 0 (x), 1 (y) or [wx, wy] for a slanted plane wx*x + wy*y = at.
function clip(poly, axis, at, keep) {
  const val = v => (Array.isArray(axis) ? axis[0] * v.p[0] + axis[1] * v.p[1] : v.p[axis]), out = [], inside = v => (val(v) - at) * keep >= 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) { const t = (at - val(a)) / (val(b) - val(a)), l = (u, v) => u.map((x, k) => x + (v[k] - x) * t); out.push({ p: l(a.p, b.p), n: l(a.n, b.n) }); }
  }
  return out;
}


// Real button and pocket geometry: Tripo/Meshy meshes model buttons as clusters of tiny triangles. A cluster counts as a button when it is small, near the placket centre line and on the front.
// trims = { buttons?: { f, xMax, zMin, minTris, maxSize, yMax }, pocket?: { box: [x0, x1, y0, y1], zMin, fill?, f } }. pocket takes the fine-detail triangles (welt, flap, stitching) inside the box, or every triangle in it with fill: true. Every tagged triangle is a source triangle; nothing is invented.
function tagTrims(pos, index, soup, trims) {
  const T = index.length / 3, el = (a, b) => Math.hypot(pos[3 * a] - pos[3 * b], pos[3 * a + 1] - pos[3 * b + 1], pos[3 * a + 2] - pos[3 * b + 2]), mx = new Float32Array(T);
  for (let t = 0; t < T; t++) { const [a, b, c] = [index[3 * t], index[3 * t + 1], index[3 * t + 2]]; mx[t] = Math.max(el(a, b), el(b, c), el(a, c)); }
  const med = [...mx].sort((p, q) => p - q)[T >> 1], c3 = t => [0, 1, 2].map(k => index[3 * t + k]), counts = { buttons: 0, pocket: 0 };
  if (trims.buttons) {
    const { f = 0.45, xMax = 0.06, zMin = 0.2, minTris = 12, maxSize = 0.08, yMax = 0.62 } = trims.buttons, small = new Uint8Array(T), vt = new Map(), comp = new Int32Array(T).fill(-1);
    for (let t = 0; t < T; t++) { small[t] = mx[t] < med * f ? 1 : 0; if (small[t]) for (const v of c3(t)) { if (!vt.has(v)) vt.set(v, []); vt.get(v).push(t); } }
    for (let t = 0; t < T; t++) {
      if (!small[t] || comp[t] >= 0) continue;
      const st = [t], tri = []; comp[t] = t;
      while (st.length) { const u = st.pop(); tri.push(u); for (const v of c3(u)) for (const w of vt.get(v)) if (comp[w] < 0) { comp[w] = t; st.push(w); } }
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const u of tri) for (const v of c3(u)) { x0 = Math.min(x0, pos[3 * v]); x1 = Math.max(x1, pos[3 * v]); y0 = Math.min(y0, pos[3 * v + 1]); y1 = Math.max(y1, pos[3 * v + 1]); z0 = Math.min(z0, pos[3 * v + 2]); z1 = Math.max(z1, pos[3 * v + 2]); }
      if (tri.length >= minTris && x1 - x0 <= maxSize && y1 - y0 <= maxSize && Math.abs((x0 + x1) / 2) <= xMax && (z0 + z1) / 2 >= zMin && y1 <= yMax) { for (const u of tri) soup[u].tag = 'buttons'; counts.buttons++; }
    }
  }
  if (trims.pocket) {
    const [x0, x1, y0, y1] = trims.pocket.box, zMin = trims.pocket.zMin ?? 0.1, detail = trims.pocket.fill !== true, f = trims.pocket.f ?? 0.45;
    for (let t = 0; t < T; t++) { if (soup[t].tag || (detail && mx[t] >= med * f)) continue; const v = c3(t), cx = (pos[3 * v[0]] + pos[3 * v[1]] + pos[3 * v[2]]) / 3, cy = (pos[3 * v[0] + 1] + pos[3 * v[1] + 1] + pos[3 * v[2] + 1]) / 3, cz = (pos[3 * v[0] + 2] + pos[3 * v[1] + 2] + pos[3 * v[2] + 2]) / 3; if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 && cz >= zMin) { soup[t].tag = 'pocket'; counts.pocket++; } }
  }
  return counts;
}

// outline = { name, from, front, back }: region `name` is cut out of region `from` along a garment feature read off the source (a collar).
// front = [[x, y], ...] half outline from the centre-front bottom to the top of one side (mirrored by |x|); back = the back seam height.
// Triangles are first split along every outline edge, so the boundary is the outline itself and not a saw-tooth of whole triangles.
export function outlineRegions(soup, { name, from, front, back }, rest) {
  const xm = Math.max(...front.map(p => p[0]));
  let z0 = Infinity, z1 = -Infinity; for (const t of soup) for (const v of t) if (v.p[1] > back && Math.abs(v.p[0]) <= xm) { z0 = Math.min(z0, v.p[2]); z1 = Math.max(z1, v.p[2]); }
  if (z0 === Infinity) throw new Error(`derive: nothing above the ${name} back seam`);
  const zc = (z0 + z1) / 2, lines = [[2, zc], [1, back], [0, 0], [0, xm], [0, -xm]];
  for (let i = 1; i < front.length; i++) { const [[ax, ay], [bx, by]] = [front[i - 1], front[i]], wx = ay - by, wy = bx - ax, at = wx * ax + wy * ay; lines.push([[wx, wy], at], [[-wx, wy], at]); }
  for (const [axis, at] of lines) {
    const next = soup.flatMap(t => [1, -1].flatMap(side => { const q = clip(t, axis, at, side); return q.slice(1, -1).map((_, k) => Object.assign([q[0], q[k + 1], q[k + 2]], t.tag ? { tag: t.tag } : {})); }));
    soup.length = 0; for (const t of next) soup.push(t);
  }
  const poly = [...front, [front.at(-1)[0], 9], [0, 9]];
  const within = (x, y) => poly.reduce((hit, [ax, ay], i) => { const [bx, by] = poly[(i + 1) % poly.length]; return (ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay) ? !hit : hit; }, false);
  const test = (x, y, z) => (z >= zc ? within(Math.abs(x), y) : y >= back && Math.abs(x) <= xm);
  return [{ name, keep: test }, ...rest.map(r => (r.name === from ? { ...r, drop: test } : r))];
}

// xAt: x of the leg split when the source is off-centre (default 0)
// spec: { crop?: fraction, pair?: -1|1, band?: { name, top }, rest: [{ name, xSign?, cut?, union? }] }. band = the top fraction of the height; rest = what is below it.
// A cut is [axis, at, keep] (axis 0 = x, 1 = y, or [wx, wy] for a slanted plane; keep +1 = coordinate >= at, -1 = <= at). cut = all must hold; union = several such lists, any may hold.
export async function deriveParts(file, spec) {
  const { json, parts: src } = await readGarmentGlb(file);
  if (src.length !== 1) throw new Error(`derive: expected one mesh, found ${src.length}`);
  const s = src[0], n = s.position.length / 3, pos = new Float32Array(s.position.length);
  for (let i = 0; i < n; i++) pos.set(apply(s.matrix, s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]), i * 3);
  let index = Uint32Array.from(s.index), flipped = false;
  if (volume(pos, index) < 0) { for (let t = 0; t < index.length; t += 3) [index[t + 1], index[t + 2]] = [index[t + 2], index[t + 1]]; flipped = true; }
  const nrm = smoothNormals(pos, index);
  let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); }
  const soup = [];
  for (let t = 0; t < index.length; t += 3) soup.push([0, 1, 2].map(k => ({ p: [...pos.subarray(index[t + k] * 3, index[t + k] * 3 + 3)], n: [...nrm.subarray(index[t + k] * 3, index[t + k] * 3 + 3)] })));
  // crop: drop the top fraction of the height (e.g. a peplum hem that the source skirt still carries); the band is then measured from the new top.
  if (spec.crop) { const cut = y1 - (y1 - y0) * spec.crop; y1 = cut; const kept = soup.map(t => clip(t, 1, cut, -1)).filter(q => q.length >= 3); soup.length = 0; for (const q of kept) for (let k = 1; k < q.length - 1; k++) soup.push([q[0], q[k], q[k + 1]]); }
  // pair: the source holds two pairs side by side (front view and back view); keep the one on that side of x = 0 and centre it.
  if (spec.pair) {
    const keep = soup.filter(t => Math.sign(t.reduce((a, v) => a + v.p[0], 0)) === spec.pair);
    let lo = Infinity, hi = -Infinity; for (const t of keep) for (const v of t) { lo = Math.min(lo, v.p[0]); hi = Math.max(hi, v.p[0]); }
    const mid = (lo + hi) / 2; for (const t of keep) for (const v of t) v.p[0] -= mid;
    soup.length = 0; soup.push(...keep);
  }
  let trimCounts = null;
  if (spec.trims) { if (spec.crop || spec.pair) throw new Error('derive: trims cannot be combined with crop or pair'); trimCounts = tagTrims(pos, index, soup, spec.trims); }
  const rest = spec.outline ? outlineRegions(soup, spec.outline, spec.rest) : spec.rest;
  const plain = soup.filter(t => !t.tag), cutY = spec.band ? y1 - (y1 - y0) * spec.band.top : -Infinity, regions = [];
  if (spec.band) regions.push({ name: spec.band.name, any: [[[1, cutY, 1]]] });
  for (const r of rest) {
    if (r.tag) { regions.push({ name: r.name, tag: r.tag }); continue; }
    const base = [...(spec.band ? [[1, cutY, -1]] : []), ...(r.xSign ? [[0, r.xAt ?? 0, r.xSign]] : []), ...(r.cut ?? [])];
    regions.push({ name: r.name, any: (r.union ?? [[]]).map(u => [...base, ...u]), ...(r.robustAxis ? { robustAxis: true } : {}), ...(r.splitZ ? { splitZ: true } : {}), ...(r.splitX ? { splitX: true } : {}), ...(r.keep ? { keep: r.keep } : {}), ...(r.drop ? { drop: r.drop } : {}) });
  }
  const parts = [], sourceTris = index.length / 3;
  for (const r of regions) {
    const polys = r.tag ? soup.filter(t => t.tag === r.tag) : r.any.flatMap(conj => plain.map(tri => conj.reduce((p, [axis, at, keep]) => (p.length >= 3 ? clip(p, axis, at, keep) : p), tri)).filter(p => p.length >= 3));
    // keep / drop: centroid tests, so whole source triangles go to exactly one region (a feature such as a collar follows the mesh edges, no clipped slivers).
    const cen = p => [0, 1, 2].map(k => p.reduce((a, v) => a + v.p[k], 0) / p.length);
    const picked = r.tag ? polys : polys.filter(p => (!r.keep || r.keep(...cen(p))) && (!r.drop || !r.drop(...cen(p))));
    if (!picked.length) throw new Error(`derive: ${r.name} has no triangles`);
    let tris = picked.flatMap(p => p.slice(1, -1).map((_, k) => [p[0], p[k + 1], p[k + 2]]));
    // splitZ: cut every triangle on the plane z = the part's mid-range depth, so the front/back panel boundary is one straight line instead of a zig-zag of whole triangles.
    let zc = null;
    if (r.splitZ) {
      const zs = tris.flat().map(v => v.p[2]).sort((a, b) => a - b); zc = (zs[Math.floor(zs.length * 0.05)] + zs[Math.floor(zs.length * 0.95)]) / 2;
      tris = tris.flatMap(t => [1, -1].flatMap(keep => { const q = clip(t, 2, zc, keep); return q.length >= 3 ? q.slice(1, -1).map((_, k) => [q[0], q[k + 1], q[k + 2]]) : []; }));
    }
    // splitX (sleeves): cut on the sleeve's own centre plane x = a + b*y so one half is the outer face (away from the body) and the other the inner face.
    let xl = null;
    if (r.splitX) {
      let y0s = Infinity, y1s = -Infinity; for (const v of tris.flat()) { y0s = Math.min(y0s, v.p[1]); y1s = Math.max(y1s, v.p[1]); } const ax = axisTableRobust({ position: Float32Array.from(tris.flat().flatMap(v => v.p)) }), n = 24, pts = Array.from({ length: n }, (_, i) => { const y = y0s + ((i + 0.5) / n) * (y1s - y0s); return [y, ax(y)[0]]; }), my = pts.reduce((t, q) => t + q[0], 0) / n, mx = pts.reduce((t, q) => t + q[1], 0) / n, b = pts.reduce((t, q) => t + (q[0] - my) * (q[1] - mx), 0) / (pts.reduce((t, q) => t + (q[0] - my) ** 2, 0) || 1), a = mx - b * my;
      xl = { a, b, sx: Math.sign(tris.flat().reduce((t, v) => t + v.p[0], 0)) || 1 };
      tris = tris.flatMap(t => [1, -1].flatMap(keep => { const q = clip(t, [1, -xl.b], xl.a, keep); return q.length >= 3 ? q.slice(1, -1).map((_, k) => [q[0], q[k + 1], q[k + 2]]) : []; }));
    }
    // Indexed copy only to find the per-height centre line that decides front/back.
    const tmp = { position: Float32Array.from(tris.flat().flatMap(v => v.p)) }, axis = zc !== null ? () => [0, zc] : r.robustAxis ? axisTableRobust(tmp) : axisTable(tmp);
    let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const v of tris.flat()) { lo = [Math.min(lo[0], v.p[0]), Math.min(lo[1], v.p[1])]; hi = [Math.max(hi[0], v.p[0]), Math.max(hi[1], v.p[1])]; }
    const w = hi[0] - lo[0] || 1, h = hi[1] - lo[1] || 1, P = [], N = [], UV = [];
    let zlo = Infinity, zhi = -Infinity; for (const v of tris.flat()) { zlo = Math.min(zlo, v.p[2]); zhi = Math.max(zhi, v.p[2]); } const wz = zhi - zlo || 1;
    for (const tri of tris) {
      const cy = (tri[0].p[1] + tri[1].p[1] + tri[2].p[1]) / 3, cz = (tri[0].p[2] + tri[1].p[2] + tri[2].p[2]) / 3, cx = (tri[0].p[0] + tri[1].p[0] + tri[2].p[0]) / 3, front = xl ? (cx - (xl.a + xl.b * cy)) * xl.sx > 0 : cz > axis(cy)[1];
      for (const v of tri) { P.push(...v.p); N.push(...v.n); UV.push(xl ? (front ? 0.5 * (zhi - v.p[2]) / wz : 0.5 + 0.5 * (v.p[2] - zlo) / wz) : front ? 0.5 * (hi[0] - v.p[0]) / w : 0.5 + 0.5 * (v.p[0] - lo[0]) / w, (v.p[1] - lo[1]) / h); }
    }
    // Share identical vertices (same position, normal and UV) so the GLB is about a quarter of the size; triangle order is unchanged.
    const seen = new Map(), vp = [], vn = [], vu = [], index = new Uint32Array(P.length / 3);
    for (let i = 0; i < index.length; i++) {
      const k = `${P[i * 3]},${P[i * 3 + 1]},${P[i * 3 + 2]},${N[i * 3]},${N[i * 3 + 1]},${N[i * 3 + 2]},${UV[i * 2]},${UV[i * 2 + 1]}`;
      if (!seen.has(k)) { seen.set(k, vp.length / 3); vp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); vn.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); vu.push(UV[i * 2], UV[i * 2 + 1]); }
      index[i] = seen.get(k);
    }
    parts.push({ name: r.name, material: r.name, position: Float32Array.from(vp), normal: Float32Array.from(vn), uv: Float32Array.from(vu), index, matrix: s.matrix });
  }
  return { json: { materials: parts.map(p => ({ name: p.name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.85 } })) }, parts, derived: { sourceTris, flipped, heightRange: [y0, y1], bandTop: spec.band?.top ?? null, ...(trimCounts ? { trims: trimCounts } : {}) } };
}
