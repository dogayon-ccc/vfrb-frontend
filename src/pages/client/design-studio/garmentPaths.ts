// Garment SVG path data for the 2D vector templates.
//
// Zones (body, collar, sleeveL, sleeveR, pocket) are the colourable, clickable regions. `details` are decorative
// lines drawn on top (seams, plackets, buttons, the inside of the neck opening): they carry no colour zone. A detail with a
// `part` (pockets, buttons, closure) is one the customer can show, hide or recolour (garmentDetails.js), and a click on it
// opens those controls; untagged details take no clicks and never change.
//
// Sleeve paths are 4 points (shoulder A, armpit B, underarm hem C, outer hem D) closed with a curve back to A.
// Every consumer that reshapes a sleeve reads those first 8 numbers, so the order is part of the contract.
// The body path uses only M/L/Q commands with x,y pairs: overlayDecals.bodyBounds reads its numbers pairwise.

import { DERIVED_FAMILIES, derivedPaths } from './derivedFamilies';
import { flatPaths } from './flatPaths';
import { isParametric, kindOf, normalizeCustom, topOptionsFor, bottomOptions, skirtOptions, tailoredOptions, sizeTop, sizeBottom, sizeSkirt } from './customGarment';

const f = n => Math.round(n * 10) / 10;
const pt = (x, y) => `${f(x)},${f(y)}`;

// Legacy sleeve reshaping, kept for templates still drawn by hand (Lab Coverall).
function parseSleeve(str) {
  if (!str) return null;
  const n = str.match(/-?\d+(\.\d+)?/g).map(Number);
  return { ax:n[0], ay:n[1], bx:n[2], by:n[3], cx:n[4], cy:n[5], dx:n[6], dy:n[7] };
}
function buildSleeve(p, bow) {
  const mx = (p.dx + p.ax) / 2 + bow, my = (p.dy + p.ay) / 2;
  return `M ${p.ax},${p.ay} L ${p.bx},${p.by} L ${p.cx},${p.cy} L ${p.dx},${p.dy} Q ${mx},${my} ${p.ax},${p.ay} Z`;
}

// One sleeve from its shoulder point A and armpit B. `angle` is degrees below horizontal, `len` the length of the
// top edge, `open` the width of the hem opening. side = -1 for the viewer's left sleeve, +1 for the right.
// `bicep` (3/4 and long): the width across the arm at the shoulder. A steep sleeve hanging beside the body is narrower there than
// at the hem (a bell), so the underarm point moves in until the sleeve is `bicep` wide and tapers to `open` at the cuff.
function sleeveGeom(A, B, side, { angle, len, open, bicep = 0 }) {
  const a = angle * Math.PI / 180;
  const u = [side * Math.cos(a), Math.sin(a)];   // down the arm, away from the body
  const v = [-side * Math.sin(a), Math.cos(a)];  // across the hem, toward the underarm
  const across = (B[0] - A[0]) * v[0] + (B[1] - A[1]) * v[1];
  if (across < bicep) B = [A[0] + v[0] * bicep, A[1] + v[1] * bicep];
  const D = [A[0] + u[0] * len, A[1] + u[1] * len];
  const C = [D[0] + v[0] * open, D[1] + v[1] * open];
  const M = [(A[0] + D[0]) / 2 - v[0] * 5, (A[1] + D[1]) / 2 - v[1] * 5]; // top edge bows slightly outward
  const d = `M ${pt(...A)} L ${pt(...B)} L ${pt(...C)} L ${pt(...D)} Q ${pt(...M)} ${pt(...A)} Z`;
  // Hem stitching 6px up the sleeve; long sleeves get a cuff band instead.
  const back = (P, k) => [P[0] - u[0] * k, P[1] - u[1] * k];
  const hemLine = `M ${pt(...back(C, 6))} L ${pt(...back(D, 6))}`;
  const cuff = `M ${pt(...back(C, 16))} L ${pt(...back(D, 16))}`;
  return { d, hemLine, cuff };
}

const SLEEVE_SHAPES = {
  'Short': s => s,
  '3/4':   s => ({ angle: s.angle + 28, len: s.len * 2.05, open: s.open * 0.54, bicep: s.open * 0.72 }),
  'Long':  s => ({ angle: Math.min(74, s.angle + 34), len: s.len * 3.1, open: s.open * 0.42, bicep: s.open * 0.64 }),
};

const roundRect = (x, y, w, h, r = 3) =>
  `M ${pt(x + r, y)} L ${pt(x + w - r, y)} Q ${pt(x + w, y)} ${pt(x + w, y + r)} L ${pt(x + w, y + h - r)} Q ${pt(x + w, y + h)} ${pt(x + w - r, y + h)} ` +
  `L ${pt(x + r, y + h)} Q ${pt(x, y + h)} ${pt(x, y + h - r)} L ${pt(x, y + r)} Q ${pt(x, y)} ${pt(x + r, y)} Z`;
const dot = (x, y, r = 2.6) => `M ${pt(x - r, y)} Q ${pt(x - r, y - r)} ${pt(x, y - r)} Q ${pt(x + r, y - r)} ${pt(x + r, y)} Q ${pt(x + r, y + r)} ${pt(x, y + r)} Q ${pt(x - r, y + r)} ${pt(x - r, y)} Z`;

