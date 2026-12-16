// Deliveries count physical garment pieces; quantity_ordered stays the billed unit (sets).
// A 100-set top-and-bottom order is 100 billable sets and 200 physical pieces.
export const billableSets = (d: any): number => Number(d?.quantity_ordered) || 0;

// physical_pieces comes from the server; an older server without it falls back to the billed count.
export function physicalTotal(d: any): number {
  const p = Number(d?.physical_pieces);
  return Number.isFinite(p) && p > 0 ? p : billableSets(d);
}

export function deliveryProgress(d: any, qtyNow = 0) {
  const total = physicalTotal(d);
  const sets = billableSets(d);
  const already = Number(d?.delivered_qty) || 0;
  const now = Number(qtyNow) || 0;
  const after = already + now;
  return {
    total, sets, already, now, after,
    remaining: Math.max(0, total - already),
    isPartial: total > 0 && after < total,
    isFull: total > 0 && after >= total,
    setsDiffer: sets > 0 && sets !== total,
  };
}

export const piecesText = (n: number) => `${n} piece${n === 1 ? '' : 's'}`;

// The detail GET is the authority for quantities: a field it leaves out is dropped, never kept from an older cached list row.
export const freshDelivery = (listRow: any, detail: any) => ({
  ...listRow, ...detail,
  quantity_ordered: detail?.quantity_ordered, physical_pieces: detail?.physical_pieces, delivered_qty: detail?.delivered_qty ?? 0,
});
