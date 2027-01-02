// VFRB's own T-shirt block: outline curves, 3D surfaces and flat pieces from one set of preview-only shape numbers (not garment measurements).
export const CUTS = {
  mens: { hemY: -0.72, hem: 0.442, waist: 0.43, under: 0.452, underY: 0.2, tip: 0.455, tipY: 0.555, neck: 0.172, neckY: 0.662, dropF: 0.125, dropB: 0.036, cuff: [0.662, 0.232], cuffR: 0.097, cuffZ: 0.078, depth: 0.15 },
  womens: { hemY: -0.72, hem: 0.408, waist: 0.352, under: 0.392, underY: 0.21, tip: 0.384, tipY: 0.555, neck: 0.168, neckY: 0.66, dropF: 0.158, dropB: 0.036, cuff: [0.56, 0.282], cuffR: 0.082, cuffZ: 0.068, depth: 0.132 },
};
// Long-sleeve crew neck: the unisex (men's) body with the cuff moved down to the wrist.
// flatDeg: how far below horizontal the flat sleeve is laid, so it clears the body piece (the 3D sleeve is unaffected).
CUTS.long = { ...CUTS.mens, cuff: [0.688, -0.5], cuffR: 0.056, cuffZ: 0.047, flatDeg: 52 };
export const NU_SHOULDER = 9, NU_NECK = 36, NV_SIDE = 34, NV_ARM = 22, NS = 20;

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const bump = (x, y, cx, cy, rx, ry) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
const bez = (p0, p1, p2, p3, t) => [0, 1].map(i => (1 - t) ** 3 * p0[i] + 3 * (1 - t) ** 2 * t * p1[i] + 3 * (1 - t) * t * t * p2[i] + t ** 3 * p3[i]);
const catmull = (pts, y) => { // smooth half width of the side seam by height
  let i = 0; while (i < pts.length - 2 && y > pts[i + 1][0]) i++;
  const [y0, x0] = pts[i], [y1, x1] = pts[i + 1];
  return lerp(x0, x1, smooth(y0, y1, y));
};
// Resample a polyline into n equal steps by length.
export function resample(poly, n) {
  const len = [0];
  for (let i = 1; i < poly.length; i++) len.push(len[i - 1] + Math.hypot(...poly[i].map((v, k) => v - poly[i - 1][k])));
  const total = len.at(-1);
  return Array.from({ length: n + 1 }, (_, j) => {
    const d = (total * j) / n; let i = 1; while (i < poly.length - 1 && len[i] < d) i++;
    const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    return poly[i].map((v, k) => lerp(poly[i - 1][k], v, Math.min(1, Math.max(0, t))));
  });
}
export const arcLengths = pts => pts.reduce((a, p, i) => (i ? [...a, a[i - 1] + Math.hypot(...p.map((v, k) => v - pts[i - 1][k]))] : [0]), []);

// Right-hand edge from the hem up to the shoulder tip: side seam (NV_SIDE steps) then armhole (NV_ARM steps).
export function rightEdge(c) {
  const side = Array.from({ length: 200 }, (_, i) => { const y = lerp(c.hemY, c.underY, i / 199); return [catmull([[c.hemY, c.hem], [-0.26, c.waist], [c.underY, c.under]], y), y]; });
  const arm = Array.from({ length: 200 }, (_, i) => bez([c.under, c.underY], [c.under - 0.05, c.underY + 0.035], [c.tip - 0.06, c.tipY - 0.16], [c.tip, c.tipY], i / 199));
  return [...resample(side, NV_SIDE), ...resample(arm, NV_ARM).slice(1)];
}
export const neckPoint = (c, drop, x) => [x, c.neckY - drop * Math.max(0, 1 - (x / c.neck) ** 2) ** 0.62];
// Top edge from left shoulder tip over the neckline to the right tip.
export function topEdge(c, drop) {
  const shoulder = Array.from({ length: NU_SHOULDER + 1 }, (_, i) => { const p = mix([c.tip, c.tipY], [c.neck, c.neckY], i / NU_SHOULDER); return [p[0], p[1] + 0.008 * Math.sin((Math.PI * i) / NU_SHOULDER)]; });
  const neck = Array.from({ length: NU_NECK + 1 }, (_, i) => neckPoint(c, drop, -c.neck * Math.cos((Math.PI * i) / NU_NECK)));
  return [...shoulder.map(p => [-p[0], p[1]]), ...neck.slice(1), ...shoulder.slice(0, -1).reverse()];
}