// Tops: one parametric flat-lay shape. Proportions follow a men's M polo laid flat (chest 52 cm, length 72 cm, ratio ~0.66).
function top(o) {
  let {
    w = 320, h = 380, neckW = 30, hpsY = 44, frontDrop = 22, backDrop = 6,
    sh = [88, 64], arm = [95, 128], hem = [97, 334], hemCurve = 4, waist = 0,
    sleeve = { angle: 40, len: 66, open: 56 }, collar = 'rib', pocket = null, placket = null, vents = false, coat = false,
    lapel = 92, flaps = null, lowerPockets = null, peplum = null, backZip = null, sizing = null, garterHem = false,
  } = o;
  if (sizing) ({ w, h, sh, arm, hem, waist, sleeve, pocket, placket, lowerPockets } = sizeTop({ w, h, hpsY, sh, arm, hem, waist, sleeve, pocket, placket, lowerPockets }, sizing));
  const cx = w / 2;
  const L = (dx, y) => [cx - dx, y], R = (dx, y) => [cx + dx, y];
  const LH = L(neckW, hpsY), RH = R(neckW, hpsY);
  const vee = collar === 'v';
  const frontY = hpsY + frontDrop;                   // lowest point of the front neckline
  const frontNeck = vee ? `L ${pt(cx, frontY)} L` : `Q ${pt(cx, hpsY + 2 * frontDrop)}`;
  const midSide = (arm[1] + hem[1]) / 2;
  // Peplum: the side runs in to the waist seam (peplum.y, half width peplum.half), then flares out to the hem.
  const side = s => {
    const P = s < 0 ? L : R;
    if (!peplum) return [`Q ${pt(...P(arm[0] - waist, midSide))} ${pt(...P(hem[0], hem[1]))}`, `Q ${pt(...P(arm[0] - waist, midSide))} ${pt(...P(arm[0], arm[1]))}`];
    const down = `Q ${pt(...P(peplum.half, (arm[1] + peplum.y) / 2))} ${pt(...P(peplum.half, peplum.y))} Q ${pt(...P(peplum.half + 4, peplum.y + 24))} ${pt(...P(hem[0], hem[1]))}`;
    const up = `Q ${pt(...P(peplum.half + 4, peplum.y + 24))} ${pt(...P(peplum.half, peplum.y))} Q ${pt(...P(peplum.half, (arm[1] + peplum.y) / 2))} ${pt(...P(arm[0], arm[1]))}`;
    return [down, up];
  };
  const sides = `L ${pt(...R(sh[0], sh[1]))} L ${pt(...R(arm[0], arm[1]))} ${side(1)[0]} ` +
    `Q ${pt(cx, hem[1] + 2 * hemCurve)} ${pt(...L(hem[0], hem[1]))} ${side(-1)[1]} L ${pt(...L(sh[0], sh[1]))} Z`;
  // Front and back both use the high back neckline; on the front, the inside of the back shows through the opening (a shade detail).
  const body = `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...RH)} ${sides}`;
  const opening = `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...RH)} ${vee ? `L ${pt(cx, frontY)} L` : `Q ${pt(cx, hpsY + 2 * frontDrop)}`} ${pt(...LH)} Z`;

  const sl = s => {
    const l = sleeveGeom(L(sh[0], sh[1]), L(arm[0], arm[1]), -1, s), r = sleeveGeom(R(sh[0], sh[1]), R(arm[0], arm[1]), 1, s);
    return { sleeveL: l.d, sleeveR: r.d, lines: [l, r] };
  };

  // Collar shapes (front view) and the band seen from the back.
  const backBand = `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...RH)} L ${pt(RH[0] + 1, RH[1] - 7)} Q ${pt(cx, hpsY - 14 + 2 * backDrop)} ${pt(LH[0] - 1, LH[1] - 7)} Z`;
  let front = null, back = backBand;
  const frontDetails = [], over = [];
  if (collar === 'rib') {
    const rib = 7;
    front = `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * frontDrop)} ${pt(...RH)} L ${pt(RH[0] + rib - 1, RH[1] + 2)} Q ${pt(cx, hpsY + 2 * (frontDrop + rib))} ${pt(LH[0] - rib + 1, LH[1] + 2)} Z ` +
      `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...RH)} L ${pt(RH[0] - 3, RH[1] + 4)} Q ${pt(cx, hpsY + 2 * backDrop + 8)} ${pt(LH[0] + 3, LH[1] + 4)} Z`;
    back = backBand;
  } else if (collar === 'v') {
    const b = 7;
    front = `M ${pt(...LH)} L ${pt(cx, frontY)} L ${pt(...RH)} L ${pt(RH[0] + b, RH[1] + 2)} L ${pt(cx, frontY + b * 1.5)} L ${pt(LH[0] - b, LH[1] + 2)} Z ` +
      `M ${pt(...LH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...RH)} L ${pt(RH[0] - 3, RH[1] + 4)} Q ${pt(cx, hpsY + 2 * backDrop + 8)} ${pt(LH[0] + 3, LH[1] + 4)} Z`;
  } else if (collar === 'mandarin') {
    const band = 13;
    // Stand-up band: lower edge on the front neckline, upper edge rising gently to the back of the neck; small gap at centre front.
    const half = s => {
      const H = s < 0 ? LH : RH;
      const P = [[H[0] - s * 2, H[1] + 1], [cx + s * 12, frontY + 1], [cx + s * 2, frontY], [cx + s * 2, frontY - band], [cx + s * 14, frontY - band], [H[0] + s * 3, H[1] - 8]];
      // Both halves wound the same way, or the nonzero fill punches a hole where a half overlaps the back band.
      const [a, b, c, d, e, g] = s < 0 ? P : [P[5], P[4], P[3], P[2], P[1], P[0]];
      return `M ${pt(...a)} Q ${pt(...b)} ${pt(...c)} L ${pt(...d)} Q ${pt(...e)} ${pt(...g)} Z`;
    };
    front = `${backBand} ${half(-1)} ${half(1)}`;
  } else if (collar === 'polo' || collar === 'point') {
    // Stand behind the neck, then two leaves lying on the chest meeting at the placket.
    const spread = collar === 'polo' ? 1 : 0.8, drop = collar === 'polo' ? 34 : 38;
    const leaf = s => {
      const H = s < 0 ? LH : RH, tip = [cx + s * 30 * spread, hpsY + drop], inner = [cx + s * 3, frontY + 4];
      return `M ${pt(H[0] - s * 1, H[1] - 6)} Q ${pt(H[0] + s * 9, H[1] + 12)} ${pt(...tip)} L ${pt(...inner)} Q ${pt(cx + s * 14, hpsY + 8)} ${pt(H[0] - s * 1, H[1] - 6)} Z`;
    };
    const stand = `M ${pt(LH[0] - 1, LH[1] - 6)} Q ${pt(cx, hpsY - 12)} ${pt(RH[0] + 1, RH[1] - 6)} L ${pt(...RH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...LH)} Z`;
    front = `${stand} ${leaf(-1)} ${leaf(1)}`;
    back = `M ${pt(LH[0] - 4, LH[1] + 4)} Q ${pt(cx, hpsY + 2 * backDrop + 16)} ${pt(RH[0] + 4, RH[1] + 4)} L ${pt(RH[0] + 1, RH[1] - 6)} Q ${pt(cx, hpsY - 18)} ${pt(LH[0] - 1, LH[1] - 6)} Z`;
  } else if (collar === 'notch') {
    // Lab coat: lapels folded back from a centre-front opening.
    const lap = s => {
      const H = s < 0 ? LH : RH;
      // `lapel` = depth of the opening (lab coat 92, blazer 104, blouse 60); the notch sits about 0.4 of the way down.
      const k = lapel / 92;
      return `M ${pt(H[0], H[1] - 4)} L ${pt(cx + s * 2, hpsY + lapel)} L ${pt(cx + s * 26, hpsY + 64 * k)} L ${pt(cx + s * 34, hpsY + 40 * k)} L ${pt(cx + s * 42, hpsY + 34 * k)} L ${pt(H[0] + s * 8, H[1] + 4)} Z`;
    };
    front = `M ${pt(LH[0] - 1, LH[1] - 4)} Q ${pt(cx, hpsY - 12)} ${pt(RH[0] + 1, RH[1] - 4)} L ${pt(...RH)} Q ${pt(cx, hpsY + 2 * backDrop)} ${pt(...LH)} Z ${lap(-1)} ${lap(1)}`;
  }

  // Front-only details: neck opening, placket and buttons.
  if (collar !== 'notch') frontDetails.push({ d: opening, kind: 'shade' });
  if (placket?.zip) {
    const { top: py0 = frontY, bottom: py1 } = placket;
    frontDetails.push({ d: `M ${pt(cx, py0)} L ${pt(cx, py1)}`, kind: 'line', part: 'closure' },
      { d: roundRect(cx - 3, py0 + 2, 6, 14, 2), kind: 'line', over: true, part: 'closure' });
  } else if (placket) {
    const { top: py0 = frontY, bottom: py1, buttons = 3, width = 8 } = placket;
    frontDetails.push({ d: `M ${pt(cx - width, py0)} L ${pt(cx - width, py1)} L ${pt(cx + width, py1)} L ${pt(cx + width, py0)}`, kind: 'line', part: 'closure' });
    const step = (py1 - py0 - 14) / Math.max(1, buttons - 1);
    for (let i = 0; i < buttons; i++) frontDetails.push({ d: dot(cx, py0 + 9 + i * step), kind: 'button', over: true, part: 'buttons' });
  }
  if (coat) {
    // Centre-front edge below the lapels, and the buttons (lab coat: 4, 58 apart; blazer and blouse pass their own).
    const { buttons = 4, step = 58 } = coat === true ? {} : coat;
    frontDetails.push({ d: `M ${pt(cx, hpsY + lapel)} L ${pt(cx, hem[1] + hemCurve)}`, kind: 'line', part: 'closure' });
    for (let i = 0; i < buttons; i++) frontDetails.push({ d: dot(cx - 8, hpsY + lapel + 12 + i * step, 3), kind: 'button', over: true, part: 'buttons' });
  }
  // Flap pockets (blazer): modelled flaps, drawn as lines, never a colourable zone.
  if (flaps) for (const s of [-1, 1]) frontDetails.push({ d: `M ${pt(cx + s * flaps.x0, flaps.y)} L ${pt(cx + s * (flaps.x0 + flaps.w), flaps.y)} L ${pt(cx + s * (flaps.x0 + flaps.w), flaps.y + 12)} L ${pt(cx + s * flaps.x0, flaps.y + 12)} Z`, kind: 'line', part: 'flapPockets' });
  if (pocket) frontDetails.push({ d: `M ${pt(pocket.x + 3, pocket.y + 6)} L ${pt(pocket.x + pocket.w - 3, pocket.y + 6)}`, kind: 'seam', over: true, part: 'patchPocket' });
  // Two lower patch pockets (scrub tops): outline and topstitch, one detail the customer can hide. Not a colour zone.
  if (lowerPockets) for (const s of [-1, 1]) {
    const { x0, w: pw, y, h: ph } = lowerPockets, x = s < 0 ? cx - x0 - pw : cx + x0;
    frontDetails.push({ d: roundRect(x, y, pw, ph, 3), kind: 'line', over: true, part: 'lowerPockets' },
      { d: `M ${pt(x + 3, y + 6)} L ${pt(x + pw - 3, y + 6)}`, kind: 'seam', over: true, part: 'lowerPockets' });
  }

  const shared = [
    { d: `M ${pt(...LH)} L ${pt(...L(sh[0], sh[1]))} M ${pt(...RH)} L ${pt(...R(sh[0], sh[1]))}`, kind: 'seam' },
    { d: `M ${pt(...L(hem[0] - 2, hem[1] - 7))} Q ${pt(cx, hem[1] - 7 + 2 * hemCurve)} ${pt(...R(hem[0] - 2, hem[1] - 7))}`, kind: 'seam' },
    ...(vents ? [{ d: `M ${pt(...L(hem[0] - 1, hem[1]))} L ${pt(...L(hem[0] - 1, hem[1] - 16))} M ${pt(...R(hem[0] - 1, hem[1]))} L ${pt(...R(hem[0] - 1, hem[1] - 16))}`, kind: 'line' }] : []),
    ...(garterHem ? [{ d: `M ${pt(...L(hem[0] - 1, hem[1] - 14))} L ${pt(...R(hem[0] - 1, hem[1] - 14))} ${gathers(cx - hem[0] + 4, cx + hem[0] - 4, hem[1] - 14, hem[1])}`, kind: 'seam' }] : []),
    ...(peplum ? [{ d: `M ${pt(...L(peplum.half, peplum.y))} Q ${pt(cx, peplum.y + 2)} ${pt(...R(peplum.half, peplum.y))}`, kind: 'seam' }] : []),
    // Back zip: centre-back line from the neck to its end, on the back only.
    ...(backZip ? [{ d: `M ${pt(cx, hpsY + backDrop)} L ${pt(cx, backZip.bottom)}`, kind: 'line', face: 'back', part: 'closure' }] : []),
  ];

  const pocketPath = pocket ? roundRect(pocket.x, pocket.y, pocket.w, pocket.h, 3) : null;
  const base = sl(sleeve);
  return {
    w, h, body, collar: front, pocket: pocketPath, sleeveL: base.sleeveL, sleeveR: base.sleeveR,
    sleeveSpec: { A: [L(sh[0], sh[1]), R(sh[0], sh[1])], B: [L(arm[0], arm[1]), R(arm[0], arm[1])], shape: sleeve },
    details: [...shared.map(d => ({ ...d })), ...frontDetails.map(d => ({ ...d, face: 'front' }))],
    back: { collar: back },
  };
}

