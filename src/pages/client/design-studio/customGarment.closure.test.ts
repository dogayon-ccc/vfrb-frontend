import { describe, expect, it } from 'vitest';
import { CUSTOM_TOP, normalizeCustom, topOptionsFor, describeCustom } from './customGarment';

const base = { neckline: 'polo', length: 50, fit: 50, hem: 'straight' };

describe('build-your-own closure and pockets', () => {
  it('leaves an older spec untouched', () => expect(normalizeCustom(base, CUSTOM_TOP)).toEqual(base));
  it('sets the chosen button count', () => {
    for (const n of [1, 2, 3]) expect(topOptionsFor({ ...base, closure: String(n) }).placket.buttons).toBe(n);
  });
  it('draws a zip, or no opening', () => {
    expect(topOptionsFor({ ...base, closure: 'zip' }).placket.zip).toBe(true);
    expect(topOptionsFor({ ...base, closure: 'none' }).placket).toBeNull();
  });
  it('adds the chosen pockets and lists them', () => {
    expect(topOptionsFor({ ...base, pocket: 'lower' }).lowerPockets).toBeTruthy();
    expect(describeCustom(CUSTOM_TOP, { ...base, closure: 'zip', pocket: 'chest' })).toEqual(expect.arrayContaining(['Closure: Zipper', 'Pockets: Chest']));
  });
  it('drops unknown values and a zip on a notch collar', () => {
    expect(normalizeCustom({ ...base, closure: '9', pocket: 'x' }, CUSTOM_TOP)).toEqual(base);
    expect(normalizeCustom({ ...base, neckline: 'notch', closure: 'zip' }, CUSTOM_TOP).closure).toBeUndefined();
  });
});
