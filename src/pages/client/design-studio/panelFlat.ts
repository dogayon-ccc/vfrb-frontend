// Flat picture of a UV-baked garment drawn straight from the design data (part colours + panel artwork). Used by the set preview,
// PNG/PDF export and order thumbnails, so none of them depends on the panel workspace being mounted.
import { StaticCanvas } from 'fabric';
import type { UvBakedAsset, PanelArt } from './studioAssets';
import { ensureFonts } from './studioFonts';
import { parsePanelSvg, cleanOutline, canvasSize, frameSize, sha256Hex, withoutCarriageReturns, pocketBackings, envelopeOf, partLabel, type PanelSide, type SvgPanel } from './pilotPanels';

export const DEFAULT_PART_COLOR = '#FFFFFF';
export const DETAIL_PARTS = new Set(['chest_pocket', 'lower_pockets', 'neck_band', 'side_pockets', 'fly', 'back_pockets', 'drawstring']);
export const POCKET_PARTS = new Set(['chest_pocket', 'lower_pockets']); // the body colour backs these rows so no gap shows beside a pocket
const ART_W = 1024; // panel artwork is stored in the coordinates of a 1024 px wide panel canvas
export const SEAM_FILL = 20; // width, on a 1024 px panel, of the same-colour spread that closes the hairline gaps between traced pieces
// The pieces that get that spread, body last so it wins where a sleeve meets it. Pockets and the neck band keep their exact outline.
export const seamPanels = (panels: SvgPanel[]) => panels.filter(p => !DETAIL_PARTS.has(p.part)).sort((a, b) => Number(a.part === 'body') - Number(b.part === 'body'));

export function partColorOf(asset: UvBakedAsset, colors: Record<string, string>, node: string): string {
  const p = asset.parts.find(x => x.node === node)!;
  return colors[p.colorKey] ?? (p.fallbackKey ? colors[p.fallbackKey] : undefined) ?? colors.body ?? DEFAULT_PART_COLOR;
}
export const partHidden = (asset: UvBakedAsset, details: Record<string, { show?: boolean }>, node: string) => {
  const p = asset.parts.find(x => x.node === node);
  return !!(p?.detail && details[p.detail]?.show === false);
};
// Spec sheet row: every visible part with the colour it is really painted in, fallbacks included.
export const partColourRow = (asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>) =>
  asset.parts.filter(p => !partHidden(asset, details, p.node)).map(p => `${partLabel(asset, p.node)}: ${partColorOf(asset, colors, p.node)}`).join('  ');

// Light fills get a dark seam line and dark fills a light one, so pockets and the neck band stay readable at any colour.
export function edgeFor(hex: string) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? 'rgba(27,42,74,0.45)' : 'rgba(255,255,255,0.5)';
}

export async function loadPanels(asset: UvBakedAsset): Promise<Record<PanelSide, SvgPanel[]>> {
  const out = { front: [] as SvgPanel[], back: [] as SvgPanel[] };
  for (const s of ['front', 'back'] as PanelSide[]) {
    const res = await fetch(asset.panelSvg[s].url);
    if (!res.ok) throw new Error(`panel ${s}: ${res.status}`);
    const buf = await res.arrayBuffer(), hash = await sha256Hex(withoutCarriageReturns(buf)); // pins are over LF bytes, so a CRLF checkout still loads
    const text = new TextDecoder().decode(buf);
    if (hash && hash !== asset.panelSvg[s].sha256) throw new Error(`panel ${s}: hash mismatch`);
    out[s] = parsePanelSvg(text).map(p => (asset.exactOutline ? p : { ...p, d: cleanOutline(p.d, p.part) }));
    if (!out[s].length) throw new Error(`panel ${s}: no outlines`);
  }
  return out;
}

export interface FlatInput {
  asset: UvBakedAsset; colors: Record<string, string>; details: Record<string, { show?: boolean }>; panels: SvgPanel[]; side: PanelSide;
}

