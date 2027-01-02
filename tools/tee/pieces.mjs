// Sleeves, neck band and the flat sheet layout. "viewer" x is what the customer sees looking at that side.
import { arcLengths, bump, lerp, neckPoint, NU_SHOULDER, NU_NECK, NV_SIDE, NV_ARM, NS } from './shape.mjs';

const SLEEVE_GAP = 0.135, BAND_H = 0.052, BAND_Y = 0.755;

// Both halves of one sleeve. side +1 wearer's left (+x). The ring is exactly the armhole vertices of the torso sheets.
export function sleeveHalves(c, side, front, back) {
  const edge = sheet => sheet.slice(NV_SIDE).map(r => (side > 0 ? r.at(-1) : r[0]).pos);
  const dir = (() => { const mid = [c.under, (c.underY + c.tipY) / 2], d = [c.cuff[0] - mid[0], c.cuff[1] - mid[1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l]; })();
  const up = [-dir[1], dir[0]]; // perpendicular to the sleeve axis, pointing up and out
  const lay = c.flatDeg ? [Math.cos((c.flatDeg * Math.PI) / 180), -Math.sin((c.flatDeg * Math.PI) / 180)] : dir, side90 = [-lay[1], lay[0]];
  const cuffTop = [c.cuff[0] + up[0] * c.cuffR, c.cuff[1] + up[1] * c.cuffR];
  const topLen = Math.hypot(cuffTop[0] - c.tip, cuffTop[1] - c.tipY);
  const cuffHalf = Math.PI * Math.sqrt((c.cuffR ** 2 + c.cuffZ ** 2) / 2);
  const underLen = Math.hypot(c.cuff[0] - up[0] * c.cuffR - c.under, c.cuff[1] - up[1] * c.cuffR - c.underY);
  return [[front, 1], [back, -1]].map(([sheet, face]) => {
    const ring = edge(sheet), len = arcLengths(ring), ringHalf = len.at(-1), capDrop = topLen - underLen;
    const rows = [];
    for (let j = 0; j <= NS; j++) {
      const t = j / NS, row = [];
      for (let i = 0; i <= NV_ARM; i++) {
        const s = len[i] / ringHalf, phi = (i / NV_ARM) * Math.PI;
        const cp = [c.cuff[0] - up[0] * c.cuffR * Math.cos(phi), c.cuff[1] - up[1] * c.cuffR * Math.cos(phi), face * c.cuffZ * Math.sin(phi)];
        const rp = [Math.abs(ring[i][0]), ring[i][1], ring[i][2]];
        const swell = 0.014 * Math.sin(Math.PI * t) * Math.sin(phi), crease = 0.006 * Math.sin(Math.PI * t) * (1 - s) * Math.sin(52 * t + 9 * s);
        const pos = [lerp(rp[0], cp[0], t), lerp(rp[1], cp[1], t) + crease * 0.4, lerp(rp[2], cp[2], t) + face * (swell + crease * Math.sin(phi))];
        // Flat half sleeve: fold line on top, underarm seam below, cap curve at the armhole.
        const ax = lerp(-ringHalf * (1 - s), -cuffHalf * (1 - i / NV_ARM), t), ay = lerp(-capDrop * (1 - s) ** 1.5, -topLen, t);
        const flat = [c.tip + SLEEVE_GAP - ay * lay[0] + ax * side90[0], c.tipY - ay * lay[1] + ax * side90[1]];
        const wr = Math.min(1, 0.85 * bump(s, t, 0.1, 0.4, 0.35, 0.35) + 0.12);
        row.push({ pos: [side * pos[0], pos[1], pos[2]], side, face, flat, wr, ao: 1 - 0.3 * bump(s, t, 0, 0, 0.3, 0.3) - 0.07 * (1 - t),
          edge: [Math.hypot(lerp(rp[0], cp[0], t) - cp[0], lerp(rp[1], cp[1], t) - cp[1]), ax] });
      }
      rows.push(row);
    }
    return rows;
  });
}

// Rib neck band: its outer edge is the torso neckline, its inner edge sits just inside the opening. Flat: a straight strip.
export function neckBand(c, sheet, sign) {
  const drop = sign > 0 ? c.dropF : c.dropB;
  const outer = sheet.at(-1).slice(NU_SHOULDER, NU_SHOULDER + NU_NECK + 1).map(p => p.pos);
  const len = arcLengths(outer.map(p => [p[0], p[1]])), total = len.at(-1);
  return [0, 0.5, 1].map(r => outer.map((o, i) => {
    const x = o[0], inner = neckPoint({ ...c, neckY: c.neckY + 0.008 }, Math.max(0.004, drop - 0.044), (x / c.neck) * (c.neck - 0.036));
    const ip = [(x / c.neck) * (c.neck - 0.036), inner[1], o[2] * 0.8];
    const pos = [0, 1, 2].map(k => lerp(o[k], ip[k], r));
    pos[2] += sign * 0.007 * Math.sin(Math.PI * r);
    return { pos, flat: [len[i] - total / 2, BAND_Y + r * BAND_H], wr: 0, ao: 1 - 0.12 * r, edge: [9, 0] };
  }));
}
