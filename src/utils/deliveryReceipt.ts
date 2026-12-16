import { deliveryProgress } from './deliveryQty.ts';

export const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];
export type Breakdown = Record<string, Record<string, number>>;

const rank = (s: string) => { const i = SIZE_ORDER.indexOf(s.toUpperCase()); return i === -1 ? SIZE_ORDER.length : i; };
const dateOf = (v: any) => { const d = v ? new Date(v) : null; return d && !Number.isNaN(d.getTime()) ? d : null; };
export const receiptNo = (trackingId: number | string) => String(trackingId).padStart(5, '0');

// Size lines are shown only when the saved order breakdown adds up to what this delivery carries; otherwise the split is unknown.
export function sizeLines(breakdown: Breakdown | null | undefined, deliveredQty: number) {
  if (!breakdown) return null;
  const parts = Object.entries(breakdown).filter(([, sizes]) => sizes && Object.keys(sizes).length);
  const total = parts.reduce((s, [, sizes]) => s + Object.values(sizes).reduce((a, n) => a + Number(n || 0), 0), 0);
  if (!parts.length || total <= 0 || total !== Number(deliveredQty)) return null;
  return parts.map(([component, sizes]) => ({
    component,
    cells: Object.entries(sizes).filter(([, n]) => Number(n) > 0).sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0])).map(([size, qty]) => ({ size, qty: Number(qty) })),
  }));
}

export function buildReceipt(d: any, breakdown?: Breakdown | null, today = new Date()) {
  const prog = deliveryProgress(d);
  // Pieces actually delivered; before delivery, the physical pieces ordered (not the billed sets).
  const qty = prog.already > 0 ? prog.already : prog.total;
  const when = dateOf(d.actual_delivery_date) ?? dateOf(d.expected_delivery_date) ?? dateOf(d.estimated_delivery_date) ?? today;
  return {
    no: receiptNo(d.tracking_id),
    date: when,
    deliverTo: d.customer_name ?? '',
    address: (d.delivery_address || d.customer_address || '').trim(),
    po: d.po_reference ?? '',
    orderNo: d.order_id,
    description: [d.garment_type || 'Uniform order', d.color].filter(Boolean).join(', '),
    qty,
    partial: prog.already > 0 && prog.already < prog.total ? { delivered: prog.already, ordered: prog.total } : null,
    sets: prog.setsDiffer ? { sets: prog.sets, pieces: prog.total } : null,
    sizes: sizeLines(breakdown, qty),
  };
}
