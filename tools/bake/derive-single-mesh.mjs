// Splits one un-parted, UV-less garment mesh (e.g. a Meshy export) into named parts the baker can use.
// Pure geometry, deterministic: parts are cut by plane (x sign, height band), normals come from the faces, UVs are a planar front/back layout.
// Regions are APPROXIMATE (a straight plane cut, not a sewn seam). Nothing is invented: every output triangle is a source triangle, or the piece of one on one side of the cut.
import { readGarmentGlb, axisTable } from './glbRead.mjs';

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
  const cutY = spec.band ? y1 - (y1 - y0) * spec.band.top : -Infinity, regions = [];
  if (spec.band) regions.push({ name: spec.band.name, any: [[[1, cutY, 1]]] });
  for (const r of spec.rest) {
    const base = [...(spec.band ? [[1, cutY, -1]] : []), ...(r.xSign ? [[0, r.xAt ?? 0, r.xSign]] : []), ...(r.cut ?? [])];
    regions.push({ name: r.name, any: (r.union ?? [[]]).map(u => [...base, ...u]) });
  }
  const parts = [], sourceTris = index.length / 3;
  for (const r of regions) {
    const polys = r.any.flatMap(conj => soup.map(tri => conj.reduce((p, [axis, at, keep]) => (p.length >= 3 ? clip(p, axis, at, keep) : p), tri)).filter(p => p.length >= 3));
    if (!polys.length) throw new Error(`derive: ${r.name} has no triangles`);
    const tris = polys.flatMap(p => p.slice(1, -1).map((_, k) => [p[0], p[k + 1], p[k + 2]]));
    // Indexed copy only to find the per-height centre line that decides front/back.
    const tmp = { position: Float32Array.from(tris.flat().flatMap(v => v.p)) }, axis = axisTable(tmp);
    let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity]; for (const v of tris.flat()) { lo = [Math.min(lo[0], v.p[0]), Math.min(lo[1], v.p[1])]; hi = [Math.max(hi[0], v.p[0]), Math.max(hi[1], v.p[1])]; }
    const w = hi[0] - lo[0] || 1, h = hi[1] - lo[1] || 1, P = [], N = [], UV = [];
    for (const tri of tris) {
      const cy = (tri[0].p[1] + tri[1].p[1] + tri[2].p[1]) / 3, cz = (tri[0].p[2] + tri[1].p[2] + tri[2].p[2]) / 3, front = cz > axis(cy)[1];
      for (const v of tri) { P.push(...v.p); N.push(...v.n); UV.push(front ? 0.5 * (hi[0] - v.p[0]) / w : 0.5 + 0.5 * (v.p[0] - lo[0]) / w, (v.p[1] - lo[1]) / h); }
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
  return { json: { materials: parts.map(p => ({ name: p.name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.85 } })) }, parts, derived: { sourceTris, flipped, heightRange: [y0, y1], bandTop: spec.band?.top ?? null } };
}
