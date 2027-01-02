import { describe, it, expect } from 'vitest';
import { zoomAbout } from './panelGeometry';
import { startHistory, pushStep, moveHistory, settleStep, HISTORY_MAX_STEPS } from './panelHistory';

describe('zoom drift', () => {
  it('zooming in then out about the same anchor returns to the start, however many times', () => {
    const anchor = { x: 137, y: -64 };
    let off = { x: 30, y: -20 };
    for (let i = 0; i < 50; i++) { off = zoomAbout(off, 1.25, anchor); off = zoomAbout(off, 1 / 1.25, anchor); }
    expect(off.x).toBeCloseTo(30, 6);
    expect(off.y).toBeCloseTo(-20, 6);
  });
  it('the anchor point stays under the cursor at several scales', () => {
    for (const k of [0.5, 1.1, 2, 4]) {
      const off = { x: 12, y: 9 }, a = { x: 80, y: -40 }, n = zoomAbout(off, k, a);
      expect((a.x - n.x) / k).toBeCloseTo(a.x - off.x, 9);
      expect((a.y - n.y) / k).toBeCloseTo(a.y - off.y, 9);
    }
  });
});

describe('panel history keeps earlier snapshots intact', () => {
  it('pushing, undoing, settling and redoing never mutates a previous state', () => {
    const h0 = startHistory('a'), h1 = pushStep(h0, 'b'), h2 = pushStep(h1, 'c');
    const frozen = [h0, h1, h2].map(h => JSON.stringify(h));
    const u = moveHistory(h2, -1)!, s = settleStep(u, 'b2'), branch = pushStep(s, 'd');
    expect([h0, h1, h2].map(h => JSON.stringify(h))).toEqual(frozen);
    expect(branch.stack).toEqual(['a', 'b2', 'd']);
    expect(moveHistory(branch, 1)).toBeNull();
  });
  it('a no-op after undo keeps redo, and the step cap never leaves the cursor out of range', () => {
    let h = pushStep(pushStep(startHistory('a'), 'b'), 'c');
    h = moveHistory(h, -1)!;
    expect(pushStep(h, 'b')).toBe(h);
    for (let i = 0; i < HISTORY_MAX_STEPS * 3; i++) h = pushStep(h, `n${i}`);
    expect(h.at).toBe(h.stack.length - 1);
    expect(h.stack.length).toBeLessThanOrEqual(HISTORY_MAX_STEPS);
  });
});
