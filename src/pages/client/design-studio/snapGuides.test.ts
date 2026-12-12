import { describe, it, expect } from 'vitest';
import { snapThreshold, snapTargets, computeSnap, movingEdges, computeResizeSnap, panLimits, clampPan, snapAngle, PAN_KEEP } from './snapGuides';

const targets = (v: number[] = [], h: number[] = []) => ({ v: v.map(at => ({ at, kind: 'object' })), h: h.map(at => ({ at, kind: 'object' })) });

describe('snap pull distance follows the on-screen zoom', () => {
  it('is 6 px as seen on screen, clamped to 2..12 logical px, and falls back at a nonsense scale', () => {
    expect(snapThreshold(1)).toBe(6);
    expect(snapThreshold(0.1)).toBe(12);
    expect(snapThreshold(10)).toBe(2);
    expect(snapThreshold(2)).toBe(3);
    for (const bad of [0, -1, NaN]) expect(snapThreshold(bad)).toBe(6);
  });
  it('the same 5 px gap snaps when zoomed out and does not when zoomed in', () => {
    const box = { left: 105, top: 0, width: 40, height: 40 }, t = targets([100]);
    expect(computeSnap(box, t, snapThreshold(1)).dx).toBe(-5);
    expect(computeSnap(box, t, snapThreshold(3)).dx).toBe(0);
  });
});

describe('computeSnap', () => {
  it('pulls the nearest of start, centre and end, and draws one guide per axis', () => {
    const r = computeSnap({ left: 10, top: 0, width: 100, height: 20 }, targets([62]), 6);
    expect(r.dx).toBe(2);
    expect(r.guides).toEqual([{ axis: 'v', at: 62, kind: 'object' }]);
  });
  it('content wins over the grid at equal distance, and a nearer grid line still beats a farther object', () => {
    const tie = { v: [{ at: 53, kind: 'grid' }, { at: 47, kind: 'object' }], h: [] };
    expect(computeSnap({ left: 50, top: 0, width: 0, height: 0 }, tie, 6).guides[0].kind).toBe('object');
    const nearer = { v: [{ at: 51, kind: 'grid' }, { at: 55, kind: 'object' }], h: [] };
    expect(computeSnap({ left: 50, top: 0, width: 0, height: 0 }, nearer, 6).dx).toBe(1);
  });
  it('nothing within the threshold means no movement and no guide', () => {
    expect(computeSnap({ left: 0, top: 0, width: 10, height: 10 }, targets([200], [300]), 6)).toEqual({ dx: 0, dy: 0, guides: [] });
  });
});

describe('snapTargets', () => {
  it('keeps the garment centre but drops its edges when garmentEdges is off', () => {
    const garment = { left: 100, top: 50, width: 200, height: 300 };
    expect(snapTargets({ width: 500, height: 600, garment }).v.filter(l => l.kind === 'garment').map(l => l.at).sort((a, b) => a - b)).toEqual([100, 200, 300]);
    expect(snapTargets({ width: 500, height: 600, garment, garmentEdges: false }).v.filter(l => l.kind === 'garment').map(l => l.at)).toEqual([200]);
  });
  it('routes ruler guides to the right axis', () => {
    const t = snapTargets({ width: 500, height: 600, guides: [{ axis: 'v', at: 40 }, { axis: 'h', at: 90 }] });
    expect(t.v.some(l => l.kind === 'guide' && l.at === 40)).toBe(true);
    expect(t.h.some(l => l.kind === 'guide' && l.at === 90)).toBe(true);
    expect(t.v.some(l => l.kind === 'guide' && l.at === 90)).toBe(false);
  });
  it('adds grid lines only for a usable grid, offset by the garment origin, plus the 50% centre', () => {
    expect(snapTargets({ width: 300, height: 300, grid: { x0: 0, y0: 0, sx: 0, sy: 0, pct: 10 } }).v.some(l => l.kind === 'grid')).toBe(false);
    const g = snapTargets({ width: 100, height: 100, grid: { x0: 30, y0: 30, sx: 40, sy: 40, pct: 10 } });
    const at = g.v.filter(l => l.kind === 'grid').map(l => l.at);
    expect(at).toEqual(expect.arrayContaining([30, 70]));
    expect(at).not.toContain(110);
    expect(at).toContain(30 + (50 / 10) * 40);
  });
  it('without a garment there are only canvas centres', () => {
    const t = snapTargets({ width: 400, height: 200 });
    expect(t.v).toEqual([{ at: 200, kind: 'canvas' }]);
    expect(t.h).toEqual([{ at: 100, kind: 'canvas' }]);
  });
});

