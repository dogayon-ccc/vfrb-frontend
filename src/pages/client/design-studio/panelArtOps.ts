// Artwork objects for the flat panels: shapes, font choices and what the inspector reads from a selected object.
import { Gradient, Circle, Line, Polygon, Rect, Triangle, filters as fabricFilters, type FabricObject } from 'fabric';
import { readAdjust, adjustFilters } from './overlayTools';
import { isLocked } from './panelCommon';
import { trimLabel } from './panelTrims';
import { toBox, centrePct, type Box } from './panelGeometry';
import { WEB_FONTS, webFontFor, loadFont, nearestWeight, numericWeight } from './studioFonts';

export const BASE_FONTS: [string, string][] = [['Serif', '"DM Serif Display", Georgia, serif'], ['Sans', 'Arial, Helvetica, sans-serif'], ['Bold sans', '"Arial Black", Arial, sans-serif']];
export const ALL_FONTS: [string, string][] = [...BASE_FONTS, ...WEB_FONTS.map((f): [string, string] => [f.label, f.css])];

export type ShapeKind = 'rectangle' | 'square' | 'circle' | 'triangle' | 'star' | 'diamond' | 'line' | 'dashed';
export const SHAPES: [ShapeKind, string][] = [
  ['rectangle', 'Rectangle'], ['square', 'Square'], ['circle', 'Circle'], ['triangle', 'Triangle'], ['star', 'Star'], ['diamond', 'Diamond'], ['line', 'Line'], ['dashed', 'Dashed line'],
];

// Points of a five-point star or a diamond inside a box `s` across.
export function shapePoints(kind: 'star' | 'diamond', s: number): { x: number; y: number }[] {
  if (kind === 'diamond') return [{ x: s / 2, y: 0 }, { x: s, y: s / 2 }, { x: s / 2, y: s }, { x: 0, y: s / 2 }];
  return Array.from({ length: 10 }, (_, i) => { const r = (i % 2 ? 0.22 : 0.5) * s, a = (Math.PI / 5) * i - Math.PI / 2; return { x: s / 2 + r * Math.cos(a), y: s / 2 + r * Math.sin(a) }; });
}

export function makeShape(kind: ShapeKind, cx: number, cy: number, fill = '#FFFFFF'): FabricObject {
  const at = { left: cx, top: cy, originX: 'center' as const, originY: 'center' as const, fill, strokeUniform: true };
  if (kind === 'rectangle') return new Rect({ ...at, width: 200, height: 120 });
  if (kind === 'square') return new Rect({ ...at, width: 140, height: 140 });
  if (kind === 'circle') return new Circle({ ...at, radius: 70 });
  if (kind === 'triangle') return new Triangle({ ...at, width: 150, height: 130 });
  if (kind === 'star' || kind === 'diamond') return new Polygon(shapePoints(kind, 150), at);
  return new Line([0, 0, 220, 0], { ...at, fill: '', stroke: fill, strokeWidth: 10, ...(kind === 'dashed' ? { strokeDashArray: [28, 18] } : null) });
}

export type ArtKind = 'text' | 'image' | 'shape' | 'line' | 'multi';
// Image adjustments, in the units the sliders use: b, c and s run -100..100, blur 0..100.
export interface ImageAdjust { b: number; c: number; s: number; blur: number; grey: boolean }
export const NO_ADJUST: ImageAdjust = { b: 0, c: 0, s: 0, blur: 0, grey: false };
export const isAdjusted = (a: ImageAdjust | null | undefined) => !!a && (a.b !== 0 || a.c !== 0 || a.s !== 0 || a.blur !== 0 || a.grey);
// Swaps the image's Fabric filters for the ones these values describe and re-renders its pixels. The filters are saved with the image,
// so a saved design comes back adjusted. They change the image's own pixels, so they work on any garment colour behind it.
export function applyAdjust(o: any, vals: ImageAdjust) {
  o.filters = adjustFilters({ filters: fabricFilters }, vals);
  o.applyFilters();
  o.dirty = true;
}
export interface ArtInfo {
  kind: ArtKind; text: string; fill: string; font: string; weight: number; italic: boolean; align: string; lineHeight: number; spacing: number;
  gradient: PanelGradient | null; adjust: ImageAdjust | null; outline: string; outlineWidth: number; angle: number; opacity: number; widthPct: number;
  locked: boolean; count: number; cx: number; cy: number; box: Box | null; // box and centre are in panel units and percent of the panel
}

