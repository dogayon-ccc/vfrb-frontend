import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { asList } from '../utils/asList';
import { fetchAllPages } from '../utils/fetchAllPages';
import { cacheGet, cacheSet, TTL } from '../utils/cache';

export type TrackedOrder = { order_id: number; status: string; created_at?: string; target_delivery_date?: string; [k: string]: unknown };

const DONE = ['completed', 'cancelled'];

// The newest order that is still moving through VFRB, same rule the dashboard uses for its featured order.
export const pickActive = (orders: TrackedOrder[]): TrackedOrder | null =>
  [...orders]
    .filter((o) => !DONE.includes(o.status))
    .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())[0] ?? null;

// Feeds the rail's "Active order" card. Uses the dashboard's cached order list when there is one; otherwise it asks once,
// a moment after the page has loaded, so it never competes with the page's own request.
export default function useActiveOrder(): TrackedOrder | null {
  const { pathname } = useLocation();
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  useEffect(() => {
    let live = true;
    const cached = cacheGet('orders_list');
    if (cached) { setOrder(pickActive(asList(cached))); return () => { live = false; }; }
    const timer = setTimeout(() => {
      // The page may have filled the cache while we waited; then there is nothing to ask for.
      const late = cacheGet('orders_list');
      if (late) { if (live) setOrder(pickActive(asList(late))); return; }
      fetchAllPages('/api/customer/orders')
        .then((list: TrackedOrder[]) => { cacheSet('orders_list', list, TTL.ORDERS); if (live) setOrder(pickActive(list)); })
        .catch(() => { /* the card is optional; the pages show their own errors */ });
    }, 900);
    return () => { live = false; clearTimeout(timer); };
  }, [pathname]);
  return order;
}
