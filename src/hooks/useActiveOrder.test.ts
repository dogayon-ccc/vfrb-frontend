import { describe, it, expect } from 'vitest';
import { pickActive } from './useActiveOrder';

const o = (order_id: number, status: string, created_at: string) => ({ order_id, status, created_at });

describe('pickActive (the order shown in the rail)', () => {
  it('is the newest order that is still moving', () => {
    expect(pickActive([o(1, 'pending', '2026-11-01'), o(2, 'confirmed', '2026-12-03'), o(3, 'pending', '2026-10-01')])?.order_id).toBe(2);
  });
  it('ignores completed and cancelled orders', () => {
    expect(pickActive([o(1, 'completed', '2026-12-09'), o(2, 'cancelled', '2026-12-08'), o(3, 'pending', '2026-01-01')])?.order_id).toBe(3);
  });
  it('is null when nothing is active, so the rail shows no card', () => {
    expect(pickActive([o(1, 'completed', '2026-12-09')])).toBeNull();
    expect(pickActive([])).toBeNull();
  });
  it('does not reorder the list it was given', () => {
    const list = [o(1, 'pending', '2026-01-01'), o(2, 'pending', '2026-02-01')];
    pickActive(list);
    expect(list.map((x) => x.order_id)).toEqual([1, 2]);
  });
});
