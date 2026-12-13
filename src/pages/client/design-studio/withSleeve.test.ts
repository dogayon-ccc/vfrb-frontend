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
});
