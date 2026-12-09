import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parsePanelSvg, pocketBackings, type SvgPanel } from './pilotPanels';
import { POCKET_PARTS } from './panelFlat';

const load = (dir: string, side: 'front' | 'back') => parsePanelSvg(readFileSync(`public/studio-assets/${dir}/panels_${side}.svg`, 'utf8'));
const box = (part: string, side: 'front' | 'back', x0: number, y0: number, x1: number, y1: number): SvgPanel =>
  ({ id: `${part}.${side}`, part, side, d: `M ${x0} ${y0} L ${x1} ${y0} L ${x1} ${y1} L ${x0} ${y1} Z` });

describe('pocket backings are side-aware', () => {
  it('the real scrub top front backs both pocket rows, its back (no pockets) backs none', () => {
    expect(pocketBackings(load('scrub-top-pilot01', 'front'), POCKET_PARTS)).toHaveLength(2);
    const back = load('scrub-top-pilot01', 'back');
    expect(back.some(p => p.part === 'body')).toBe(true);
    expect(pocketBackings(back, POCKET_PARTS)).toEqual([]);
  });

  it('a pocket from the front never paints a band across the back body', () => {
    const mixed = [box('body', 'back', 0, 0, 10, 20), box('chest_pocket', 'front', 2, 4, 5, 8)];
    expect(pocketBackings(mixed, POCKET_PARTS)).toEqual([]);
  });

  it('a pocket from the back never paints a band across the front body', () => {
    const mixed = [box('body', 'front', 0, 0, 10, 20), box('lower_pockets', 'back', 2, 12, 8, 16)];
    expect(pocketBackings(mixed, POCKET_PARTS)).toEqual([]);
  });

  it('a same-side pocket still backs its row across the body width, padded 1% and clamped to the body', () => {
    const [b] = pocketBackings([box('body', 'back', 0, 0, 10, 100), box('chest_pocket', 'back', 2, 0, 5, 50)], POCKET_PARTS);
    expect(b).toEqual({ x0: 0, x1: 10, y0: 0, y1: 51 });
  });

  it('panels without a side keep the legacy behaviour and the input is not mutated', () => {
    const legacy = [{ part: 'body', d: 'M 0 0 L 10 0 L 10 20 L 0 20 Z' }, { part: 'chest_pocket', d: 'M 2 4 L 5 4 L 5 8 L 2 8 Z' }];
    const snapshot = JSON.stringify(legacy);
    expect(pocketBackings(legacy, POCKET_PARTS)).toHaveLength(1);
    expect(JSON.stringify(legacy)).toBe(snapshot);
  });

  it('pants back pockets are not a backed pocket row on either pants asset', () => {
    expect(pocketBackings(load('pants-straight-pilot01', 'back'), POCKET_PARTS)).toEqual([]);
  });
});
