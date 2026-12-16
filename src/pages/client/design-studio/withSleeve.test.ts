import { describe, it, expect } from 'vitest';
import { withSleeve } from './PartControls';
import { familyFor } from './garmentCatalog';
import { uvBakedAssetFor } from './studioAssets';

describe('sleeve switch in the panel editor', () => {
  it('keeps the fit when a flat-panel asset exists for the new sleeve', () => {
    const c = { garment: 'Scrub Top', sleeve: '3/4', fit: 'female' };
    const next = withSleeve(c, 'Short', familyFor(c.garment), !!uvBakedAssetFor(c.garment, 'Short', c.fit, true));
    expect(next.fit).toBe('female');
  });
});

describe('flat-panel registry', () => {
  it('lists every asset id once', async () => {
    const { UV_BAKED_ASSETS } = await import('./studioAssets');
    const ids = UV_BAKED_ASSETS.map((a: any) => a.id);
    expect(ids.length).toBe(new Set(ids).size);
  });
  it('Mandarin Collar Short has female and male flat panels and no unisex one', () => {
    expect(uvBakedAssetFor('Mandarin Collar', 'Short', 'female', true)?.id).toBe('vfrb.mandarin-short-female-meshy.pilot01');
    expect(uvBakedAssetFor('Mandarin Collar', 'Short', 'male', true)?.id).toBe('vfrb.mandarin-short-male-meshy.pilot01');
    expect(uvBakedAssetFor('Mandarin Collar', 'Short', 'unisex', true)).toBeFalsy();
  });
});
