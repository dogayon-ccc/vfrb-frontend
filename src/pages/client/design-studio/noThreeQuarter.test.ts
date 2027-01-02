import { describe, expect, it } from 'vitest';
import { CATALOG } from './garmentCatalog';
import { CUSTOM_SLEEVES, PARAM_FAMILIES } from './customGarment';
import { UV_BAKED_ASSETS } from './studioAssets';
import { combosFor } from './GarmentPicker';

// 3/4 sleeves were withdrawn for new designs; old saved designs and orders still read.
describe('no 3/4 sleeve can be picked', () => {
  it('is in no family style or template combination', () => {
    const fams = CATALOG.flatMap(c => c.families);
    expect(fams.flatMap(f => f.styles)).not.toContain('3/4');
    expect(fams.flatMap(f => combosFor(f).map(c => c.sleeve))).not.toContain('3/4');
  });
  it('is in no custom, rebuilt or baked garment', () => {
    expect(CUSTOM_SLEEVES.map(([id]) => id)).not.toContain('3/4');
    expect(Object.values(PARAM_FAMILIES).flatMap((f: any) => f.sleeves ?? [])).not.toContain('3/4');
    expect(UV_BAKED_ASSETS.map(a => a.sleeve)).not.toContain('3/4');
  });
});
