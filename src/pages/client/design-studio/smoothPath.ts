// Display-only smoothing for mesh-traced outlines: resample each closed ring evenly, then average neighbours.
export function smoothPath(d: string, step = 0.01, reach = 6): string {
  return d.split('Z').filter(s => s.includes('L')).map(ring => {
    const p = (ring.match(/-?[\d.]+,-?[\d.]+/g) ?? []).map(t => t.split(',').map(Number));
    const q: number[][] = [];
    p.forEach(([x, y], i) => {
      const [u, v] = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y) / step));
      for (let k = 0; k < n; k++) q.push([x + ((u - x) * k) / n, y + ((v - y) * k) / n]);
    });
    const r = Math.min(reach, Math.floor(q.length / 8));
    return 'M' + q.map((_, i) => {
      let x = 0, y = 0;
      for (let k = -r; k <= r; k++) { const [u, v] = q[(i + k + q.length) % q.length]; x += u; y += v; }
      return `${(x / (2 * r + 1)).toFixed(4)},${(y / (2 * r + 1)).toFixed(4)}`;
    }).join(' L') + ' Z';
  }).join(' ');
}