// Paints the coloured parts into a context already sized to the panel frame.
export function paintParts(ctx: CanvasRenderingContext2D, width: number, { asset, colors, details, panels, side }: FlatInput) {
  const f = asset.frames[side], k = width / frameSize(f).w;
  ctx.save(); ctx.scale(k, k); ctx.translate(f.x1, f.y1); ctx.scale(-1, 1);
  ctx.lineJoin = 'round'; ctx.lineWidth = SEAM_FILL * (width / ART_W) / k;
  for (const p of asset.exactOutline ? [] : seamPanels(panels)) { if (partHidden(asset, details, p.part)) continue; ctx.strokeStyle = partColorOf(asset, colors, p.part); ctx.stroke(new Path2D(p.d)); }
  const body = panels.find(p => p.part === 'body');
  if (body) {
    ctx.save(); ctx.clip(new Path2D(envelopeOf(body.d))); ctx.fillStyle = partColorOf(asset, colors, 'body');
    for (const b of pocketBackings(panels.filter(p => !partHidden(asset, details, p.part)), POCKET_PARTS)) ctx.fillRect(b.x0, b.y0 - 0.03, b.x1 - b.x0, b.y1 - b.y0 + 0.06);
    ctx.restore();
  }
  for (const p of panels) {
    if (partHidden(asset, details, p.part)) continue;
    const path = new Path2D(p.d), fill = partColorOf(asset, colors, p.part), detail = DETAIL_PARTS.has(p.part);
    ctx.fillStyle = fill; ctx.fill(path);
    ctx.lineJoin = 'round'; ctx.lineWidth = (detail ? 1.25 : 4) * (width / ART_W) / k; ctx.strokeStyle = detail ? edgeFor(fill) : fill; ctx.stroke(path);
  }
  ctx.restore();
}

// The saved artwork of one side on a transparent 1024 px panel canvas (times `k`), or null when that side has none.
export async function renderArtLayer(asset: UvBakedAsset, art: PanelArt | null, side: PanelSide, k = 1): Promise<HTMLCanvasElement | null> {
  const objects = art?.[side] ?? [];
  if (!objects.length) return null;
  await ensureFonts(objects as any[]); // self-hosted faces register only when asked for
  await Promise.all(objects.map((o: any) => (o?.fontFamily ? document.fonts.load(`64px ${o.fontFamily}`).catch(() => []) : null)));
  const base = canvasSize(asset.frames[side], ART_W);
  const layer = new StaticCanvas(undefined, { width: base.width, height: base.height, enableRetinaScaling: false });
  try {
    await layer.loadFromJSON({ objects });
    layer.renderAll();
    const copy = document.createElement('canvas');
    copy.width = Math.round(base.width * k); copy.height = Math.round(base.height * k);
    copy.getContext('2d')!.drawImage(layer.toCanvasElement(k), 0, 0, copy.width, copy.height);
    return copy;
  } finally { void layer.dispose(); }
}

