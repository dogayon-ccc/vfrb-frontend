// Exact full balance from GET /api/admin/orders/{id}: agreed total minus what is already recorded.
export const PAYMENT_BANKS = ['BDO', 'Metrobank'] as const;
export type BalanceState = { state: 'loading' | 'no_total' | 'settled' | 'due'; total: number; paid: number; balance: number; amount: string };

export function outstandingBalance(order: any | null | undefined): BalanceState {
  if (!order) return { state: 'loading', total: 0, paid: 0, balance: 0, amount: '' };
  const txn = order.transactions?.[0] ?? null;
  const rawTotal = txn?.amount_total ?? order.agreed_total;
  if (rawTotal == null || Number(rawTotal) <= 0) return { state: 'no_total', total: 0, paid: 0, balance: 0, amount: '' };
  const total = Math.round(Number(rawTotal) * 100) / 100;
  const paid = Math.round(Number(txn?.amount_paid ?? 0) * 100) / 100;
  const balance = Math.max(0, Math.round((total - paid) * 100) / 100);
  return { state: balance > 0 ? 'due' : 'settled', total, paid, balance, amount: balance > 0 ? balance.toFixed(2) : '' };
}
export const peso = (n: number) => `₱${n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Payment can be sent only with an exact balance, an approved bank, and staff having checked the bank receipt.
export function canRecordPayment(b: BalanceState, bank: string, receiptChecked: boolean) {
  return b.state === 'due' && (PAYMENT_BANKS as readonly string[]).includes(bank) && receiptChecked;
}
