import { describe, it, expect } from 'vitest';
import { fitNote } from './fitNote';
import { scannedEntryFor } from './garmentCapabilities';

const models = (m: Record<string, string | null>) => (f: string) => (m[f] ? { id: m[f]! } : null);

describe('fitNote', () => {
  it('says nothing when there is only one fit to choose', () => {
    expect(fitNote(['unisex'], 'unisex', models({ unisex: 'a' }))).toBe('');
    expect(fitNote([], 'unisex', models({}))).toBe('');
  });
  it('says sizing only when every fit uses one model', () => {
    expect(fitNote(['female', 'male'], 'male', models({ female: 'same', male: 'same' }))).toBe('sizing only; every fit shares one 3D preview');
  });
  it('says there is no 3D when no fit has a model', () => {
    expect(fitNote(['female', 'male'], 'male', models({ female: null, male: null }))).toBe('sizing only; no 3D preview for this garment');
  });
  it('says each fit has its own model when the models differ, and flags a fit that has none', () => {
    const m = models({ female: 'w', male: null, unisex: 'u' });
    expect(fitNote(['female', 'male', 'unisex'], 'female', m)).toBe('each fit has its own pattern and 3D preview');
    expect(fitNote(['female', 'male', 'unisex'], 'male', m)).toBe('each fit has its own pattern; this fit has no 3D preview');
  });
  it('matches the real Scrub Top 3/4: Women and Unisex are different 3D models, so the old "not a different 3D model" claim was wrong', () => {
    const of = (f: string) => scannedEntryFor('Scrub Top', '3/4', f);
    expect(of('female')?.id).not.toBe(of('unisex')?.id);
    expect(fitNote(['female', 'male', 'unisex'], 'unisex', of)).toBe('each fit has its own pattern and 3D preview');
    expect(fitNote(['female', 'male', 'unisex'], 'male', of)).toMatch(/no 3D preview/);
  });
});
