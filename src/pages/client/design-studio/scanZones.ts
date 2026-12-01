// Sleeve and collar zones for fused scans (one welded mesh, no UVs). Measured per model from front renders and
// horizontal slices of each GLB (arm/torso gaps), in that file's own model units. Approximate: there are no cut panels.

// sleeve: [y, leftX, rightX] from the shoulder seam down to the sleeve hem; outside the two lines is sleeve.
type Seam = [number, number, number];
// collar.front: outline in front view (x, y), used on the front half; collar.back: [lowest y, half width] behind the neck axis.
type Collar = { front: [number, number][][]; back: [number, number] };
export type ScanZones = { sleeve?: Seam[]; collar?: Collar };

const mirror = (half: [number, number][]) => [half, half.map(([x, y]) => [-x, y] as [number, number])];

export const SCAN_ZONES: Record<string, ScanZones> = {
  'blazer-long': {
    sleeve: [[0.74, -0.52, 0.52], [0.65, -0.48, 0.48], [0.5, -0.465, 0.465], [0.35, -0.44, 0.45], [0.2, -0.405, 0.41], [0.1, -0.385, 0.385], [0, -0.38, 0.38], [-0.2, -0.405, 0.4], [-0.3, -0.425, 0.425], [-0.4, -0.445, 0.445], [-0.5, -0.465, 0.46], [-0.7, -0.505, 0.505], [-1, -0.515, 0.515]],
    collar: { front: mirror([[0, 0.38], [0.265, 0.66], [0.205, 0.7], [0.28, 0.71], [0.18, 0.96], [0.09, 0.94], [0.115, 0.82], [0, 0.5]]), back: [0.84, 0.22] },
  },
  'blazer-three-quarter': {
    sleeve: [[0.74, -0.6, 0.6], [0.6, -0.54, 0.54], [0.4, -0.5, 0.5], [0.2, -0.49, 0.49], [0, -0.485, 0.48], [-0.2, -0.48, 0.48], [-0.4, -0.515, 0.51], [-0.6, -0.55, 0.55], [-0.72, -0.59, 0.585]],
    collar: { front: mirror([[0, 0.07], [0.33, 0.52], [0.26, 0.61], [0.34, 0.62], [0.32, 0.8], [0.19, 0.96], [0.12, 0.93], [0.13, 0.76], [0, 0.17]]), back: [0.85, 0.24] },
  },
  'blouse-notch-short': {
    sleeve: [[0.73, -0.6, 0.6], [0.6, -0.545, 0.545], [0.45, -0.505, 0.5], [0.3, -0.49, 0.49], [0.2, -0.5, 0.497], [0.07, -0.495, 0.485]],
    collar: { front: mirror([[0, 0.22], [0.3, 0.51], [0.22, 0.58], [0.36, 0.59], [0.33, 0.8], [0.22, 0.96], [0.14, 0.92], [0.13, 0.78], [0, 0.36]]), back: [0.84, 0.26] },
  },
  'collarless-blazer-long': {
    sleeve: [[0.82, -0.54, 0.54], [0.65, -0.49, 0.49], [0.45, -0.455, 0.455], [0.2, -0.4, 0.4], [0, -0.39, 0.39], [-0.2, -0.42, 0.415], [-0.4, -0.46, 0.455], [-0.6, -0.49, 0.482], [-0.79, -0.505, 0.505]],
  },
  'collarless-blazer-short': {
    sleeve: [[0.82, -0.6, 0.6], [0.65, -0.53, 0.53], [0.4, -0.5, 0.5], [0.2, -0.525, 0.525], [0.1, -0.545, 0.54], [0.04, -0.57, 0.57]],
  },
  'dress-collared-short': {
    sleeve: [[0.78, -0.4, 0.4], [0.65, -0.345, 0.34], [0.55, -0.31, 0.305], [0.45, -0.318, 0.318], [0.39, -0.322, 0.322]],
    collar: { front: mirror([[0, 0.6], [0.21, 0.725], [0.17, 0.77], [0.13, 0.96], [0.075, 0.94], [0.12, 0.84], [0, 0.66]]), back: [0.85, 0.17] },
  },
  'lab-coat-long': {
    sleeve: [[0.74, -0.43, 0.43], [0.55, -0.385, 0.39], [0.3, -0.37, 0.38], [-0.2, -0.378, 0.38], [-0.48, -0.385, 0.38]],
    collar: { front: mirror([[0, 0.45], [0.185, 0.63], [0.15, 0.72], [0.245, 0.72], [0.2, 0.9], [0.1, 0.96], [0.075, 0.93], [0.13, 0.8], [0, 0.52]]), back: [0.84, 0.2] },
  },
  'lab-coverall': {
    sleeve: [[0.78, -0.27, 0.27], [0.65, -0.232, 0.232], [0.5, -0.22, 0.22], [0.3, -0.22, 0.21], [0.2, -0.225, 0.22], [0.1, -0.235, 0.236], [0.04, -0.24, 0.242]],
    collar: { front: [[[-0.1, 0.96], [-0.135, 0.775], [-0.075, 0.77], [-0.01, 0.8], [0.06, 0.775], [0.13, 0.79], [0.1, 0.96]]], back: [0.85, 0.12] },
  },
  'mandarin-shirt-long-male': {
    sleeve: [[0.65, -0.5, 0.5], [0.5, -0.485, 0.47], [0.3, -0.45, 0.455], [0.1, -0.405, 0.415], [-0.1, -0.355, 0.395], [-0.3, -0.37, 0.43], [-0.5, -0.39, 0.46], [-1, -0.398, 0.47]],
    collar: { front: [[[-0.18, 0.96], [-0.19, 0.77], [0, 0.69], [0.19, 0.79], [0.14, 0.96]]], back: [0.77, 0.2] },
  },
  'mandarin-tunic': {
    collar: { front: [[[-0.14, 0.64], [-0.14, 0.545], [-0.04, 0.495], [0.02, 0.455], [0.06, 0.505], [0.16, 0.555], [0.14, 0.64]]], back: [0.54, 0.16] },
  },
  'polo-shirt-unisex-short': {
    sleeve: [[0.72, -0.6, 0.6], [0.55, -0.525, 0.522], [0.35, -0.475, 0.47], [0.2, -0.455, 0.455], [0.05, -0.447, 0.442]],
    collar: { front: [[[-0.18, 0.96], [-0.25, 0.76], [-0.205, 0.655], [-0.08, 0.66], [0, 0.69], [0.09, 0.655], [0.21, 0.652], [0.245, 0.76], [0.19, 0.96]]], back: [0.8, 0.24] },
  },
  'scrub-top-women-three-quarter': {
    sleeve: [[0.75, -0.57, 0.555], [0.6, -0.505, 0.495], [0.4, -0.46, 0.46], [0.2, -0.43, 0.41], [0, -0.42, 0.425], [-0.2, -0.452, 0.447], [-0.4, -0.478, 0.485], [-0.6, -0.515, 0.515], [-0.73, -0.55, 0.53]],
    collar: { front: [[[-0.31, 0.9], [-0.04, 0.545], [0.29, 0.9], [0.23, 0.96], [-0.035, 0.625], [-0.255, 0.96]]], back: [0.86, 0.28] },
  },
};

// Linear interpolation between seam rows (rows run from high y to low y).
export function seamAt(rows: Seam[], y: number): [number, number] | null {
  if (y > rows[0][0] || y < rows[rows.length - 1][0]) return null;
  let i = 1;
  while (rows[i][0] > y) i++;
  const [y0, l0, r0] = rows[i - 1], [y1, l1, r1] = rows[i], t = (y0 - y) / (y0 - y1 || 1);
  return [l0 + (l1 - l0) * t, r0 + (r1 - r0) * t];
}

export function inOutline(poly: [number, number][], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

// Four parameters on purpose: regionShader passes the neck frame only to rules that ask for it.
export function scanZoneOf({ sleeve, collar }: ScanZones) {
  return (x: number, y: number, z: number, frame: any) => {
    if (collar) {
      const behind = z < (frame?.zc ?? 0);
      if (behind ? y > collar.back[0] && Math.abs(x - (frame?.xc ?? 0)) < collar.back[1] : collar.front.some(p => inOutline(p, x, y))) return 'collar';
    }
    const seam = sleeve && seamAt(sleeve, y);
    return seam && (x < seam[0] || x > seam[1]) ? 'sleeve' : 'body';
  };
}