// A two-colour fill across the artwork. Angle 0 runs left to right, 90 top to bottom.
export interface PanelGradient { from: string; to: string; angle: number }
export function gradientFill({ from, to, angle }: PanelGradient) {
  const a = (angle * Math.PI) / 180, x = Math.cos(a) / 2, y = Math.sin(a) / 2;
  return new Gradient({ type: 'linear', gradientUnits: 'percentage', coords: { x1: 0.5 - x, y1: 0.5 - y, x2: 0.5 + x, y2: 0.5 + y }, colorStops: [{ offset: 0, color: from }, { offset: 1, color: to }] });
}
export function readGradient(fill: any): PanelGradient | null {
  const stops = fill?.colorStops, c = fill?.coords;
  if (!Array.isArray(stops) || stops.length < 2 || !c) return null;
  const sorted = [...stops].sort((p, q) => p.offset - q.offset);
  return { from: String(sorted[0].color), to: String(sorted.at(-1)!.color), angle: (Math.round((Math.atan2(c.y2 - c.y1, c.x2 - c.x1) * 180) / Math.PI) + 360) % 360 };
}

export const kindOf = (o: any): ArtKind => (/^activeselection$/i.test(o.type) ? 'multi' : typeof o.text === 'string' ? 'text' : /^image$/i.test(o.type) ? 'image' : /^line$/i.test(o.type) ? 'line' : 'shape');

export function readArt(o: FabricObject | undefined, panelW: number, panelH = panelW): ArtInfo | null {
  if (!o) return null;
  const t = o as any, kind = kindOf(t), paint = kind === 'line' ? t.stroke : t.fill;
  const gradient = kind === 'line' ? null : readGradient(t.fill);
  return {
    gradient, adjust: kind === 'image' ? (readAdjust(t) as ImageAdjust) : null, kind, text: kind === 'text' ? String(t.text) : '', fill: gradient?.from ?? (typeof paint === 'string' && paint ? paint : '#000000'), font: String(t.fontFamily ?? ''),
    weight: numericWeight(t.fontWeight), italic: t.fontStyle === 'italic', align: String(t.textAlign ?? 'left'), lineHeight: t.lineHeight ?? 1.16, spacing: t.charSpacing ?? 0,
    outline: kind !== 'line' && typeof t.stroke === 'string' && t.stroke ? t.stroke : '#111111', outlineWidth: kind !== 'line' && t.stroke ? t.strokeWidth ?? 0 : 0,
    angle: Math.round(((o.angle ?? 0) % 360 + 360) % 360), opacity: o.opacity ?? 1, widthPct: Math.round((o.getScaledWidth() / panelW) * 100),
    locked: isLocked(t), count: kind === 'multi' ? (t.getObjects?.().length ?? 2) : 1, ...(box => ({ box, ...(box ? (c => ({ cx: c.x, cy: c.y }))(centrePct(box, panelW, panelH)) : { cx: 50, cy: 50 }) }))(typeof t.getBoundingRect === 'function' ? toBox(t.getBoundingRect()) : null),
  };
}

const SHAPE_NAMES: Record<string, string> = { rect: 'Rectangle', circle: 'Circle', triangle: 'Triangle', polygon: 'Star or diamond', line: 'Line', ellipse: 'Ellipse', path: 'Shape' };
// One stable key per piece, so a layer row keeps its identity while the list reorders.
const keys = new WeakMap<object, number>(); let nextKey = 1;
export const layerKey = (o: object): number => { let k = keys.get(o); if (!k) keys.set(o, (k = nextKey++)); return k; };
export const layerKind = (o: any): 'text' | 'image' | 'shape' => (typeof o.text === 'string' ? 'text' : /^image$/i.test(o.type) ? 'image' : 'shape');
export const layerName = (o: any): string => (o.layerName ? o.layerName : o.trim && trimLabel(o.trim) ? `${trimLabel(o.trim)} (print)` : typeof o.text === 'string' && o.text ? o.text.replace(/\s+/g, ' ').slice(0, 24) : SHAPE_NAMES[String(o.type).toLowerCase()] ?? 'Logo image');

// Loads the face first so the text is measured with it, and snaps to a weight the face really has.
export async function fontProps(css: string, weight: number): Promise<{ fontFamily: string; fontWeight: number }> {
  const web = webFontFor(css), w = web ? nearestWeight(web, weight) : weight;
  if (web) await loadFont(css, w);
  else await document.fonts.load(`${w} 64px ${css}`).catch(() => []);
  return { fontFamily: css, fontWeight: w };
}
export const weightsFor = (css: string): number[] => webFontFor(css)?.weights ?? [400, 700];
