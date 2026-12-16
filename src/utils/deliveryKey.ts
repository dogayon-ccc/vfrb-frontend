import { newKey, keepKeyAfterError } from './submitKey.ts';

export type KeyStore = { sig: string; key: string } | null;

const stable = (v: any): any => (v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((o: any, k) => { o[k] = stable(v[k]); return o; }, {})
  : v);

// One key per logical delivery intention: the same request body keeps the same key, any change starts a new intention.
export function intentKey(store: KeyStore, body: object): { store: KeyStore; key: string } {
  const sig = JSON.stringify(stable(body));
  if (store && store.sig === sig) return { store, key: store.key };
  const key = newKey();
  return { store: { sig, key }, key };
}

// Keep the key when the server may have recorded the request: no reply, 5xx, 408/429, or the 409 "being updated, try again" lock.
// A 409 "key used for a different request" and every other 4xx are definite refusals.
export function keepDeliveryKey(e: any): boolean {
  if (!e?.response) return true;
  if (e.response.status === 409) return /being updated|try again/i.test(String(e.response.data?.message ?? ''));
  return keepKeyAfterError(e);
}

// After an uncertain failure: did the server already apply this request? `before` is the delivery row the modal opened with.
export function deliveryLanded(step: string, before: any, qty: number, fresh: any): boolean {
  if (!fresh) return false;
  if (step === 'delivered') return fresh.delivery_status === 'delivered' || (qty > 0 && (Number(fresh.delivered_qty) || 0) >= (Number(before?.delivered_qty) || 0) + qty);
  if (step === 'in_transit') return fresh.delivery_status === 'in_transit';
  if (step === 'returned') return fresh.delivery_status === 'returned';
  return false;
}
