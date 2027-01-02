// Printed trims for the flat panels: pockets, patches and a zip. They are artwork baked into the texture, not sewn or modelled parts.
import { Rect, Path, type FabricObject } from 'fabric';

export type TrimKind = 'patch' | 'flap' | 'welt' | 'zip' | 'badge';
export const TRIMS: [TrimKind, string][] = [
  ['patch', 'Patch pocket'], ['flap', 'Flap pocket'], ['welt', 'Welt pocket'], ['zip', 'Zip'], ['badge', 'Sew-on patch'],
];
export const TRIM_NOTE = 'Printed on the fabric. The garment model has no pocket, patch or zip geometry.';
export const trimLabel = (k: unknown): string | null => TRIMS.find(([t]) => t === k)?.[1] ?? null;

// Dark edge for stitching, derived from the fill so recolouring keeps it readable.
const stitch = '#2b2b2b';

export function makeTrim(kind: TrimKind, cx: number, cy: number, fill?: string): FabricObject {
  fill ??= kind === 'zip' ? '#C9CED6' : '#D9DEE7';
  const at = { left: cx, top: cy, originX: 'center' as const, originY: 'center' as const, fill, stroke: stitch, strokeWidth: 4, strokeUniform: true, strokeDashArray: [10, 7], trim: kind };
  if (kind === 'patch') return new Rect({ ...at, width: 150, height: 170, rx: 10, ry: 10 });
  if (kind === 'flap') return new Path('M0 0H150V170L75 205L0 170Z', { ...at, strokeLineJoin: 'round' });
  if (kind === 'welt') return new Rect({ ...at, width: 180, height: 16, rx: 4, ry: 4, strokeDashArray: [8, 6] });
  if (kind === 'zip') return new Rect({ ...at, width: 16, height: 380, rx: 3, ry: 3, strokeWidth: 6, strokeDashArray: [5, 5] });
  return new Rect({ ...at, width: 130, height: 84, rx: 8, ry: 8, strokeDashArray: [12, 6] });
}