// Sleeves and their stitching for a sleeve style, rebuilt from the template's own shoulder/armpit points.
function sleevesFor(base, style) {
  const shape = (SLEEVE_SHAPES[style] ?? SLEEVE_SHAPES.Short)(base.sleeveSpec.shape);
  const l = sleeveGeom(base.sleeveSpec.A[0], base.sleeveSpec.B[0], -1, shape);
  const r = sleeveGeom(base.sleeveSpec.A[1], base.sleeveSpec.B[1], 1, shape);
  const lines = style === 'Long' ? [l.hemLine, l.cuff, r.hemLine, r.cuff] : [l.hemLine, r.hemLine];
  return { sleeveL: l.d, sleeveR: r.d, sleeveDetails: [{ d: lines.join(' '), kind: 'seam', over: true }] };
}

export const SLEEVE_VARIANTS = {
  'Sleeveless': (base) => ({ ...base, sleeveL: null, sleeveR: null, sleeveDetails: [] }),
  'Short':      (base) => (base.sleeveSpec ? { ...base, ...sleevesFor(base, 'Short') } : base),
  '3/4':        (base) => {
    if (base.sleeveSpec) return { ...base, ...sleevesFor(base, '3/4') };
    const l = parseSleeve(base.sleeveL), r = parseSleeve(base.sleeveR);
    if (!l || !r) return base;
    return {
      ...base,
      sleeveL: buildSleeve({ ...l, dx:l.dx-18, dy:l.dy+28 }, -7),
      sleeveR: buildSleeve({ ...r, dx:r.dx+18, dy:r.dy+28 }, 7),
    };
  },
  'Long':       (base) => {
    if (base.sleeveSpec) return { ...base, ...sleevesFor(base, 'Long') };
    const l = parseSleeve(base.sleeveL), r = parseSleeve(base.sleeveR);
    if (!l || !r) return base;
    return {
      ...base,
      sleeveL: buildSleeve({ ...l, cx:l.cx-30, cy:l.cy+22, dx:l.dx-35, dy:l.dy+19 }, -7),
      sleeveR: buildSleeve({ ...r, cx:r.cx+30, cy:r.cy+22, dx:r.dx+35, dy:r.dy+19 }, 7),
    };
  },
};

