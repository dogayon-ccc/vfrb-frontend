import { describe, it, expect, vi } from 'vitest';
import { FabricImage, Rect } from 'fabric';
import { applyAdjust, readArt, isAdjusted, NO_ADJUST, kindOf } from './panelArtOps';

// A Fabric image needs an element to draw; an empty canvas is enough because these tests look at what Fabric stores, not at pixels.
const image = () => { const o = new FabricImage(document.createElement('canvas')); vi.spyOn(o, 'applyFilters').mockImplementation(() => o as any); return o; };
const types = (o: any) => o.filters.map((f: any) => f.type);

describe('image adjustments are real Fabric filters on the selected image', () => {
  it('an image starts unadjusted, and only an image reports adjustments', () => {
    const o = image();
    expect(kindOf(o)).toBe('image');
    expect(readArt(o, 1000)!.adjust).toEqual(NO_ADJUST);
    expect(isAdjusted(readArt(o, 1000)!.adjust)).toBe(false);
    expect(readArt(new Rect({ width: 10, height: 10 }), 1000)!.adjust).toBeNull();
  });

  it('applying values stores one filter per adjustment, re-renders the pixels, and reads back the same numbers', () => {
    const o = image(), vals = { b: 20, c: -30, s: 50, blur: 10, grey: true };
    applyAdjust(o, vals);
    expect(types(o).sort()).toEqual(['Blur', 'Brightness', 'Contrast', 'Grayscale', 'Saturation']);
    expect(o.applyFilters).toHaveBeenCalledTimes(1);
    expect(o.dirty).toBe(true);
    expect(readArt(o, 1000)!.adjust).toEqual(vals);
    expect(isAdjusted(readArt(o, 1000)!.adjust)).toBe(true);
  });

  it('only the adjustments that are set add a filter, and each change replaces the previous list', () => {
    const o = image();
    applyAdjust(o, { ...NO_ADJUST, b: 40 });
    expect(types(o)).toEqual(['Brightness']);
    applyAdjust(o, { ...NO_ADJUST, c: 15, grey: true });
    expect(types(o).sort()).toEqual(['Contrast', 'Grayscale']);
  });

  it('what Fabric saves carries the filters, so a saved design comes back adjusted', () => {
    const o = image();
    applyAdjust(o, { b: 25, c: 0, s: -40, blur: 0, grey: false });
    const saved = JSON.parse(JSON.stringify(o.toObject()));
    expect(saved.filters.map((f: any) => f.type).sort()).toEqual(['Brightness', 'Saturation']);
    expect(saved.filters.find((f: any) => f.type === 'Brightness').brightness).toBeCloseTo(0.25, 5);
    expect(saved.filters.find((f: any) => f.type === 'Saturation').saturation).toBeCloseTo(-0.4, 5);
  });

  it('Reset (all zero) removes every filter', () => {
    const o = image();
    applyAdjust(o, { b: 10, c: 10, s: 10, blur: 10, grey: true });
    applyAdjust(o, NO_ADJUST);
    expect(o.filters).toEqual([]);
    expect(isAdjusted(readArt(o, 1000)!.adjust)).toBe(false);
  });
});
