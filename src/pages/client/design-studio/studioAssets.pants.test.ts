import { describe, it, expect } from 'vitest';
import { uvBakedAssetFor, bakedSleevesFor, bakedCombosFor, flatPanelNote, UV_BAKED_ASSETS } from './studioAssets';
import { uvBakedCapabilityFor } from './garmentCapabilities';

describe('pants pilot asset', () => {
  const pants = UV_BAKED_ASSETS.find(a => a.id === 'vfrb.pants-meshy.pilot01')!;
  it('stays rights_pending and hidden from customers', () => {
    expect(pants.rights).toBe('rights_pending');
    expect(uvBakedAssetFor('Pants', '', 'unisex', false)).toBeNull();
    expect(bakedSleevesFor('Pants', false)).toEqual([]);
  });
  it('opens in the pilot build for a null or empty sleeve', () => {
    expect(uvBakedAssetFor('Pants', null, null, true)).toBe(pants);
    expect(uvBakedAssetFor('Pants', undefined, 'unisex', true)).toBe(pants);
    expect(uvBakedAssetFor('Pants', 'Short', null, true)).toBeNull();
  });
  it('derives colour zones from its parts', () => {
    expect(uvBakedCapabilityFor('Pants', null, null, true)?.zones).toEqual(['legL', 'legR', 'waistband']);
  });
  it('opens Polo Shirt (short sleeve) in flat panels in the pilot build only', () => {
    expect(uvBakedAssetFor('Polo Shirt', 'Short', 'unisex', false)).toBeNull();
    expect(uvBakedAssetFor('Polo Shirt', 'Short', 'unisex', true)?.id).toBe('vfrb.polo-meshy.pilot01');
    expect(uvBakedAssetFor('Polo Shirt', 'Long', 'unisex', true)?.id).toBe('vfrb.polo-unisex-long-meshy.pilot01');
    expect(uvBakedAssetFor('Polo Shirt', 'Short', 'unisex', true)?.parts.map(p => p.node)).toEqual(['body', 'collar', 'sleeve_l', 'sleeve_r']);
  });

  it('opens Blouse and Collarless Blazer (short sleeve, female) in flat panels in the pilot build only', () => {
    for (const [g, id, nodes] of [['Blouse', 'vfrb.blouse-meshy.pilot01', ['body', 'sleeve_l', 'sleeve_r']], ['Collarless Blazer', 'vfrb.collarless-blazer-meshy.pilot01', ['body', 'sleeve_l', 'sleeve_r']]] as const) {
      expect(uvBakedAssetFor(g, 'Short', 'female', false)).toBeNull();
      expect(uvBakedAssetFor(g, 'Short', 'female', true)?.id).toBe(id);
      expect(uvBakedAssetFor(g, 'Short', 'female', true)?.parts.map(p => p.node)).toEqual(nodes);
      expect(uvBakedAssetFor(g, 'Short', 'male', true)).toBeNull();
    }
  });

  it('gives Polo Shirt a separate flat-panel asset per fit, never one shared across fits', () => {
    const ids = ['male', 'female', 'unisex'].map(f => uvBakedAssetFor('Polo Shirt', 'Short', f, true)?.id);
    expect(ids).toEqual(['vfrb.polo-male-meshy.pilot01', 'vfrb.polo-female-meshy.pilot01', 'vfrb.polo-meshy.pilot01']);
  });

  it('never lists one flat-panel asset under more than one fit', () => {
    const fits = (g: string) => bakedCombosFor(g, true).filter(c => c.sleeve === 'Short').map(c => c.fit);
    expect(fits('Scrub Top').sort()).toEqual(['female', 'male', 'unisex']);
    expect(fits('T-Shirt').sort()).toEqual(['female', 'male']);
    expect(fits('Polo Shirt').sort()).toEqual(['female', 'male', 'unisex']);
  });

  it('opens Shorts in flat panels in the pilot build only', () => {
    expect(uvBakedAssetFor('Shorts', '', 'unisex', false)).toBeNull();
    expect(uvBakedAssetFor('Shorts', null, null, true)?.id).toBe('vfrb.shorts-meshy.pilot01');
    expect(uvBakedCapabilityFor('Shorts', null, null, true)?.zones).toEqual(['legL', 'legR', 'waistband']);
  });

  it('lists flat-panel combos only when pilot assets are allowed', () => {
    expect(bakedCombosFor('Scrub Top', false)).toEqual([]);
    expect(bakedCombosFor('Scrub Top', true).some(c => c.sleeve === 'Short' && c.fit === 'unisex')).toBe(true);
    expect(bakedCombosFor('Jogger Scrub Pants', false)).toEqual([]);
    expect(bakedCombosFor('Jogger Scrub Pants', true)).toEqual([{ fit: 'unisex', sleeve: null }]);
  });
  it('explains why a garment with a panel editor is in the standard editor, and where the panels are', () => {
    expect(flatPanelNote({ garment: 'Pants', sleeve: null, fit: 'unisex' }, undefined, true)).toBeNull();
    expect(flatPanelNote({ garment: 'Pants', sleeve: null, fit: 'unisex', patterns: { body: 'checker' } } as any, undefined, true)).toMatch(/pattern/);
    expect(flatPanelNote({ garment: 'Pants', sleeve: null, fit: 'unisex', inspirationId: 'x' } as any, undefined, true)).toMatch(/template or reference/);
    expect(flatPanelNote({ garment: 'Scrub Top', sleeve: '3/4', fit: 'male' }, undefined, true)).toMatch(/Short sleeve/);
    expect(flatPanelNote({ garment: 'Pants', sleeve: null, fit: 'unisex' }, undefined, false)).toBeNull();
  });

  it('pairs the legs so Apply to both legs can reach the other colour key', async () => {
    const { PART_PAIR } = await import('./pilotPanels');
    const a = uvBakedAssetFor('Pants', null, null, true)!, key = (n: string) => a.parts.find(p => p.node === n)!.colorKey;
    expect(PART_PAIR.leg_l[0]).toBe('leg_r');
    expect(PART_PAIR.leg_r[0]).toBe('leg_l');
    expect(key('leg_l')).not.toBe(key('leg_r'));
  });
  it('opens Pleated Skirt in flat panels in the pilot build only', () => {
    expect(uvBakedAssetFor('Pleated Skirt', '', 'unisex', false)).toBeNull();
    expect(uvBakedAssetFor('Pleated Skirt', null, null, true)?.id).toBe('vfrb.skirt-school-meshy.pilot01');
    expect(uvBakedCapabilityFor('Pleated Skirt', null, null, true)?.zones).toEqual(['body', 'waistband']);
  });
});