// Bottoms: waistband, hips, crotch and legs as a flat front view.
// Elastic waist or hem: short gathers across a band.
const gathers = (x0, x1, y0, y1) => Array.from({ length: Math.floor((x1 - x0) / 8) }, (_: unknown, i: number) => `M ${pt(x0 + 5 + i * 8, y0 + 2)} L ${pt(x0 + 5 + i * 8, y1 - 2)}`).join(' ');

// Buttons evenly spaced down one line.
const column = (x: number, y0: number, y1: number, n: number) => Array.from({ length: n }, (_: unknown, i: number) => dot(x, y0 + i * (y1 - y0) / (n - 1), 2.4)).join(' ');

function trousers({ w = 250, h = 420, waist = 76, waistY = 28, band = 15, hip = 84, hipY = 132, crotchY = 176, hemY = 392, hemOut = 66, hemIn = 7, fly = true, crease = true, cuffs = false, drawstring = false, slantPockets = fly,
  beltLoops = true, turnUp = false, welts = false, darts = false, garter = false, zipPull = false, flyButtons = false,
  backPockets = fly && !welts, cargo = false, sizing = null }: any) {
  if (sizing) ({ w, h, waist, hip, hipY, crotchY, hemY, hemOut } = sizeBottom({ w, h, waist, waistY, hip, hipY, crotchY, hemY, hemOut }, sizing));
  const cx = w / 2, by = waistY + band;
  const body = `M ${pt(cx - waist, waistY)} L ${pt(cx + waist, waistY)} L ${pt(cx + waist + 2, by)} Q ${pt(cx + hip + 3, (by + hipY) / 2)} ${pt(cx + hip, hipY)} ` +
    `L ${pt(cx + hemOut, hemY)} L ${pt(cx + hemIn, hemY)} L ${pt(cx + 2, crotchY + 6)} Q ${pt(cx, crotchY - 4)} ${pt(cx - 2, crotchY + 6)} L ${pt(cx - hemIn, hemY)} ` +
    `L ${pt(cx - hemOut, hemY)} L ${pt(cx - hip, hipY)} Q ${pt(cx - hip - 3, (by + hipY) / 2)} ${pt(cx - waist - 2, by)} Z`;
  const legMid = (cx + hemOut + cx + hemIn) / 2 - cx;
  const details: any[] = [
    { d: `M ${pt(cx - waist - 2, by)} L ${pt(cx + waist + 2, by)}`, kind: 'line' },
    { d: `M ${pt(cx - hemOut + 2, hemY - 7)} L ${pt(cx - hemIn - 1, hemY - 7)} M ${pt(cx + hemIn + 1, hemY - 7)} L ${pt(cx + hemOut - 2, hemY - 7)}`, kind: cuffs ? 'line' : 'seam' },
  ];
  const loops = ks => ks.map(k => `M ${pt(cx + waist * k, waistY)} L ${pt(cx + waist * k, by + 2)}`).join(' ');
  // Tailored trousers (welts) place their back loops at the sides and centre back.
  if (beltLoops && welts) details.push({ d: loops([-0.72, -0.28, 0.28, 0.72]), kind: 'line', face: 'front' }, { d: loops([-0.42, 0, 0.42]), kind: 'line', face: 'back' });
  else if (beltLoops) details.push({ d: loops([-0.72, -0.28, 0.28, 0.72]), kind: 'line' });
  // Turn-ups: a 9px folded band above the hem line.
  if (turnUp) details.push({ d: `M ${pt(cx - hemOut + 1, hemY - 16)} L ${pt(cx - hemIn - 1, hemY - 16)} M ${pt(cx + hemIn + 1, hemY - 16)} L ${pt(cx + hemOut - 1, hemY - 16)}`, kind: 'line' });
  // Elastic cuffs: a 14px rib band at each hem, so a cuffed jogger reads differently from an open hem.
  if (cuffs) details.push({ d: `M ${pt(cx - hemOut + 1, hemY - 14)} L ${pt(cx - hemIn - 1, hemY - 14)} M ${pt(cx + hemIn + 1, hemY - 14)} L ${pt(cx + hemOut - 1, hemY - 14)}`, kind: 'line' });
  if (drawstring) details.push({ d: `M ${pt(cx - 6, by - 4)} Q ${pt(cx - 10, by + 14)} ${pt(cx - 14, by + 22)} M ${pt(cx + 6, by - 4)} Q ${pt(cx + 10, by + 14)} ${pt(cx + 14, by + 22)}`, kind: 'line', face: 'front' });
  if (fly) details.push(
    { d: `M ${pt(cx, by)} L ${pt(cx, crotchY - 8)}`, kind: 'line', face: 'front', part: 'closure' },
    { d: `M ${pt(cx + 11, by)} L ${pt(cx + 11, crotchY - 26)} Q ${pt(cx + 11, crotchY - 12)} ${pt(cx + 1, crotchY - 8)}`, kind: 'seam', face: 'front', part: 'closure' },
    { d: dot(cx, waistY + band / 2, 2.4), kind: 'button', face: 'front', part: 'buttons' },
  );
  if (garter) details.push({ d: `${gathers(cx - waist, cx + waist, waistY, by)}`, kind: 'seam' });
  if (zipPull) details.push({ d: roundRect(cx + 2, by + 2, 5, 13, 2), kind: 'line', face: 'front', part: 'closure' });
  if (flyButtons) details.push({ d: [1, 2, 3].map(i => dot(cx + 5, by + (crotchY - by - 14) * i / 3.4, 2.2)).join(' '), kind: 'button', face: 'front', part: 'buttons' });
  // Cargo: a flapped patch on each outer leg, a quarter of the way below the crotch.
  if (cargo) for (const k of [-1, 1]) {
    const y = crotchY + Math.min(48, (hemY - crotchY) * 0.18), ph = Math.min(44, hemY - y - 22), edge = hip + (hemOut - hip) * (y + ph - hipY) / (hemY - hipY), x = k < 0 ? cx - edge + 4 : cx + edge - 34;
    details.push({ d: `${roundRect(x, y, 30, ph, 3)} M ${pt(x, y + 11)} L ${pt(x + 30, y + 11)}`, kind: 'line', part: 'sidePockets' });
  }
  // slanted front pockets
  if (slantPockets) details.push({ d: `M ${pt(cx - waist + 8, by)} Q ${pt(cx - waist + 14, by + 34)} ${pt(cx - hip + 2, by + 48)} M ${pt(cx + waist - 8, by)} Q ${pt(cx + waist - 14, by + 34)} ${pt(cx + hip - 2, by + 48)}`, kind: 'line', face: 'front', part: 'sidePockets' });
  if (backPockets) details.push({ d: `M ${pt(cx - waist + 16, by + 26)} L ${pt(cx - 18, by + 26)} M ${pt(cx + 18, by + 26)} L ${pt(cx + waist - 16, by + 26)}`, kind: 'line', face: 'back', part: 'backPockets' });
  // Tailored back: jetted welt pockets (two lips), a button under each, darts above them and the centre-back seam.
  if (welts) details.push(
    { d: [-1, 1].map(k => { const x0 = k < 0 ? cx - waist + 18 : cx + 20, x1 = k < 0 ? cx - 20 : cx + waist - 18;
      return `M ${pt(x0, by + 24)} L ${pt(x1, by + 24)} M ${pt(x0, by + 27)} L ${pt(x1, by + 27)} M ${pt(x0, by + 24)} L ${pt(x0, by + 30)} M ${pt(x1, by + 24)} L ${pt(x1, by + 30)} M ${pt(x0, by + 30)} L ${pt(x1, by + 30)}`; }).join(' '),
    kind: 'line', face: 'back', part: 'backPockets' },
    { d: [-1, 1].map(k => dot(cx + k * (waist / 2 + 1), by + 36, 2.2)).join(' '), kind: 'button', face: 'back', part: 'buttons' },
  );
  if (darts) details.push(
    { d: [-1, 1].map(k => `M ${pt(cx + k * (waist / 2 - 2), by)} L ${pt(cx + k * (waist / 2 + 1), by + 20)} L ${pt(cx + k * (waist / 2 + 4), by)}`).join(' '), kind: 'seam', face: 'back' },
    { d: `M ${pt(cx, waistY)} L ${pt(cx, crotchY - 2)}`, kind: 'seam', face: 'back' },
  );
  if (crease) details.push({ d: `M ${pt(cx - legMid - 2, hipY + 10)} L ${pt(cx - legMid, hemY - 10)} M ${pt(cx + legMid + 2, hipY + 10)} L ${pt(cx + legMid, hemY - 10)}`, kind: 'fold' });
  // The waistband is the top strip above the band seam, cut from the body outline's own points.
  const waistband = `M ${pt(cx - waist, waistY)} L ${pt(cx + waist, waistY)} L ${pt(cx + waist + 2, by)} L ${pt(cx - waist - 2, by)} Z`;
  return { w, h, body, collar: null, sleeveL: null, sleeveR: null, pocket: null, waistband, details };
}

