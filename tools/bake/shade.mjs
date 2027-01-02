// Relief shade for flat panels: the mesh's own vertex normals, lit from the front-top-left, rasterised on the panel frame as a grey+alpha PNG.
// The app multiplies it over the piece colours, so folds, plackets and pockets that exist in the mesh show in 2D. Nothing is drawn that the mesh lacks.
import zlib from 'node:zlib';

const LIGHT = (() => { const l = [-0.2, 0.5, 0.84], n = Math.hypot(...l); return l.map(v => v / n); })();
const FLAT = LIGHT[2]; // brightness of a surface facing the viewer
const GAIN = 1.0, FLOOR = 0.62, BLUR = 4, EDGE = [0.2, 0.6], GROW = 24; // GAIN/FLOOR: how fast creases darken and the darkest multiplier; BLUR: smoothing radius (px) so Meshy's noisy normals read as cloth, not foil; EDGE: facing range over which shade fades to neutral

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), sum = Buffer.alloc(4);
  len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, sum]);
}
// Grey + alpha (colour type 4, 8 bit).
export function encodePng(W, H, ga) {
  const raw = Buffer.alloc((W * 2 + 1) * H);
  for (let y = 0; y < H; y++) ga.copy(raw, y * (W * 2 + 1) + 1, y * W * 2, (y + 1) * W * 2);
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(H, 4); head[8] = 8; head[9] = 4;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// tris: [{ xy: [[x,y]x3] (panel-mapped), n: [[nx,ny,nz]x3] (viewer frame), z: [d,d,d] (towards the viewer) }]; frame: { x0, x1, y0, y1 }.
// soft: per-garment gain/blur for smooth fabrics whose source mesh is crinkled.
export function shadePng(tris, frame, width = 1024, { gain = GAIN, blur = BLUR } = {}) {
  const w = frame.x1 - frame.x0, h = frame.y1 - frame.y0, W = width, H = Math.round((width * h) / w), k = W / w;
  const depth = new Float32Array(W * H).fill(-Infinity), val = new Float32Array(W * H);
  for (const { xy, n, z } of tris) {
    const P = xy.map(([x, y]) => [(frame.x1 - x) * k, (frame.y1 - y) * k]);
    const minX = Math.max(0, Math.floor(Math.min(...P.map(p => p[0])))), maxX = Math.min(W - 1, Math.ceil(Math.max(...P.map(p => p[0]))));
    const minY = Math.max(0, Math.floor(Math.min(...P.map(p => p[1])))), maxY = Math.min(H - 1, Math.ceil(Math.max(...P.map(p => p[1]))));
    const d = (P[1][1] - P[2][1]) * (P[0][0] - P[2][0]) + (P[2][0] - P[1][0]) * (P[0][1] - P[2][1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5, py = y + 0.5;
      const a = ((P[1][1] - P[2][1]) * (px - P[2][0]) + (P[2][0] - P[1][0]) * (py - P[2][1])) / d, b = ((P[2][1] - P[0][1]) * (px - P[2][0]) + (P[0][0] - P[2][0]) * (py - P[2][1])) / d, c = 1 - a - b;
      if (a < -0.02 || b < -0.02 || c < -0.02) continue;
      const zz = a * z[0] + b * z[1] + c * z[2], i = y * W + x;
      if (zz <= depth[i]) continue;
      const nv = [0, 1, 2].map(j => a * n[0][j] + b * n[1][j] + c * n[2][j]), nl = Math.hypot(...nv) || 1;
      const lit = (nv[0] * LIGHT[0] + nv[1] * LIGHT[1] + nv[2] * LIGHT[2]) / nl;
      const face = Math.min(1, Math.max(0, (nv[2] / nl - EDGE[0]) / (EDGE[1] - EDGE[0]))), w = face * face * (3 - 2 * face);
      depth[i] = zz; val[i] = 1 - w * (1 - Math.min(1, Math.max(FLOOR, 1 - gain * (FLAT - lit))));
    }
  }
  // Gaps the viewer-side cut skipped (sawtooth edges) are grown over from their neighbours, up to GROW px; the app clips the image to the pieces, so overshoot never shows.
  for (let pass = 0; pass < GROW; pass++) {
    const fill = [];
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x; if (depth[i] !== -Infinity) continue;
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * W + dx; if (depth[j] !== -Infinity) { s += val[j]; c++; } }
      if (c >= 3) fill.push([i, s / c]);
    }
    if (!fill.length) break;
    for (const [i, v] of fill) { depth[i] = 0; val[i] = v; }
  }
  // Box blur over covered pixels only (two separable passes of radius BLUR) so triangle noise and Meshy's crinkles soften into folds.
  let src = val, cov = depth;
  for (const horizontal of [true, false]) {
    const dst = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (cov[i] === -Infinity) continue;
      let s = 0, c = 0;
      for (let d = -blur; d <= blur; d++) {
        const xx = horizontal ? x + d : x, yy = horizontal ? y : y + d; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx; if (cov[j] !== -Infinity) { s += src[j]; c++; }
      }
      dst[i] = s / c;
    }
    src = dst;
  }
  const ga = Buffer.alloc(W * H * 2);
  for (let i = 0; i < W * H; i++) if (depth[i] !== -Infinity) { ga[i * 2] = Math.round(src[i] * 255); ga[i * 2 + 1] = 255; }
  return encodePng(W, H, ga);
}
