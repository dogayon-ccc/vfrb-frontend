// Search rows for the invoice order picker: id, customer, garment and status all match.
const norm = (v: unknown) => String(v ?? '').toLowerCase().trim();

export function filterOrders(list: any[], query: string, limit = 50): any[] {
  const q = norm(query).replace(/^#/, '');
  const rows = [...list].sort((a, b) => Number(b?.order_id ?? 0) - Number(a?.order_id ?? 0));
  if (!q) return rows.slice(0, limit);
  return rows.filter(o => [o.order_id, o.customer_name, o.garment_type, o.status, o.po_reference].some(f => norm(f).includes(q))).slice(0, limit);
}