// One side of the garment as a PNG data URL, `height` px tall. Transparent unless a background is given.
export async function renderBakedFace(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>,
  art: PanelArt | null, side: PanelSide, height: number, background?: string): Promise<string> {
  const panels = (await loadPanels(asset))[side];
  const base = canvasSize(asset.frames[side], ART_W), k = height / base.height;
  const out = document.createElement('canvas');
  out.width = Math.round(base.width * k); out.height = Math.round(base.height * k);
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('no 2d context');
  if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, out.width, out.height); }
  paintParts(ctx, out.width, { asset, colors, details, panels, side });
  const layer = await renderArtLayer(asset, art, side, k);
  if (layer) ctx.drawImage(layer, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

export async function renderBakedFaces(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>, art: PanelArt | null, height: number, background?: string) {
  return {
    front: await renderBakedFace(asset, colors, details, art, 'front', height, background),
    back: await renderBakedFace(asset, colors, details, art, 'back', height, background),
  };
}

// Set preview for tops: sleeves and collar moved onto the body, the flat neck band left out, cropped to the garment so lengths compare truthfully.
export const wearable = (a: UvBakedAsset) => !!a.cloth || a.parts.some(p => p.node.startsWith('sleeve'));
export async function renderWornFront(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>, art: PanelArt | null, height: number): Promise<string> {
  const url = await renderBakedFace(asset, colors, details, art, 'front', height);
  const img = new Image();
  img.src = url;
  await img.decode();
  const panels = (await loadPanels(asset)).front, f = asset.frames.front, k = img.width / frameSize(f).w;
  const out = document.createElement('canvas');
  out.width = img.width; out.height = img.height;
  const ctx = out.getContext('2d')!;
  const points = (d: string) => [...d.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const outline = points(panels.find(x => x.part === 'body')?.d ?? ''), top = Math.min(...outline.map(q => q[1]));
  // Where the outline crosses height y, so a sleeve can slide until it touches the body there.
  const crossings = (pts: number[][], y: number) => pts.flatMap(([x0, y0], i) => { const [x1, y1] = pts[(i + 1) % pts.length]; return (y0 - y) * (y1 - y) < 0 ? [x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)] : []; });
  const slide = (pts: number[][], mean: number) => {
    const sleeveTop = Math.min(...pts.map(q => q[1])), side = Math.sign(mean);
    const gaps = [0.08, 0.14, 0.2, 0.26].flatMap(d => {
      const s = crossings(pts, sleeveTop + d), b = crossings(outline, sleeveTop + d);
      return s.length && b.length ? [Math.min(...s.map(x => x * side)) - Math.max(...b.map(x => x * side))] : [];
    });
    return gaps.length ? Math.max(0, Math.min(...gaps) + WORN_SLEEVE_OVERLAP) : WORN_SLEEVE_SHIFT;
  };
  const rank = (part: string) => (part === 'collar' ? 2 : part === 'body' ? 1 : 0);
  for (const p of panels.filter(x => x.part !== 'neck_band').sort((a, b) => rank(a.part) - rank(b.part))) {
    const pts = points(p.d), mean = pts.reduce((a, q) => a + q[0], 0) / (pts.length || 1), ys = pts.map(q => q[1]);
    const dx = p.part.startsWith('sleeve') ? Math.sign(img.width / 2 - k * (f.x1 - mean)) * k * (asset.cloth ? WORN_SLEEVE_SHIFT : slide(pts, mean)) : 0;
    // A small collar sits over the neckline; a long lapel piece hangs from the shoulder line.
    const low = Math.min(...ys), high = Math.max(...ys), drop = high - low > 0.45 ? top - low : top + WORN_COLLAR_OVERLAP - high;
    const dy = p.part === 'collar' && Number.isFinite(top) ? Math.max(0, drop) * k : 0;
    ctx.save(); ctx.setTransform(k, 0, 0, k, dx, dy); ctx.translate(f.x1, f.y1); ctx.scale(-1, 1);
    ctx.clip(new Path2D(p.d)); ctx.setTransform(1, 0, 0, 1, dx, dy); ctx.drawImage(img, 0, 0); ctx.restore();
  }
  const body = panels.find(x => x.part === 'body');
  const neck = [...(body?.d.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g) ?? [])].map(m => [Number(m[1]), Number(m[2])]).filter(([x, y]) => Math.abs(x) < WORN_NECK.halfW && y < WORN_NECK.below).sort((a, b) => a[0] - b[0]);
  if (body && neck.length > 1 && asset.parts.some(p => p.node === 'neck_band') && !partHidden(asset, details, 'neck_band')) {
    ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0); ctx.translate(f.x1, f.y1); ctx.scale(-1, 1); ctx.clip(new Path2D(body.d));
    ctx.beginPath(); neck.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.lineWidth = WORN_NECK.width * 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = partColorOf(asset, colors, 'neck_band'); ctx.stroke(); ctx.restore();
  }
  return cropToInk(out).toDataURL('image/png');
}

const WORN_NECK = { halfW: 0.17, below: -0.5, width: 0.026 }; // where the body outline is neckline, and the rib width
const WORN_COLLAR_OVERLAP = 0.09; // how far the flat collar drops over the neckline
const WORN_SLEEVE_OVERLAP = 0.02;
const WORN_SLEEVE_SHIFT = 0.15; // panel units: the flat layout's sleeve gap plus a little overlap under the body

function cropToInk(c: HTMLCanvasElement): HTMLCanvasElement {
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height);
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 <= x0 || y1 <= y0) return c;
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(c, -x0, -y0);
  return out;
}
