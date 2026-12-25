import { describe, it, expect } from 'vitest';
import { inOrderRecents } from './designList';

const cfg = (extra: object = {}) => JSON.stringify({ garment: 'T-Shirt', ...extra });
const order = (id: number, o: object = {}) => ({ order_id: id, status: 'pending', created_at: `2026-12-0${id % 9 + 1}T00:00:00Z`, studio_config: cfg(), ...o });

describe('inOrderRecents', () => {
  it('lists newest orders first, limited', () => {
    const ids = inOrderRecents([order(1), order(2), order(3)], [], 2).map(o => o.order_id);
    expect(ids).toEqual([3, 2]);
  });
  it('skips cancelled orders and orders without a Studio design', () => {
    const list = inOrderRecents([order(1, { status: 'cancelled' }), order(2, { studio_config: null }), order(3)], []);
    expect(list.map(o => o.order_id)).toEqual([3]);
  });
  it('skips orders whose design is already a saved design', () => {
    const list = inOrderRecents([order(1, { design_id: 7 }), order(2), order(3)], [{ id: 7 }, { id: 9, order_id: 3 }]);
    expect(list.map(o => o.order_id)).toEqual([2]);
  });
  it('counts a two-order set once', () => {
    const set = { uniformSet: { id: 'abc' } };
    const list = inOrderRecents([order(1, { studio_config: cfg(set) }), order(2, { studio_config: cfg(set) }), order(3)], []);
    expect(list.map(o => o.order_id)).toEqual([3, 2]);
  });
});
