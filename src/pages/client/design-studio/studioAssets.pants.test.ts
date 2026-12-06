import { describe, it, expect } from 'vitest';
import { uvBakedAssetFor, bakedSleevesFor, UV_BAKED_ASSETS } from './studioAssets';
import { uvBakedCapabilityFor } from './garmentCapabilities';

describe('pants pilot asset', () => {
  const pants = UV_BAKED_ASSETS.find(a => a.id === 'vfrb.pants-straight.pilot01')!;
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
    expect(uvBakedCapabilityFor('Pants', null, null, true)?.zones).toEqual(['body', 'waistband']);
  });
});
