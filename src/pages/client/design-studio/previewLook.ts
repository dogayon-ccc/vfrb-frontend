// Viewing options for the 3D preview. They change how the garment is shown, never the design or the order.
export interface PreviewLook { weave: number; knit: number; wrinkles: number; folds: boolean; hanger: boolean; backdrop: string; light: 'studio' | 'daylight' }
export const DEFAULT_PREVIEW: PreviewLook = { weave: 0.6, knit: 1, wrinkles: 0.5, folds: true, hanger: false, backdrop: 'studio', light: 'studio' };

// Each backdrop is two stops (wall top, floor) plus soft window light, so a snapshot can repaint exactly what the screen shows.
export const BACKDROPS: Record<string, { label: string; top: string; bottom: string; glow: string }> = {
  studio: { label: 'Studio paper', top: '#eef0ee', bottom: '#cfd6d3', glow: 'rgba(255,255,255,0.75)' },
  window: { label: 'Window light', top: '#e9ddca', bottom: '#bda98c', glow: 'rgba(255,247,226,0.8)' },
  slate: { label: 'Dark slate', top: '#39434f', bottom: '#161b22', glow: 'rgba(190,214,230,0.22)' },
  white: { label: 'Plain white', top: '#ffffff', bottom: '#ffffff', glow: 'rgba(255,255,255,0)' },
};
export const backdropOf = (id: string) => BACKDROPS[id] ?? BACKDROPS.studio;
export const backdropCss = (id: string) => { const b = backdropOf(id); return `radial-gradient(60% 55% at 30% 22%, ${b.glow}, transparent 70%), linear-gradient(${b.top} 0%, ${b.top} 38%, ${b.bottom} 100%)`; };
export function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, id: string) {
  const b = backdropOf(id), g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, b.top); g.addColorStop(0.38, b.top); g.addColorStop(1, b.bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const r = ctx.createRadialGradient(w * 0.3, h * 0.22, 0, w * 0.3, h * 0.22, Math.max(w, h) * 0.55);
  r.addColorStop(0, b.glow); r.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, w, h);
}

const KEY = 'vfrb.studio.preview.v1';
const within = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && v >= lo && v <= hi ? v : d);
export function cleanPreview(raw: any): PreviewLook {
  const o = raw && typeof raw === 'object' ? raw : {}, d = DEFAULT_PREVIEW;
  return {
    weave: within(o.weave, 0, 1, d.weave), knit: within(o.knit, 0.6, 2.4, d.knit), wrinkles: within(o.wrinkles, 0, 1, d.wrinkles),
    folds: typeof o.folds === 'boolean' ? o.folds : d.folds, hanger: typeof o.hanger === 'boolean' ? o.hanger : d.hanger,
    backdrop: typeof o.backdrop === 'string' && o.backdrop in BACKDROPS ? o.backdrop : d.backdrop, light: o.light === 'daylight' ? 'daylight' : 'studio',
  };
}
export function loadPreview(): PreviewLook { try { return cleanPreview(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return DEFAULT_PREVIEW; } }
export function savePreview(p: PreviewLook) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* a view preference only */ } }