// Pleated skirt: fitted waistband, then knife pleats flaring to a wide hem. One body zone; pleats are lines.
function pleatedSkirt({ w = 280, h = 240, waist = 58, waistY = 26, band = 18, hemY = 206, hemX = 124, pleats = 9 }: any) {
  const cx = w / 2, by = waistY + band;
  const body = `M ${pt(cx - waist, waistY)} L ${pt(cx + waist, waistY)} L ${pt(cx + waist + 2, by)} Q ${pt(cx + waist + 30, (by + hemY) / 2 - 20)} ${pt(cx + hemX, hemY)} ` +
    `Q ${pt(cx, hemY + 14)} ${pt(cx - hemX, hemY)} Q ${pt(cx - waist - 30, (by + hemY) / 2 - 20)} ${pt(cx - waist - 2, by)} Z`;
  const lines = Array.from({ length: pleats }, (_, i) => {
    const t = (i + 1) / (pleats + 1) * 2 - 1; // -1..1 across the skirt
    return `M ${pt(cx + t * (waist + 2), by)} L ${pt(cx + t * (hemX - 6), hemY + 6 * (1 - t * t))}`;
  }).join(' ');
  return {
    w, h, body, collar: null, sleeveL: null, sleeveR: null, pocket: null,
    details: [
      { d: `M ${pt(cx - waist - 2, by)} L ${pt(cx + waist + 2, by)}`, kind: 'line' },
      { d: lines, kind: 'line' },
      { d: `M ${pt(cx - hemX + 4, hemY - 7)} Q ${pt(cx, hemY + 7)} ${pt(cx + hemX - 4, hemY - 7)}`, kind: 'seam' },
      { d: dot(cx + waist - 10, waistY + band / 2, 2.4), kind: 'button', face: 'front', part: 'buttons' },
    ],
  };
}

