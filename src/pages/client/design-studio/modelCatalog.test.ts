import { describe, it, expect } from 'vitest';
import { modelLibrary } from './modelCatalog';

describe('modelLibrary', () => {
  it('pilot off: pending flat-panel assets stay approximate-3D cards', () => {
    expect(modelLibrary(false).filter(c => c.kind === 'panels').every(c => !/polo|button/i.test(c.name))).toBe(true);
  });
  it('pilot on: Polo and Button-Down cards open as flat panels', () => {
    const cards = modelLibrary(true);
    for (const n of [/polo/i, /button.?down/i]) expect(cards.some(c => n.test(c.name) && c.kind === 'panels')).toBe(true);
  });
});
