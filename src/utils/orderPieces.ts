// Pieces of a Studio order exactly as the server stores them (OrderController, studio order): studio_config.studioSet =
// { kind: 'set' | 'single', pieces: { top | bottom | full: { garment, config, preview } } }. A dress or coverall is kind 'single' with a 'full' piece.
import { withSet, setOrders } from '../pages/client/design-studio/uniformSet';
import { uid } from './uid';

export const PIECE_LABEL: Record<string, string> = { top: 'Top', bottom: 'Bottom', full: 'Full-length garment' };

const isObj = (x: any) => !!x && typeof x === 'object' && !Array.isArray(x);
export const parseConfig = (v: any): any => {
  let c = v;
  if (typeof c === 'string') { try { c = JSON.parse(c); } catch { return {}; } }
  return isObj(c) ? c : {};
};

// Both pieces of a set, or the one full garment; anything else (older orders, malformed data) is [] so callers fall back to the top-level design.
export function studioPieces(config: any) {
  const set = parseConfig(config).studioSet;
  if (!isObj(set) || !isObj(set.pieces)) return [];
  const pick = (role: string) => {
    const p = set.pieces[role];
    if (!isObj(p) || typeof p.garment !== 'string' || !p.garment) return null;
    return { role, garment: p.garment, config: isObj(p.config) ? p.config : {}, preview: typeof p.preview === 'string' && p.preview ? p.preview : null };
  };
  if (set.kind === 'set') { const top = pick('top'), bottom = pick('bottom'); return top && bottom ? [top, bottom] : []; }
  if (set.kind === 'single') { const full = pick('full'); return full ? [full] : []; }
  return [];
}
export const isStudioSet = (config: any) => studioPieces(config).length === 2;

const strip = (c: any, keys: string[]) => { const o = { ...c }; keys.forEach(k => delete o[k]); return o; };

// The design to hand back to the Studio when a customer reopens or reorders: both garments of a set, never just one,
// under a NEW set id so the new orders cannot join the old set on the server. A dress stays a single garment.
export function reorderSnapshot(source: any, orders: any[] = []) {
  const cfg = parseConfig(source?.studio_config ?? source?.config ?? source);
  const embedded = studioPieces(cfg);
  if (embedded.length === 2) {
    const [top, bottom] = embedded.map(p => strip({ ...p.config, garment: p.garment }, ['uniformSet', 'studioSet', 'previewPng']));
    return withSet(top, { id: uid(), active: 'top', pieces: { top, bottom } });
  }
  // A saved Studio set (a copy or draft) already carries both pieces in uniformSet.pieces: keep them, give the new order its own set id.
  if (isObj(cfg.uniformSet?.pieces)) return { ...strip(cfg, ['studioSet']), uniformSet: { ...cfg.uniformSet, id: uid() } };
  const real = orders.find(o => source?.order_id != null && Number(o.order_id) === Number(source.order_id)) ?? { ...source, studio_config: cfg };
  const mates = setOrders(real, orders);
  const byRole = Object.fromEntries(mates.map((o: any) => [parseConfig(o.studio_config).uniformSet?.role, parseConfig(o.studio_config)]));
  if (byRole.top && byRole.bottom) {
    const [top, bottom] = [byRole.top, byRole.bottom].map(c => strip(c, ['uniformSet', 'studioSet', 'previewPng']));
    return withSet(top, { id: uid(), active: 'top', pieces: { top, bottom } });
  }
  return strip(cfg, ['uniformSet', 'studioSet']);
}

// A set order's quantity_ordered counts sets: the server requires as many bottoms as tops, so 100 sets are 200 pieces.
const isSetOrder = (o: any) => {
  const m = parseConfig(o?.size_matrix);
  return (isObj(m.top) && isObj(m.bottom)) || isStudioSet(o?.studio_config);
};
export const pieceCount = (o: any) => Number(o?.quantity_ordered ?? 0) * (isSetOrder(o) ? 2 : 1);
export const quantityText = (o: any) => {
  const n = Number(o?.quantity_ordered ?? 0);
  return isSetOrder(o) ? `${n} sets (${pieceCount(o)} pieces)` : `${n} pcs`;
};