// How deep the body is at a height (front or back of centre).
const depthAt = (c, y) => catmull([[c.hemY, c.depth * 0.8], [-0.26, c.depth * 0.78], [c.underY, c.depth], [c.tipY, c.depth * 0.62], [c.neckY, c.depth * 0.42]], y);
export const wrinkleAt = (c, x, y) => Math.min(1, 0.95 * bump(Math.abs(x), y, c.under * 0.84, c.underY - 0.06, 0.12, 0.13)
  + 0.75 * bump(Math.abs(x), y, c.waist * 0.8, -0.3, 0.17, 0.11) + 0.4 * bump(x, y, 0, -0.56, 0.34, 0.07) + 0.14);

// One torso sheet (Coons patch of the flat pattern, lifted in z). sign +1 front, -1 back. Rows bottom to top.
export function torso(c, sign) {
  const R = rightEdge(c), L = R.map(([x, y]) => [-x, y]), T = topEdge(c, sign > 0 ? c.dropF : c.dropB);
  const nu = T.length - 1, nv = R.length - 1, tl = arcLengths(T);
  const U = T.map((_, i) => tl[i] / tl.at(-1));
  const B = U.map(u => [lerp(-c.hem, c.hem, u), c.hemY - 0.012 * Math.sin(Math.PI * u)]);
  const rows = [];
  for (let j = 0; j <= nv; j++) {
    const v = j / nv, row = [];
    for (let i = 0; i <= nu; i++) {
      const u = U[i];
      const p = [0, 1].map(k => (1 - v) * B[i][k] + v * T[i][k] + (1 - u) * L[j][k] + u * R[j][k]
        - ((1 - u) * (1 - v) * L[0][k] + u * (1 - v) * R[0][k] + (1 - u) * v * L[nv][k] + u * v * R[nv][k]));
      // a: 0 on the centre line, 1 on the side edge. Taken from the position, so uneven column spacing leaves no ridge.
      const a = i === 0 || i === nu ? 1 : Math.min(1, Math.abs(p[0]) / Math.max(R[j][0], Math.abs(p[0]) + 1e-6)), profile = Math.max(0, 1 - a ** 2.6) ** 0.55;
      const armT = Math.max(0, (j - NV_SIDE) / NV_ARM), armZ = 0.082 * Math.max(0, Math.sin(Math.PI * armT)) ** 0.75 * a ** 7;
      // Depth depends only on position. It closes to zero along the shoulder line (extended straight across the neck), so there is no ridge under the neck corners.
      const below = c.neckY + (c.neck - Math.abs(p[0])) * (c.neckY - c.tipY) / (c.tip - c.neck) - p[1];
      const close = smooth(0, 0.12, below), wr = wrinkleAt(c, p[0], p[1]) * profile * close;
      const drape = 0.0055 * wr * Math.sin(34 * p[1] + 17 * Math.abs(p[0]) + (sign > 0 ? 0 : 2)) + 0.004 * profile * close * (1 - smooth(-0.3, 0.1, p[1])) * Math.sin(19 * p[0] + 3 * p[1]);
      const z = depthAt(c, p[1]) * profile * close + armZ + drape;
      const under = bump(Math.abs(p[0]), p[1], c.under, c.underY - 0.01, 0.07, 0.1);
      row.push({ pos: [p[0], p[1], sign * z], flat: p, wr, ao: 1 - 0.34 * under - 0.1 * a ** 6 - 0.1 * bump(p[0], p[1], 0, c.neckY - (sign > 0 ? c.dropF : c.dropB) - 0.035, 0.16, 0.035),
        edge: [p[1] - B[i][1], p[0]] });
    }
    rows.push(row);
  }
  return rows;
}
export { lerp };
