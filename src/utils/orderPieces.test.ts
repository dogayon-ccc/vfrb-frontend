import { describe, it, expect } from 'vitest';
import { quantityText, pieceCount } from './orderPieces';

describe('set quantities', () => {
  it('a set order counts sets and shows the pieces', () => {
    const o = { quantity_ordered: 100, size_matrix: { top: { M: 100 }, bottom: { M: 100 } } };
    expect(quantityText(o)).toBe('100 sets (200 pieces)');
    expect(pieceCount(o)).toBe(200);
  });
  it('a size matrix sent as text and a stored Studio set read the same way', () => {
    expect(pieceCount({ quantity_ordered: '120', size_matrix: '{"top":{"S":120},"bottom":{"L":120}}' })).toBe(240);
    const studio_config = { studioSet: { kind: 'set', pieces: { top: { garment: 'Scrub Top' }, bottom: { garment: 'Pants' } } } };
    expect(pieceCount({ quantity_ordered: 100, studio_config })).toBe(200);
  });
  it('a dress and an older single order stay in pieces', () => {
    expect(quantityText({ quantity_ordered: 100, size_matrix: { full: { M: 100 } } })).toBe('100 pcs');
    expect(quantityText({ quantity_ordered: 150 })).toBe('150 pcs');
    expect(quantityText({})).toBe('0 pcs');
  });
});
