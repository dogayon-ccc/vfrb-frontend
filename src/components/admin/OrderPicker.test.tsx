import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import OrderPicker from './OrderPicker';
import { filterOrders } from '../../utils/orderPicker';
import { cacheClear } from '../../utils/cache';

const ORDERS = [
  { order_id: 3, customer_name: 'Maria Santos', garment_type: 'blouse', status: 'pending', quantity_ordered: 40, created_at: '2026-11-01' },
  { order_id: 12, customer_name: 'Jun Dela Cruz', garment_type: 'polo', status: 'completed', quantity_ordered: 100, created_at: '2026-11-05' },
];

describe('filterOrders', () => {
  it('lists newest first with an empty query', () => expect(filterOrders(ORDERS, '').map(o => o.order_id)).toEqual([12, 3]));
  it('matches id, customer and status', () => {
    expect(filterOrders(ORDERS, '#12').map(o => o.order_id)).toEqual([12]);
    expect(filterOrders(ORDERS, 'maria').map(o => o.order_id)).toEqual([3]);
    expect(filterOrders(ORDERS, 'completed').map(o => o.order_id)).toEqual([12]);
  });
  it('returns nothing for an unknown term', () => expect(filterOrders(ORDERS, 'zzz')).toEqual([]));
});

describe('OrderPicker', () => {
  let mock: MockAdapter;
  beforeEach(() => { cacheClear(); mock = new MockAdapter(axios); });

  it('shows order choices on focus without typing, then picks one', async () => {
    mock.onGet('/api/admin/orders').reply(200, { data: ORDERS, total: 2 });
    const onPick = vi.fn();
    render(<OrderPicker value="" onChange={() => {}} onPick={onPick} onEnter={() => {}} />);
    await userEvent.click(screen.getByRole('combobox'));
    const opts = await screen.findAllByRole('option');
    expect(opts).toHaveLength(2);
    expect(opts[0]).toHaveTextContent('#12');
    expect(opts[0]).toHaveTextContent('Jun Dela Cruz');
    await userEvent.click(opts[1]);
    expect(onPick).toHaveBeenCalledWith('3');
  });

  it('shows an error with a retry when the list cannot load', async () => {
    mock.onGet('/api/admin/orders').replyOnce(500).onGet('/api/admin/orders').reply(200, { data: ORDERS });
    render(<OrderPicker value="" onChange={() => {}} onPick={() => {}} onEnter={() => {}} />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(2));
  });

  it('shows an empty state when nothing matches', async () => {
    mock.onGet('/api/admin/orders').reply(200, { data: ORDERS });
    render(<OrderPicker value="zzz" onChange={() => {}} onPick={() => {}} onEnter={() => {}} />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(await screen.findByText(/No matching order/)).toBeInTheDocument();
  });
});
