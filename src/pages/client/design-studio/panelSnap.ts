// Snap guides for the flat panels: a piece being dragged snaps to the panel centre and to the edges and centres of the other pieces; Alt turns it off.
import type { Canvas as FabricCanvas, FabricObject } from 'fabric';
import { snapBox, toBox, SNAP_PX, type Guides } from './panelGeometry';

const NONE: Guides = { x: [], y: [] };

export function attachSnap(c: FabricCanvas, scale: () => number): () => void {
  let guides: Guides = NONE;
  const targets = (moving: FabricObject): Guides => {
    const skip = new Set<FabricObject>(/^activeselection$/i.test(moving.type) ? (moving as unknown as { getObjects: () => FabricObject[] }).getObjects() : [moving]);
    const x = [c.getWidth() / 2], y = [c.getHeight() / 2];
    for (const o of c.getObjects()) { if (skip.has(o) || !o.visible) continue; const b = toBox(o.getBoundingRect()); x.push(b.l, (b.l + b.r) / 2, b.r); y.push(b.t, (b.t + b.b) / 2, b.b); }
    return { x, y };
  };
  const moving = (e: { target?: FabricObject; e?: MouseEvent }) => {
    const o = e.target; if (!o || e.e?.altKey) { guides = NONE; return; }
    o.setCoords(); // Fabric only refreshes the cached corners when a drag ends, so measure from fresh ones
    const s = snapBox(toBox(o.getBoundingRect()), targets(o), SNAP_PX / Math.max(scale(), 0.05));
    if (s.dx || s.dy) { o.set({ left: (o.left ?? 0) + s.dx, top: (o.top ?? 0) + s.dy }); o.setCoords(); }
    guides = s.guides;
  };
  const clear = () => { if (guides !== NONE && (guides.x.length || guides.y.length)) { guides = NONE; c.requestRenderAll(); } else guides = NONE; };
  const draw = ({ ctx }: { ctx: CanvasRenderingContext2D }) => {
    if (!guides.x.length && !guides.y.length) return;
    const k = 1 / Math.max(scale(), 0.05);
    ctx.save(); ctx.strokeStyle = '#ff3d81'; ctx.lineWidth = 1.5 * k; ctx.setLineDash([6 * k, 4 * k]); ctx.beginPath();
    for (const x of guides.x) { ctx.moveTo(x, 0); ctx.lineTo(x, c.getHeight()); }
    for (const y of guides.y) { ctx.moveTo(0, y); ctx.lineTo(c.getWidth(), y); }
    ctx.stroke(); ctx.restore();
  };
  c.on('object:moving', moving as never); c.on('mouse:up', clear); c.on('after:render', draw as never);
  return () => { c.off('object:moving', moving as never); c.off('mouse:up', clear); c.off('after:render', draw as never); };
}
