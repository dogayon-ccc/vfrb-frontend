// Pure geometry for the flat-panel editor: snapping, cursor-anchored zoom, the selection bar position and equal sheet sizes. No DOM, no Fabric.
export interface Pt { x: number; y: number }
export interface Box { l: number; t: number; r: number; b: number }
export interface Guides { x: number[]; y: number[] }
export const SNAP_PX = 6;

export const toBox = (r: { left: number; top: number; width: number; height: number }): Box => ({ l: r.left, t: r.top, r: r.left + r.width, b: r.top + r.height });

// Moves a box so its left/centre/right (and top/middle/bottom) land on the nearest target line within `tol`; returns the shift and the lines it now sits on.
export function snapBox(box: Box, targets: Guides, tol: number): { dx: number; dy: number; guides: Guides } {
  const one = (anchors: number[], lines: number[]) => {
    let best = 0, hit = Infinity;
    for (const a of anchors) for (const t of lines) { const d = t - a; if (Math.abs(d) <= tol && Math.abs(d) < Math.abs(hit)) { hit = d; best = d; } }
    return Number.isFinite(hit) ? best : 0;
  };
  const ax = (b: Box) => [b.l, (b.l + b.r) / 2, b.r], ay = (b: Box) => [b.t, (b.t + b.b) / 2, b.b];
  const dx = one(ax(box), targets.x), dy = one(ay(box), targets.y);
  const moved = { l: box.l + dx, r: box.r + dx, t: box.t + dy, b: box.b + dy };
  const on = (anchors: number[], lines: number[]) => lines.filter(t => anchors.some(a => Math.abs(a - t) < 0.5));
  return { dx, dy, guides: { x: on(ax(moved), targets.x), y: on(ay(moved), targets.y) } };
}

// Offset that keeps the point under `anchor` (measured from the middle of the mat) fixed while the sheet scales by `k`.
export const zoomAbout = (off: Pt, k: number, anchor: Pt): Pt => ({ x: anchor.x - (anchor.x - off.x) * k || 0, y: anchor.y - (anchor.y - off.y) * k || 0 });

// Room above the box for the rotate knob (Fabric puts it 40px up) so the bar never covers it.
export const ROTATE_KNOB_CLEAR = 36;

// Where the selection bar sits, in sheet pixels: above the selection, flipped below when there is no room, always inside the sheet.
export function barPlacement(box: Box, scale: number, sheet: { w: number; h: number }, bar: { w: number; h: number }, gap = 10): { left: number; top: number } {
  const cx = ((box.l + box.r) / 2) * scale, above = box.t * scale - bar.h - gap - ROTATE_KNOB_CLEAR, below = box.b * scale + gap;
  const top = above >= 0 ? above : below + bar.h <= sheet.h ? below : Math.max(0, Math.min(sheet.h - bar.h, box.t * scale + gap));
  return { left: Math.max(0, Math.min(sheet.w - bar.w, cx - bar.w / 2)), top };
}

// Front and back share one size when shown together, so neither looks bigger than the other.
export const equalHost = (hosts: { w: number; h: number }[]): { w: number; h: number } => {
  const live = hosts.filter(h => h.w > 0 && h.h > 0);
  return live.length ? { w: Math.min(...live.map(h => h.w)), h: Math.min(...live.map(h => h.h)) } : { w: 1, h: 1 };
};

export const centrePct = (box: Box, w: number, h: number): Pt => ({ x: Math.round(((box.l + box.r) / 2 / w) * 100), y: Math.round(((box.t + box.b) / 2 / h) * 100) });
export const shiftForCentre = (box: Box, w: number, h: number, pct: Partial<Pt>): Pt => ({
  x: pct.x == null ? 0 : (pct.x / 100) * w - (box.l + box.r) / 2,
  y: pct.y == null ? 0 : (pct.y / 100) * h - (box.t + box.b) / 2,
});