describe('resize snap', () => {
  const box = { left: 100, top: 100, width: 100, height: 50 };
  it('only the sides a handle moves are pulled', () => {
    expect(movingEdges('br')).toEqual({ x: 'right', y: 'bottom' });
    expect(movingEdges('ml')).toEqual({ x: 'left', y: null });
    expect(movingEdges('nope')).toEqual({ x: null, y: null });
    const r = computeResizeSnap(box, 'mr', targets([204], [100]), 6);
    expect(r.rx).toBeCloseTo(1.04, 9);
    expect(r.ry).toBe(1);
    expect(r.guides).toEqual([{ axis: 'v', at: 204, kind: 'object' }]);
  });
  it('a left-edge pull shrinks when the line is to the right', () => {
    expect(computeResizeSnap(box, 'ml', targets([105]), 6).rx).toBeCloseTo(0.95, 9);
  });
  it('a proportional resize uses the closer snap for both axes and draws one guide', () => {
    const r = computeResizeSnap(box, 'br', targets([203], [152]), 6, true);
    expect(r.rx).toBe(r.ry);
    expect(r.rx).toBeCloseTo(1 + 2 / 50, 9);
    expect(r.guides).toHaveLength(1);
    expect(r.guides[0].axis).toBe('h');
  });
  it('never collapses or flips an element', () => {
    expect(computeResizeSnap(box, 'ml', targets([199]), 99)).toEqual({ rx: 1, ry: 1, guides: [] });
  });
  it('a zero-sized box is left alone', () => {
    expect(computeResizeSnap({ left: 0, top: 0, width: 0, height: 0 }, 'br', targets([1], [1]), 6)).toEqual({ rx: 1, ry: 1, guides: [] });
  });
});

describe('pan limits', () => {
  it('keeps PAN_KEEP px of the artboard in view at any zoom, and never a negative limit', () => {
    for (const scale of [0.2, 1, 4]) {
      const lim = panLimits({ w: 800, h: 1000, scale, viewW: 600, viewH: 700 });
      expect(lim.x).toBeGreaterThanOrEqual(0);
      expect(lim.x).toBeCloseTo((800 * scale + 600) / 2 - Math.min(PAN_KEEP, 800 * scale, 600), 9);
    }
    expect(panLimits({ w: 10, h: 10, scale: 0.01, viewW: 1, viewH: 1 }).x).toBeCloseTo(0.45, 9);
    for (const size of [0, 5, 5000]) for (const view of [0, 1, 4000]) expect(panLimits({ w: size, h: size, scale: 1, viewW: view, viewH: view }).x).toBeGreaterThanOrEqual(0);
  });
  it('clamping is symmetric, idempotent and never returns -0', () => {
    const lim = { x: 100, y: 50 };
    expect(clampPan({ x: -500, y: 500 }, lim)).toEqual({ x: -100, y: 50 });
    const once = clampPan({ x: 999, y: -999 }, lim);
    expect(clampPan(once, lim)).toEqual(once);
    expect(Object.is(clampPan({ x: -0, y: 0 }, { x: 0, y: 0 }).x, 0)).toBe(true);
  });
});

describe('rotation snap', () => {
  it('locks within the tolerance of each step, wraps at 360, and leaves other angles alone', () => {
    expect(snapAngle(14)).toBe(15);
    expect(snapAngle(358)).toBe(0);
    expect(snapAngle(-2)).toBe(0);
    expect(snapAngle(362)).toBe(0);
    expect(snapAngle(20)).toBe(20);
    expect(snapAngle(100, 90, 5)).toBe(100);
    expect(snapAngle(88, 90, 5)).toBe(90);
  });
});
