// Pure list helpers for the customer's saved designs (My Designs, Dashboard): ownership, recency, sorting.
import { stampOf } from './serverTime';
import { savedDesignName, garmentLabel } from './designName';

export const DESIGN_SORTS = [
  { id: 'recent', label: 'Recently edited' },
  { id: 'name', label: 'Name A–Z' },
  { id: 'garment', label: 'Garment' },
];

export const designStamp = (d: any) => stampOf(d?.updated_at ?? d?.created_at ?? d?.at);
export const designName = (d: any) => garmentLabel(savedDesignName(d?.config) || d?.label || d?.garment || d?.config?.garment || '') || '';
const garmentOf = (d: any) => String(d?.config?.garment ?? d?.garment ?? '');

// Rows of GET /api/customer/designs: a copy or an archived (ordered) design is the customer's own; anything else is a VFRB starter.
export const isOwnDesign = (d: any) => !!d?.config?.garment && (!!d.is_copy || !!d.is_archived);
export const isStarter = (d: any) => !!d?.config?.garment && !d.is_copy && !d.is_archived;

export function sortDesigns<T>(items: T[], mode = 'recent'): T[] {
  const by = (a: any, b: any) => designStamp(b) - designStamp(a);
  const text = (f: (d: any) => string) => (a: any, b: any) => f(a).localeCompare(f(b), 'en', { sensitivity: 'base', numeric: true }) || by(a, b);
  const cmp = mode === 'name' ? text(designName) : mode === 'garment' ? text(garmentOf) : by;
  return [...items].sort(cmp);
}

// Newest own designs for the Dashboard row; the account draft is shown separately and takes one of the slots.
export function recentOwnDesigns(rows: any[], limit = 5): any[] {
  return sortDesigns(rows.filter(isOwnDesign), 'recent').slice(0, limit);
}

// "edited 3d ago" line; empty when the row carries no timestamp. `ago` is injected so this stays free of UI imports.
export const editedLine = (d: any, ago: (ts: any) => string) => (designStamp(d) ? `edited ${ago(d.updated_at ?? d.created_at ?? d.at)}` : '');

const cfgOf = (o: any) => { try { return typeof o?.studio_config === 'string' ? JSON.parse(o.studio_config) : o?.studio_config; } catch { return null; } };

// Newest live orders whose design was never archived (My Designs lists these as "In an order"); an old two-order set counts once.
export function inOrderRecents(orders: any[], rows: any[], limit = 5): any[] {
  const ids = new Set(rows.map(r => r.id)), linked = new Set(rows.map(r => r.order_id).filter(Boolean)), seen = new Set<string>();
  const stamp = (o: any) => stampOf(o?.created_at);
  return [...orders].sort((a, b) => stamp(b) - stamp(a)).filter(o => {
    const cfg = cfgOf(o);
    if (o.status === 'cancelled' || linked.has(o.order_id) || (o.design_id && ids.has(o.design_id)) || !cfg?.garment) return false;
    const sid = cfg.uniformSet?.id;
    if (!sid) return true;
    if (seen.has(sid)) return false;
    seen.add(sid);
    return true;
  }).slice(0, limit);
}
