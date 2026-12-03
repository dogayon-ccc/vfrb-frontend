import { describe, it, expect } from 'vitest';
import { classifyPhoto, NOT_A_MATERIAL_PHOTO } from './materialImage';

const own = { cloudPrefix: 'https://res.cloudinary.com/vfrb-demo/', origin: 'https://app.example.test' };

describe('classifyPhoto', () => {
  it('no URL → sketch', () => {
    expect(classifyPhoto(null, own)).toEqual({ kind: 'sketch', src: null });
    expect(classifyPhoto('', own).kind).toBe('sketch');
  });
  it('VFRB Cloudinary account and /storage uploads → vfrb', () => {
    expect(classifyPhoto('https://res.cloudinary.com/vfrb-demo/image/upload/navy.jpg', own).kind).toBe('vfrb');
    expect(classifyPhoto('https://api.example.test/storage/materials/navy.jpg', own).kind).toBe('vfrb');
  });
  it("another company's Cloudinary account is not VFRB's", () => {
    expect(classifyPhoto('https://res.cloudinary.com/someone-else/image/upload/x.jpg', own).kind).toBe('sketch');
  });
  it('seeded /material-images/ files → reference, never vfrb', () => {
    const r = classifyPhoto('https://api.example.test/material-images/MAT-FAB-002.webp', own);
    expect(r.kind).toBe('reference');
    expect(r.src).toContain('MAT-FAB-002.webp');
  });
  it('reference photos can be switched off without hiding VFRB photos', () => {
    expect(classifyPhoto('https://api.example.test/material-images/MAT-FAB-002.webp', { ...own, showReference: false }).kind).toBe('sketch');
    expect(classifyPhoto('https://api.example.test/storage/materials/navy.jpg', { ...own, showReference: false }).kind).toBe('vfrb');
  });
  it.each([...NOT_A_MATERIAL_PHOTO])('seeded %s is not a picture of the material → sketch', (code) => {
    expect(classifyPhoto(`https://api.example.test/material-images/${code}.webp`, own).kind).toBe('sketch');
  });
  it('unknown hosts and unparseable URLs are not shown', () => {
    expect(classifyPhoto('https://cdn.random.test/a.jpg', own).kind).toBe('sketch');
    expect(classifyPhoto('http://', { ...own, origin: 'not a url' }).kind).toBe('sketch');
  });
});
