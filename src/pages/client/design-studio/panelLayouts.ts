// Ready-made layouts on the baked garment's flat panels: the same LAYOUTS as the classic editor, fitted to the panel outlines.
import * as fabric from 'fabric';
import { bboxOf, frameSize, type Frame, type PanelSide, type SvgPanel } from './pilotPanels';
import { makeShape } from './overlayTools';
import { webFontFor } from './studioFonts';
import type { Pt, ZoneSet } from './zoneMap';
import type { Placed } from './layoutLibrary';

// Largest ring of a traced outline, mirrored into canvas px exactly as the panel is drawn (see panelSpots).
function ringOf(d: string, f: Frame, k: number): Pt[] {
  let best: Pt[] = [], area = 0;
  for (const sub of d.split(/(?=M)/)) {
    const n = (sub.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number), pts: Pt[] = [];
    for (let i = 0; i + 1 < n.length; i += 2) pts.push([(f.x1 - n[i]) * k, (f.y1 + n[i + 1]) * k]);
    const b = bboxOf(sub), a = b ? (b.x1 - b.x0) * (b.y1 - b.y0) : 0;
    if (pts.length > 2 && a > area) { best = pts; area = a; }
  }
  return best;
}

// Layout zones for one side. sleeveL is the wearer's left; lrSwap assets name their parts the other way round.
export function panelZones(panels: readonly SvgPanel[], side: PanelSide, frame: Frame, canvasW: number, swap = false): ZoneSet {
  const k = canvasW / frameSize(frame).w, zones: ZoneSet = {};
  const parts = { body: 'body', collar: 'collar', sleeveL: swap ? 'sleeve_r' : 'sleeve_l', sleeveR: swap ? 'sleeve_l' : 'sleeve_r' };
  for (const [key, part] of Object.entries(parts)) {
    const rings = panels.filter(p => p.side === side && p.part === part).map(p => ringOf(p.d, frame, k)).filter(r => r.length);
    const size = (r: Pt[]) => { const xs = r.map(p => p[0]), ys = r.map(p => p[1]); return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); };
    const poly = rings.sort((a, b) => size(b) - size(a))[0];
    if (!poly) continue;
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), l = Math.min(...xs), t = Math.min(...ys);
    zones[key] = { key, poly, box: { l, t, w: Math.max(...xs) - l, h: Math.max(...ys) - t } };
  }
  return zones;
}

const fontOf = (label?: string) => webFontFor(label)?.css ?? 'Arial, sans-serif';
// What ensureFonts needs, so text is first measured with its real face.
export const layoutFonts = (items: Placed[]) => items.filter(i => i.kind === 'text').map(i => ({ text: i.text, fontFamily: fontOf(i.font), fontWeight: 700 }));

// Layout inks are picked for light cloth: on cloth too close to the navy ink, navy and white trade places so nothing disappears.
const INK = '#1B2A4A', WHITE = '#FFFFFF';
const lum = (hex: string) => [1, 3, 5].reduce((sum, i, n) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return sum + [0.2126, 0.7152, 0.0722][n] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4); }, 0);
export function inkFor(items: Placed[], cloth: string): Placed[] {
  if ((lum(cloth) + 0.05) / (lum(INK) + 0.05) >= 1.8) return items;
  return items.map(i => ({ ...i, color: i.color.toUpperCase() === INK ? WHITE : i.color.toUpperCase() === WHITE ? INK : i.color }));
}

// One editable layer per layout item, sized and placed as the preview shows it.
export function layoutObjects(layoutName: string, items: Placed[]): fabric.FabricObject[] {
  return items.map(it => {
    const at = { left: it.x, top: it.y, originX: 'center' as const, originY: 'center' as const, angle: it.angle ?? 0, fill: it.color };
    let o: any;
    if (it.kind === 'text') {
      o = new fabric.FabricText(it.text ?? '', { ...at, fontSize: it.size, fontWeight: 700, fontFamily: fontOf(it.font), textAlign: 'center' });
      if (o.width > it.width) o.set({ scaleX: it.width / o.width, scaleY: it.width / o.width });
    } else {
      o = makeShape(fabric, it.shape!, at, it.color) as any;
      const sx = it.width / (o.width || 1), sy = it.shape === 'circle' ? sx : it.shape === 'line' ? 1 : it.drawH / (o.height || 1);
      o.set({ scaleX: sx, scaleY: sy });
    }
    o.set({ layerName: `${layoutName}: ${it.name}` }); o.setCoords();
    return o as fabric.FabricObject;
  });
}
