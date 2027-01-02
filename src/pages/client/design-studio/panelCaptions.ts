// Caption anchors for each flat piece: bottom-centre of the part's outline as a fraction of the frame, mirrored like the bake canvas.
import { bboxOf, frameSize, partLabel, type Frame, type PanelSide, type SvgPanel } from './pilotPanels.ts';

export interface PieceCaption { part: string; text: string; fx: number; fy: number }

const SKIP = new Set(['chest_pocket', 'lower_pockets', 'pocket', 'pockets', 'fly', 'drawstring', 'cuffs', 'neck_band', 'collar']);
const OWN: Record<string, string> = { skirt_body: 'Skirt', waistband: 'Waistband' };

export function pieceCaptions(panels: readonly SvgPanel[], f: Frame, side: PanelSide, a: { lrSwap?: boolean; parts?: readonly { node: string }[] }): PieceCaption[] {
  const { w, h } = frameSize(f), by = new Map<string, Frame>();
  // A side-projected sleeve is one piece that covers the whole sleeve, so it only appears on the front.
  const sleevesOnFront = side === 'back' && !!a.parts?.some(p => p.node === 'sleeve_l') && !panels.some(p => p.part === 'sleeve_l');
  for (const p of panels) {
    const b = bboxOf(p.d);
    if (!b || SKIP.has(p.part)) continue;
    const o = by.get(p.part);
    by.set(p.part, o ? { x0: Math.min(o.x0, b.x0), x1: Math.max(o.x1, b.x1), y0: Math.min(o.y0, b.y0), y1: Math.max(o.y1, b.y1) } : b);
  }
  return [...by].map(([part, b]) => ({
    part, text: part === 'body' ? (side === 'front' ? 'Front' : sleevesOnFront ? 'Back (sleeves are on Front)' : 'Back') : OWN[part] ?? partLabel(a, part),
    fx: (f.x1 - (b.x0 + b.x1) / 2) / w, fy: (f.y1 + b.y1) / h,
  }));
}
