// An idempotency key must survive any failure where the server may already have saved the entry.
export function keepKeyAfterError(e: any): boolean {
  const s = e?.response?.status;
  return !e?.response || s === 408 || s === 425 || s === 429 || s >= 500;
}
// Only the server's own duplicate marker means "already saved"; any other 409 is a different conflict.
export function isDuplicateSave(e: any): boolean {
  return e?.response?.status === 409 && e.response.data?.duplicate === true;
}
export const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`).slice(0, 64);
