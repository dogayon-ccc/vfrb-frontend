// What needs the customer now, from the orders list the pages already load. No new endpoints, no invented statuses.
const CLOSED = ['completed', 'cancelled'];

export const isActiveOrder = (o: any) => !!o && !CLOSED.includes(o.status);
// VFRB proposed something and is waiting on the customer's answer.
export const awaitingReply = (o: any) => isActiveOrder(o) && o?.proposal_status === 'pending';
export const groupIsActive = (g: { pieces: any[] }) => g.pieces.some(isActiveOrder);

// Items for the shared AttentionStrip, from orders already loaded: no extra request, nothing the customer cannot act on.
export function attentionItems(orders: any[] = []) {
  const n = orders.filter(awaitingReply).length;
  return n ? [{ key: 'reply', count: n, label: n === 1 ? 'order waiting for your reply' : 'orders waiting for your reply', to: '/orders?status=reply' }] : [];
}

// Active orders first, finished ones after; each keeps its own order inside the caller's sort.
export function splitActive<T extends { pieces: any[] }>(groups: T[]) {
  return { active: groups.filter(groupIsActive), past: groups.filter(g => !groupIsActive(g)) };
}
