import { describe, it, expect } from 'vitest';
import { UV_BAKED_ASSETS, uvBakedAssetFor, bakedSleevesFor, bakedCombosFor } from './studioAssets';
import { partColourRow } from './panelFlat';

const NAMES = ['Keyhole Blouse', 'Vest Blouse', 'Ankle Trousers', 'Utility Shirt', 'Scarf-Tie Blouse', 'Double-Breasted Blazer', 'Notched Sheath Dress', 'Scrub Top', 'T-Shirt', 'Round Neck', 'Button-Down', 'Polo Shirt', 'Mandarin Collar', 'Blouse', 'Collarless Blazer', 'Blazer', 'Lab Coat', 'Pants', 'Shorts', 'Pleated Skirt', 'Jogger Scrub Pants', 'Skirt', 'Dress', 'Maternity Tunic Dress', 'Barong Shirt', 'Two-Tone Shirt', "Men's Slacks", 'Jack Shirt', 'Asymmetric Collar Blouse', 'Short-Sleeve Notch Jacket', 'Peplum Top', 'Pantsuit Trousers', 'Creased Trousers', 'Midi Pencil Skirt', 'Lab Coverall', 'Mandarin Blouse', 'Belted Shift Dress', 'V-Neck Button Jacket', 'Mandarin Wrap Tunic', 'Keyhole Belted Dress', 'Open-Front Blazer', 'Belted Tunic Blouse'];
const nameOf = (a: any) => NAMES.find(n => a.garment.test(n))!;

// With the pilot flag on, the baked Round Neck Long replaces the plain tee block; without it the tee still opens.
const SUPERSEDED: Record<string, string> = { 'vfrb.tee.long': 'vfrb.roundneck-long-meshy.pilot01' };

describe('flat-panel resolution (saved designs reopen on the same asset)', () => {
  it('every asset resolves from its own garment, sleeve and fit', () => {
    for (const a of UV_BAKED_ASSETS as any[]) for (const fit of a.fits)
      expect(uvBakedAssetFor(nameOf(a), a.sleeve, fit, true)?.id, `${a.id} / ${fit}`).toBe(SUPERSEDED[a.id] ?? a.id);
  });
  it('without the pilot flag Round Neck Long still opens the approved tee', () => {
    expect(uvBakedAssetFor('Round Neck', 'Long', 'female', false)?.id).toBe('vfrb.tee.long');
  });
  it('a style is listed once even when two assets share it', () => {
    const sl = bakedSleevesFor('Round Neck', true), co = bakedCombosFor('Round Neck', true).map(c => `${c.fit}|${c.sleeve}`);
    expect(new Set(sl).size).toBe(sl.length);
    expect(new Set(co).size).toBe(co.length);
  });
  it('only male, female or unisex are ever registered', () => {
    for (const a of UV_BAKED_ASSETS as any[]) for (const f of a.fits) expect(['male', 'female', 'unisex']).toContain(f);
  });
  it('a fit with no asset never falls back to another fit', () => {
    expect(uvBakedAssetFor('Mandarin Collar', 'Short', 'unisex', true)).toBeFalsy();
    expect(uvBakedAssetFor('Polo Shirt', 'Short', 'female', true)?.id).toBe('vfrb.polo-female-meshy.pilot01');
    expect(uvBakedAssetFor('Scrub Top', '3/4', 'male', true)).toBeFalsy();
  });
});

import { flatPanelNote } from './studioAssets';
describe('flat-panel note', () => {
  it('names every covered fit, not just the first registered one', () => {
    const n = flatPanelNote({ garment: 'Polo Shirt', sleeve: 'Sleeveless', fit: 'male' }, undefined, true)!;
    expect(n).toContain('Men'); expect(n).toContain('Women'); expect(n).toContain('Unisex'); expect(n).toContain('Short sleeve');
  });
  it('is silent for a garment with no panel editor', () => { expect(flatPanelNote({ garment: 'Jack Shirt', sleeve: null, fit: 'male' }, undefined, true)).toBeNull(); });
});

describe('spec sheet colour names', () => {
  it('names each leg by the wearer side, as the editor does', () => {
    const a = uvBakedAssetFor('Pantsuit Trousers', '', 'female', true)!;
    expect(partColourRow(a, { legL: '#111111', legR: '#222222' }, {})).toContain('Right leg: #111111  Left leg: #222222');
  });
});