// Pencil skirt: curved waistband, a smooth hip curve that tapers back in to the hem, side darts (narrow Vs, front and back), a
// centre-back zip and a lapped back vent. One body zone; everything else is a drawn detail.
function skirt({ w = 260, h = 360, waist = 58, waistY = 30, band = 16, hip = 79, hipY = 128, hemY = 334, hemX = 66, hemCurve = 4, sizing = null,
  garter = false, frontButtons = false, sidePockets = false }: any) {
  if (sizing) ({ w, h, waist, hip, hipY, hemY, hemX } = sizeSkirt({ w, h, waist, waistY, hip, hipY, hemY, hemX }, sizing));
  const vent = Math.min(56, Math.round((hemY - hipY) / 3)); // back vent height above the hem
  const cx = w / 2, by = waistY + band, dip = 3;
  const side = s => `${pt(cx + s * (waist + 3), by)} C ${pt(cx + s * (hip + 2), by + 28)} ${pt(cx + s * (hip + 2), hipY - 26)} ${pt(cx + s * hip, hipY)} ` +
    `C ${pt(cx + s * (hip - 1), hipY + 72)} ${pt(cx + s * (hemX + 3), hemY - 70)} ${pt(cx + s * hemX, hemY)}`;
  const body = `M ${pt(cx - waist, waistY)} Q ${pt(cx, waistY + dip)} ${pt(cx + waist, waistY)} L ${side(1)} Q ${pt(cx, hemY + 2 * hemCurve)} ${pt(cx - hemX, hemY)} ` +
    `C ${pt(cx - hemX - 3, hemY - 70)} ${pt(cx - hip + 1, hipY + 72)} ${pt(cx - hip, hipY)} C ${pt(cx - hip - 2, hipY - 26)} ${pt(cx - hip - 2, by + 28)} ${pt(cx - waist - 3, by)} Z`;
  // Side darts: a narrow V from the waistband seam, a third of the way in from each side.
  const dart = (s, len) => { const x = cx + s * waist * 0.64; return `M ${pt(x - 3, by)} L ${pt(x + s * 2, by + len)} L ${pt(x + 3, by)}`; };
  return {
    w, h, body, collar: null, sleeveL: null, sleeveR: null, pocket: null,
    details: <any[]>[
      { d: `M ${pt(cx - waist - 3, by)} Q ${pt(cx, by + dip)} ${pt(cx + waist + 3, by)}`, kind: 'line' },
      { d: `M ${pt(cx - waist + 2, waistY + 3)} Q ${pt(cx, waistY + dip + 3)} ${pt(cx + waist - 2, waistY + 3)} M ${pt(cx - waist, by - 3)} Q ${pt(cx, by + dip - 3)} ${pt(cx + waist, by - 3)}`, kind: 'seam' },
      ...(garter ? [{ d: gathers(cx - waist, cx + waist, waistY, by), kind: 'seam' }]
        : [{ d: `${dart(-1, 46)} ${dart(1, 46)}`, kind: 'seam', face: 'front' }, { d: `${dart(-1, 58)} ${dart(1, 58)}`, kind: 'seam', face: 'back' }]),
      ...(frontButtons ? [{ d: `M ${pt(cx - 6, by)} L ${pt(cx - 6, hemY + hemCurve)}`, kind: 'line', face: 'front', part: 'closure' },
        { d: column(cx, by + 16, hemY - 18, Math.max(3, Math.round((hemY - by) / 50))), kind: 'button', face: 'front', part: 'buttons' }] : []),
      ...(sidePockets ? [{ d: [-1, 1].map(k => `M ${pt(cx + k * (waist - 10), by)} Q ${pt(cx + k * (waist - 2), by + 36)} ${pt(cx + k * (hip - 3), by + 50)}`).join(' '), kind: 'line', face: 'front', part: 'sidePockets' }] : []),
      { d: `M ${pt(cx - hemX + 2, hemY - 7)} Q ${pt(cx, hemY - 7 + 2 * hemCurve)} ${pt(cx + hemX - 2, hemY - 7)}`, kind: 'seam' },
      // Back: hook at the waistband, centre-back zip, lapped vent (left panel laps over the right, with a tack at the top).
      ...(garter || frontButtons ? [] : [{ d: dot(cx, waistY + band / 2, 2.2), kind: 'button', face: 'back', part: 'buttons' },
        { d: `M ${pt(cx, by)} L ${pt(cx, by + 64)}`, kind: 'line', face: 'back', part: 'closure' },
        { d: `M ${pt(cx - 2, by + 2)} L ${pt(cx - 2, by + 62)} M ${pt(cx + 2, by + 2)} L ${pt(cx + 2, by + 62)}`, kind: 'seam', face: 'back', part: 'closure' }]),
      { d: `M ${pt(cx, hemY + hemCurve)} L ${pt(cx, hemY - vent)} L ${pt(cx + 6, hemY - vent + 6)} L ${pt(cx + 6, hemY + hemCurve - 0.5)}`, kind: 'line', face: 'back' },
      { d: `M ${pt(cx - 1, hemY - vent - 4)} L ${pt(cx + 7, hemY - vent + 2)}`, kind: 'seam', face: 'back' },
      // Soft drape: two long folds from the hips toward the hem.
      { d: `M ${pt(cx - 22, hipY + 18)} Q ${pt(cx - 25, hemY - 80)} ${pt(cx - 28, hemY - 14)} M ${pt(cx + 22, hipY + 18)} Q ${pt(cx + 25, hemY - 80)} ${pt(cx + 28, hemY - 14)}`, kind: 'fold' },
    ],
  };
}

// Coverall: the shirt top down to the waist, then trouser legs, as one body panel (one-piece garment, one body zone).
function coverall() {
  const t = top({ w: 360, h: 470, collar: 'point', frontDrop: 16, neckW: 28, hpsY: 36, sh: [92, 58], arm: [98, 122], hem: [100, 250], hemCurve: 0,
    sleeve: { angle: 42, len: 72, open: 58 }, placket: { top: 58, bottom: 270, buttons: 6, width: 6 }, pocket: { x: 192, y: 104, w: 34, h: 40 } });
  const cx = 180, waistY = 250, crotchY = 300, hemY = 452;
  // Neck and shoulders as in the top (neckW 28, hpsY 36, back drop 6), then straight down to the waist and into the legs.
  const body = `M ${pt(cx - 28, 36)} Q ${pt(cx, 48)} ${pt(cx + 28, 36)} L ${pt(cx + 92, 58)} L ${pt(cx + 98, 122)} L ${pt(cx + 100, waistY)} ` +
    `Q ${pt(cx + 104, 270)} ${pt(cx + 100, 290)} L ${pt(cx + 70, hemY)} L ${pt(cx + 12, hemY)} L ${pt(cx + 2, crotchY + 6)} Q ${pt(cx, crotchY - 4)} ${pt(cx - 2, crotchY + 6)} ` +
    `L ${pt(cx - 12, hemY)} L ${pt(cx - 70, hemY)} L ${pt(cx - 100, 290)} Q ${pt(cx - 104, 270)} ${pt(cx - 100, waistY)} L ${pt(cx - 98, 122)} L ${pt(cx - 92, 58)} Z`;
  return {
    ...t, body,
    details: [
      ...t.details.filter(d => !/250/.test(d.d) || d.kind === 'shade'),
      { d: `M ${pt(cx - 100, waistY)} L ${pt(cx + 100, waistY)}`, kind: 'line' },
      { d: `M ${pt(cx, 270)} L ${pt(cx, crotchY - 6)}`, kind: 'line', face: 'front', part: 'closure' },
      { d: `M ${pt(cx - 68, hemY - 7)} L ${pt(cx - 13, hemY - 7)} M ${pt(cx + 13, hemY - 7)} L ${pt(cx + 68, hemY - 7)}`, kind: 'seam' },
      { d: `M ${pt(cx - 98, 262)} Q ${pt(cx - 84, 282)} ${pt(cx - 86, 300)} M ${pt(cx + 98, 262)} Q ${pt(cx + 84, 282)} ${pt(cx + 86, 300)}`, kind: 'line', face: 'front', part: 'sidePockets' },
    ],
  };
}

