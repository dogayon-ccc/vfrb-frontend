// Tracing guide: an uploaded reference shown under (or, while tracing, over) the garment, locked and see-through. It is a DOM image on the
// stage, never a Fabric object, so it cannot reach the design JSON, history, exports, thumbnails or the order. It is kept for this browser
// tab only (sessionStorage), so a reload keeps it while the customer works, and nothing about it is ever sent anywhere.
export const TRACE_KEY = 'ds_trace';
export const TRACE_LIMITS = { opacity: [10, 90], scale: [25, 300], x: [-60, 60], y: [-60, 60], rotate: [-180, 180] };
const clamp = (v, [lo, hi]: number[], d) => { const n = Number(v); return Number.isFinite(n) ? Math.round(Math.min(hi, Math.max(lo, n))) : d; };

const SAFE_SRC = /^data:image\/(png|jpeg|webp);base64,/;
const other = (side: string) => (side === 'back' ? 'front' : 'back');
const asSide = (v: unknown) => (v === 'back' ? 'back' : 'front');

// One picture and where it sits, or null: an image data URL only (PNG, JPEG or WEBP, as the upload guard produces), numbers clamped.
function picture(t) {
  if (!t || typeof t !== 'object' || typeof t.src !== 'string' || !SAFE_SRC.test(t.src)) return null;
  return {
    src: t.src, name: typeof t.name === 'string' ? t.name.slice(0, 120) : 'reference',
    opacity: clamp(t.opacity, TRACE_LIMITS.opacity, 45), scale: clamp(t.scale, TRACE_LIMITS.scale, 100),
    x: clamp(t.x, TRACE_LIMITS.x, 0), y: clamp(t.y, TRACE_LIMITS.y, 0), rotate: clamp(t.rotate, TRACE_LIMITS.rotate, 0),
  };
}
// A safe guide or null. `side` is the view the first picture shows, `other` the picture of the opposite view (optional),
// `pick` a view the customer chose to keep on screen (null = follow the garment). A guide saved before views existed reads as front.
export function normalizeTrace(t) {
  const main = picture(t);
  if (!main) return null;
  return {
    ...main, hidden: t.hidden === true, over: t.over === true, side: asSide(t.side), other: picture(t.other),
    pick: t.pick === 'front' || t.pick === 'back' ? t.pick : null,
  };
}
export const guideSide = (t, face?: string) => t?.pick ?? asSide(face);
export const pictureFor = (t, side: string) => (!t ? null : asSide(t.side) === side ? t : t.other ?? null);
// What to draw over the garment's `face`: that view's own picture, never the other view's.
export function guideFor(t, face?: string) {
  const side = guideSide(t, face), pic = pictureFor(t, side);
  return pic ? { ...pic, hidden: t.hidden, over: t.over, side } : null;
}
export function patchPicture(t, side: string, patch) {
  if (!t) return t;
  if (asSide(t.side) === side) return { ...t, ...patch };
  return t.other ? { ...t, other: { ...t.other, ...patch } } : t;
}
export const addOtherView = (t, pic: { src: string; name: string }) => (t ? { ...t, other: pic, pick: null } : t);
export function removeView(t, side: string) {
  if (!t) return null;
  if (asSide(t.side) !== side) return { ...t, other: null, pick: null };
  return t.other ? { ...t.other, side: other(side), hidden: t.hidden, over: t.over, other: null, pick: null } : null;
}
// The customer labelled the views the wrong way round: swap them, each picture keeping its own position.
export const swapViews = t => (t ? { ...t, side: other(asSide(t.side)), pick: null } : t);

export function readTrace() {
  try { return normalizeTrace(JSON.parse(sessionStorage.getItem(TRACE_KEY) || 'null')); } catch { return null; }
}
// False when the browser could not keep the guide; the older copy is dropped so a reload never brings back a stale picture.
export function writeTrace(t) {
  try { if (t) sessionStorage.setItem(TRACE_KEY, JSON.stringify(t)); else sessionStorage.removeItem(TRACE_KEY); return true; }
  catch { try { sessionStorage.removeItem(TRACE_KEY); } catch { /* storage blocked */ } return false; }
}
// Box of the guide inside the artboard (canvas logical px): fitted to the artboard, then scaled and offset by % of its size.
export function traceBox(t, w, h, natural) {
  const nw = natural?.w || w, nh = natural?.h || h, fit = Math.min(w / nw, h / nh) * (t.scale / 100);
  const bw = nw * fit, bh = nh * fit;
  return { left: (w - bw) / 2 + (t.x / 100) * w, top: (h - bh) / 2 + (t.y / 100) * h, width: bw, height: bh };
}
