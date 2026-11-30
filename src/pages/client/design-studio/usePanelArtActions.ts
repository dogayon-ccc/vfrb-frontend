// Everything that changes the artwork on the active side: add, edit, order, align, place, delete, and the keyboard moves.
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { FabricImage, FabricText, Point, type FabricObject } from 'fabric';
import { PANEL_ART_MAX_OBJECTS } from './studioAssets';
import { spotScale, type PanelSpot } from './panelSpots';
import { BASE_FONTS, makeShape, type ShapeKind } from './panelArtOps';
import type { AlignEdge } from './PanelArtInspector';
import { MAX_UPLOAD, UPLOAD_TYPES, styleControls, downscaleToDataUrl } from './panelCommon';

export function usePanelArtActions({ fcs, side, readOnly, tool,   setProblem, setArtTick, syncSelection, setConfirmClear }: any) {
  const add = (o: FabricObject) => {
    const c = fcs.current[side]; if (!c || readOnly) return;
    if (c.getObjects().length >= PANEL_ART_MAX_OBJECTS) return setProblem(`The ${side} holds at most ${PANEL_ART_MAX_OBJECTS} pieces of artwork. Delete one to add another.`);
    styleControls(o); c.add(o); c.setActiveObject(o); c.requestRenderAll(); tool('select'); };
  const addShape = (kind: ShapeKind) => { const c = fcs.current[side]; if (!c) return; setProblem(null); add(makeShape(kind, c.getWidth() / 2, c.getHeight() * 0.42)); };

  const addText = async () => {
    setProblem(null);
    try { await document.fonts.load('64px "DM Serif Display"'); } catch { /* falls back to Georgia */ }
    const c = fcs.current[side]; if (!c) return;
    add(new FabricText('Your text', { left: c.getWidth() / 2, top: c.getHeight() * 0.3, originX: 'center', originY: 'center', fontSize: 72, fontFamily: BASE_FONTS[0][1], textAlign: 'center', fill: '#FFFFFF' }));
  };

  const addLogo = async (file: File | undefined) => {
    setProblem(null);
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) return setProblem('Use a PNG, JPEG or WebP image.');
    if (file.size > MAX_UPLOAD) return setProblem('That image is larger than 4 MB. Use a smaller file.');
    try {
      const img = await FabricImage.fromURL(await downscaleToDataUrl(file)), c = fcs.current[side]; if (!c) return;
      img.scaleToWidth(Math.min(img.width, c.getWidth() * 0.3));
      img.set({ left: c.getWidth() / 2, top: c.getHeight() * 0.3, originX: 'center', originY: 'center' });
      add(img);
    } catch { setProblem('That image could not be read. Try another file.'); }
  };

  const patch = (props: Record<string, unknown>) => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o) return;
    o.set(props); (o as any).initDimensions?.(); o.dirty = true; o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); syncSelection(side);
  };

  const setWidthPct = (pct: number) => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o) return;
    o.scaleToWidth((c.getWidth() * pct) / 100); o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); syncSelection(side);
  };

  const removeActive = () => { const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o) return; c.remove(o); c.discardActiveObject(); c.requestRenderAll(); };
  const reorder = (up: boolean) => { const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o) return; up ? c.bringObjectForward(o) : c.sendObjectBackwards(o); c.requestRenderAll(); setArtTick(t => t + 1); };
  const duplicate = async () => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o || readOnly) return;
    if (c.getObjects().length >= PANEL_ART_MAX_OBJECTS) return setProblem(`The ${side} holds at most ${PANEL_ART_MAX_OBJECTS} pieces of artwork. Delete one to add another.`);
    try {
      const copy = await o.clone();
      copy.set({ left: (o.left ?? 0) + 24, top: (o.top ?? 0) + 24 }); styleControls(copy);
      c.add(copy); c.setActiveObject(copy); c.requestRenderAll(); syncSelection(side);
    } catch { setProblem('That piece of artwork could not be copied.'); }
  };
  const mirror = () => patch({ flipX: !(fcs.current[side]?.getActiveObject()?.flipX ?? false) });
  // Align the selected artwork to the edges or centre of the panel's frame (its visible bounds, so rotation and scale are respected).
  const alignTo = (edge: AlignEdge) => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o) return;
    const b = o.getBoundingRect(), W = c.getWidth(), H = c.getHeight();
    const dx = edge === 'left' ? -b.left : edge === 'right' ? W - (b.left + b.width) : edge === 'centerX' ? (W - b.width) / 2 - b.left : 0;
    const dy = edge === 'top' ? -b.top : edge === 'bottom' ? H - (b.top + b.height) : edge === 'centerY' ? (H - b.height) / 2 - b.top : 0;
    o.set({ left: (o.left ?? 0) + dx, top: (o.top ?? 0) + dy }); o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); syncSelection(side);
  };
  const placeAt = (spot: PanelSpot) => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o || readOnly) return;
    const k = spotScale(o.getScaledWidth(), o.getScaledHeight(), spot);
    o.set({ scaleX: (o.scaleX ?? 1) * k, scaleY: (o.scaleY ?? 1) * k });
    o.setPositionByOrigin(new Point(spot.cx, spot.cy), 'center', 'center'); o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); syncSelection(side);
  };
  const clearSide = () => { const c = fcs.current[side]; if (!c) return; c.remove(...c.getObjects()); c.discardActiveObject(); c.requestRenderAll(); setConfirmClear(false); };

  const onStageKey = (e: ReactKeyboardEvent) => {
    const c = fcs.current[side], o = c?.getActiveObject(); if (!c || !o || readOnly || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeActive(); return; }
    if (e.key === 'Escape') { c.discardActiveObject(); c.requestRenderAll(); return; }
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (d[e.key]) { e.preventDefault(); o.set({ left: (o.left ?? 0) + d[e.key][0], top: (o.top ?? 0) + d[e.key][1] }); o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); }
  };
  return { addShape, addText, addLogo, patch, setWidthPct, removeActive, reorder, duplicate, mirror, alignTo, placeAt, clearSide, onStageKey };
}