const POLO = { collar: 'polo', frontDrop: 18, placket: { bottom: 128, buttons: 3 }, vents: true, pocket: { x: 92, y: 120, w: 34, h: 38 } };

// The Button-Down sketch options.
export const BUTTON_DOWN_OPTIONS = { h: 390, collar: 'point', frontDrop: 16, neckW: 26, hem: [96, 346], hemCurve: 9, placket: { top: 62, bottom: 342, buttons: 7, width: 7 }, pocket: { x: 92, y: 112, w: 32, h: 38 } };
// Templates drawn by one generator from one option set, so getGarmentPaths can redraw them at a chart size and fit.
const GENERATED = {
  'Polo Shirt':  [top, POLO],
  'Round Neck':  [top, { collar: 'rib', frontDrop: 20, pocket: { x: 92, y: 116, w: 32, h: 36 } }],
  'T-Shirt':     [top, { collar: 'rib', frontDrop: 18 }],
  'Mandarin Collar': [top, { collar: 'mandarin', frontDrop: 14, neckW: 26, placket: { top: 58, bottom: 330, buttons: 6, width: 7 } }],
  'Scrub Top':   [top, { h: 390, collar: 'v', frontDrop: 52, neckW: 28, hem: [99, 344], sleeve: { angle: 38, len: 68, open: 60 }, pocket: { x: 86, y: 132, w: 44, h: 46 },
                       lowerPockets: { x0: 34, w: 50, y: 246, h: 54 } }],
  'Button-Down': [top, BUTTON_DOWN_OPTIONS],
  'Lab Coat':    [top, { w: 340, h: 440, collar: 'notch', neckW: 28, hpsY: 40, sh: [92, 62], arm: [98, 132], hem: [108, 420], hemCurve: 3, sleeve: { angle: 42, len: 70, open: 58 }, pocket: { x: 92, y: 262, w: 44, h: 52 }, coat: true }],
  // Corporate additions with real garment-only models (garmentCapabilities): notch-lapel blazer, notch-collar blouse, collared shirt-dress.
  'Blazer':      [top, { h: 400, collar: 'notch', neckW: 26, hpsY: 40, sh: [90, 62], arm: [94, 130], hem: [98, 360], hemCurve: 6, waist: 6,
                       sleeve: { angle: 42, len: 70, open: 58 }, lapel: 104, coat: { buttons: 2, step: 48 }, flaps: { x0: 30, w: 46, y: 262 } }],
  'Blouse':      [top, { collar: 'notch', neckW: 26, hpsY: 44, sh: [86, 66], arm: [92, 128], hem: [94, 322], hemCurve: 5, waist: 8,
                       sleeve: { angle: 38, len: 60, open: 54 }, lapel: 60, coat: { buttons: 4, step: 56 } }],
  'Dress':       [top, { h: 500, collar: 'notch', neckW: 26, hpsY: 40, sh: [86, 62], arm: [92, 126], hem: [104, 470], hemCurve: 6, waist: 18,
                       sleeve: { angle: 38, len: 58, open: 52 }, lapel: 60, coat: { buttons: 4, step: 44 } }],
  'Notched Sheath Dress': [top, { h: 500, collar: 'v', frontDrop: 34, neckW: 28, hpsY: 40, sh: [84, 62], arm: [90, 126], hem: [96, 470], hemCurve: 4, waist: 18,
                       sleeve: { angle: 34, len: 60, open: 50 } }],
  // Sketches for the Meshy jacket, wrap tunic and keyhole dress (their flat panels come from the baked mesh).
  'V-Neck Button Jacket': [top, { h: 390, collar: 'v', frontDrop: 82, neckW: 26, hpsY: 40, sh: [88, 62], arm: [92, 128], hem: [96, 340], hemCurve: 5, waist: 12,
                       sleeve: { angle: 42, len: 70, open: 56 }, coat: { buttons: 2, step: 46 } }],
  'Mandarin Wrap Tunic': [top, { h: 430, collar: 'mandarin', frontDrop: 14, neckW: 26, hem: [102, 392], hemCurve: 5, waist: 10, sleeve: { angle: 38, len: 66, open: 58 },
                       placket: { top: 58, bottom: 386, buttons: 4, width: 7 } }],
  'Keyhole Belted Dress': [top, { h: 500, collar: 'rib', frontDrop: 20, neckW: 26, hpsY: 40, sh: [84, 62], arm: [90, 126], hem: [98, 470], hemCurve: 4, waist: 18,
                       sleeve: { angle: 34, len: 56, open: 50 } }],
  'Utility Shirt': [top, { h: 420, collar: 'polo', neckW: 26, hpsY: 40, sh: [90, 62], arm: [94, 130], hem: [96, 376], hemCurve: 10, sleeve: { angle: 42, len: 118, open: 40 },
                       placket: { top: 54, bottom: 376, buttons: 6, width: 8 } }],
  'Keyhole Blouse': [top, { h: 390, collar: 'v', frontDrop: 40, neckW: 27, hpsY: 40, sh: [88, 62], arm: [94, 126], hem: [98, 350], hemCurve: 12, sleeve: { angle: 40, len: 34, open: 56 } }],
  'Vest Blouse': [top, { h: 390, collar: 'notch', neckW: 26, hpsY: 40, sh: [88, 62], arm: [92, 128], hem: [102, 344], hemCurve: 6, waist: 15, sleeve: { angle: 40, len: 60, open: 48 }, lapel: 60, coat: { buttons: 3, step: 44 } }],
  'Scarf-Tie Blouse': [top, { h: 390, collar: 'v', frontDrop: 46, neckW: 28, hpsY: 40, sh: [86, 64], arm: [92, 128], hem: [104, 344], hemCurve: 6, waist: 16,
                       sleeve: { angle: 38, len: 56, open: 52 }, coat: { buttons: 3, step: 46 } }],
  'Double-Breasted Blazer': [top, { h: 400, collar: 'notch', neckW: 26, hpsY: 40, sh: [90, 62], arm: [94, 130], hem: [98, 356], hemCurve: 6, waist: 14,
                       sleeve: { angle: 42, len: 108, open: 36 }, lapel: 90, coat: { buttons: 4, step: 40 } }],
  // Collarless blazer: deep round-V neckline edged with a trim band (the 'collar' zone), one button, flap pockets, no lapels.
  'Collarless Blazer': [top, { h: 400, collar: 'v', frontDrop: 64, neckW: 26, hpsY: 40, sh: [90, 62], arm: [94, 130], hem: [98, 356], hemCurve: 6, waist: 6,
                       sleeve: { angle: 42, len: 70, open: 58 }, lapel: 108, coat: { buttons: 1, step: 0 }, flaps: { x0: 30, w: 46, y: 262 } }],
  'Pants':       [trousers, {}],
  'Ankle Trousers': [trousers, { h: 430, hemY: 396 }],
  'Shorts':      [trousers, { h: 300, hemY: 252, hemOut: 84, hemIn: 9, crotchY: 172, crease: false }],
  'Skirt':       [skirt, {}],
  // Medical jogger: tapered legs, elastic cuffs and a drawstring waist, slant side pockets; no fly or crease.
  'Jogger Scrub Pants': [trousers, { h: 440, hemY: 408, hemOut: 52, hemIn: 10, fly: false, crease: false, cuffs: true, drawstring: true, slantPockets: true }],
};
export const BASE_PATHS = {
  ...Object.fromEntries(Object.entries(GENERATED).map(([name, [gen, o]]) => [name, gen(o)])),
  'School Polo': top(POLO),
  'V-Neck Shirt': top({ collar: 'v', frontDrop: 46, neckW: 28 }),
  'Lab Coverall': coverall(),
  'Pleated Skirt': pleatedSkirt({}),
  'Track Pants': { ...trousers({ h: 440, hemY: 408, hemOut: 58, hemIn: 7, fly: false, crease: false, cuffs: true, drawstring: true }),
    pocket: 'M 44,180 L 71,180 Q 75,180 75,184 L 75,226 Q 75,230 71,230 L 44,230 Q 40,230 40,226 L 40,184 Q 40,180 44,180 Z' },
  // Families derived from the reference models: one traced body outline each (derivedFamilies.js).
  ...Object.fromEntries(DERIVED_FAMILIES.map(d => [d.name, derivedPaths(d)])),
};

