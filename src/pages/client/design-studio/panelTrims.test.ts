import { describe, it, expect } from 'vitest';
import { util } from 'fabric';
import { makeTrim, TRIMS, trimLabel } from './panelTrims';
import { layerName } from './panelArtOps';
import { PANEL_PROPS } from './panelCommon';

describe('printed trims', () => {
  it('builds every kind with its kind tag and serialises it', () => {
    for (const [k] of TRIMS) {
      const o = makeTrim(k, 100, 100) as any;
      expect(o.trim).toBe(k);
      expect(o.toObject(PANEL_PROPS).trim).toBe(k);
    }
  });
  it('labels layers as prints, not parts', () => {
    expect(layerName(makeTrim('zip', 0, 0))).toBe('Zip (print)');
    expect(trimLabel('nope')).toBeNull();
  });
  it('recolours through fill', () => {
    const o = makeTrim('patch', 0, 0) as any; o.set({ fill: '#C8102E' });
    expect(o.toObject(PANEL_PROPS).fill).toBe('#C8102E');
  });

  it('restores every kind from saved JSON with its tag, colour and stitch', async () => {
    for (const [k] of TRIMS) {
      const o = makeTrim(k, 50, 60, '#C8102E') as any;
      const [back] = (await util.enlivenObjects([JSON.parse(JSON.stringify(o.toObject(PANEL_PROPS)))])) as any[];
      expect(back.trim).toBe(k);
      expect(back.fill).toBe('#C8102E');
      expect(back.strokeDashArray).toEqual(o.strokeDashArray);
      expect(layerName(back)).toBe(`${trimLabel(k)} (print)`);
    }
  });
});