// Blank-canvas state (no garment dropped yet): same default canvas
// dimensions as Polo Shirt so the pane doesn't jump size the moment a
// garment lands, but every path is null so useGarmentCanvas draws
// nothing — no silent Polo Shirt placeholder standing in for "nothing
// selected yet", which is what garment==null used to fall through to
// before this guard existed (`BASE_PATHS[garment] ?? BASE_PATHS['Polo Shirt']`
// treats a missing garment exactly like an unrecognized one).
export const EMPTY_PATHS = { w: 320, h: 380, body: null, collar: null, sleeveL: null, sleeveR: null, pocket: null, details: [] };

// Build-your-own garments (customGarment.js): the current spec of each custom piece, set from the design state (cfg.custom) before
// anything draws, so every getGarmentPaths caller sees the customer's shape without threading the spec through each one.
const customSpecs = {};
const customCache = new Map();
export function setCustomSpec(garment, spec) {
  if (isParametric(garment)) customSpecs[garment] = normalizeCustom(spec, garment);
}
function customBase(garment, raw = customSpecs[garment], sizing = null) {
  const spec = normalizeCustom(raw, garment), key = `${garment}|${JSON.stringify(spec)}|${JSON.stringify(sizing)}`;
  if (!customCache.has(key)) {
    if (customCache.size > 64) customCache.clear();
    const kind = kindOf(garment), o = { ...(kind === 'top' ? topOptionsFor(spec, garment) : kind === 'skirt' ? skirtOptions(spec)
      : kind === 'tailored' ? tailoredOptions(spec, garment) : bottomOptions(spec)), sizing };
    customCache.set(key, { ...(kind === 'top' ? top(o) : kind === 'skirt' ? skirt(o) : trousers(o)), custom: true });
  }
  return customCache.get(key);
}
// The template a garment draws from; with `sizing` ({ size, fit }) a generated or parametric one is redrawn to that chart size.
// Traced (derived) outlines have no generator, so they keep their drawn shape at every size.
function baseFor(garment, sizing) {
  if (isParametric(garment)) return customBase(garment, customSpecs[garment], sizing);
  const gen = sizing && GENERATED[garment];
  return gen ? gen[0]({ ...gen[1], sizing }) : BASE_PATHS[garment] ?? BASE_PATHS['Polo Shirt'];
}
// Whether a size changes the drawing: generated and parametric templates do, traced (derived) outlines do not.
export const sizable = garment => isParametric(garment) || !!GENERATED[garment];
const withSleeve = (base, sleeve, face) => {
  const variant = SLEEVE_VARIANTS[sleeve], paths = variant ? variant(base) : base;
  return { paths, details: [...(paths.details ?? []), ...(paths.sleeveL ? paths.sleeveDetails ?? [] : [])].filter(d => !d.face || d.face === face) };
};

export function getGarmentPaths(garment, sleeve = 'Short', face = 'front', sizing = null) {
  if (!garment) return EMPTY_PATHS;
  const { paths, details } = withSleeve(baseFor(garment, sizing), sleeve, face);
  // Back view: same silhouette, no pocket; the collar is the band seen from behind where the template has one.
  const tpl = face === 'back' ? { ...paths, body: paths.back?.body ?? paths.body, collar: paths.back?.collar ?? null, pocket: null, details } : { ...paths, details };
  return flatPaths(garment, sleeve, face, tpl) ?? tpl;
}

// A custom garment drawn from a draft spec (the Build-your-own preview), without changing the registered design spec.
export function customPaths(garment, spec, sleeve = 'Short', face = 'front', sizing = null) {
  if (!isParametric(garment)) return getGarmentPaths(garment, sleeve, face, sizing);
  const { paths, details } = withSleeve(customBase(garment, spec, sizing), sleeve, face);
  return { ...paths, details };
}
