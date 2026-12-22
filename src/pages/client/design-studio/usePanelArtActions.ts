// Everything that changes the artwork on the active side: add, edit, order, lock, align, place, delete, and the keyboard moves. Each act covers the whole selection.
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ActiveSelection, FabricImage, FabricText, Point, type FabricObject } from 'fabric';
import { PANEL_ART_MAX_OBJECTS } from './studioAssets';
import { spotScale, type PanelSpot } from './panelSpots';
import { BASE_FONTS, makeShape, kindOf, applyAdjust, type ShapeKind, type ImageAdjust } from './panelArtOps';
import type { AlignEdge } from './PanelArtInspector';
import { MAX_UPLOAD, UPLOAD_TYPES, styleControls, downscaleToDataUrl, isLocked, lockProps, PANEL_PROPS } from './panelCommon';
import { makeTrim, type TrimKind } from './panelTrims';
import { toBox, shiftForCentre } from './panelGeometry';

export type Arrange = 'forward' | 'backward' | 'front' | 'back';

export function usePanelArtActions({ fcs, side, readOnly, tool, setProblem, setArtTick, syncSelection, setConfirmClear }: any) {
  const canvas = () => fcs.current[side];
  const full = () => setProblem(`The ${side} holds at most ${PANEL_ART_MAX_OBJECTS} pieces of artwork. Delete one to add another.`);
  const add = (o: FabricObject) => {
    const c = canvas(); if (!c || readOnly) return;
    if (c.getObjects().length >= PANEL_ART_MAX_OBJECTS) return full();
    styleControls(o); c.add(o); c.setActiveObject(o); c.requestRenderAll(); tool('select'); };
  const addShape = (kind: ShapeKind) => { const c = canvas(); if (!c) return; setProblem(null); add(makeShape(kind, c.getWidth() / 2, c.getHeight() * 0.42)); };

  const addTrim = (kind: TrimKind) => { const c = canvas(); if (!c) return; setProblem(null); add(makeTrim(kind, c.getWidth() / 2, c.getHeight() * 0.45)); };

  const addText = async () => {
    setProblem(null);
    try { await document.fonts.load('64px "DM Serif Display"'); } catch { /* falls back to Georgia */ }
    const c = canvas(); if (!c) return;
    add(new FabricText('Your text', { left: c.getWidth() / 2, top: c.getHeight() * 0.3, originX: 'center', originY: 'center', fontSize: 72, fontFamily: BASE_FONTS[0][1], textAlign: 'center', fill: '#FFFFFF' }));
  };

  const addLogo = async (file: File | undefined) => {
    setProblem(null);
    if (!file) return;
    if (!UPLOAD_TYPES.includes(file.type)) return setProblem('Use a PNG, JPEG or WebP image.');
    if (file.size > MAX_UPLOAD) return setProblem('That image is larger than 4 MB. Use a smaller file.');
    try {
      const img = await FabricImage.fromURL(await downscaleToDataUrl(file)), c = canvas(); if (!c) return;
      img.scaleToWidth(Math.min(img.width, c.getWidth() * 0.3));
      img.set({ left: c.getWidth() / 2, top: c.getHeight() * 0.3, originX: 'center', originY: 'center' });
      add(img);
    } catch { setProblem('That image could not be read. Try another file.'); }
  };

  const touched = () => { canvas()?.requestRenderAll(); setArtTick((t: number) => t + 1); };
  const patch = (props: Record<string, unknown>) => {
    const c = canvas(), o = c?.getActiveObject(); if (!c || !o) return;
    o.set(props); (o as any).initDimensions?.(); o.dirty = true; o.setCoords(); touched(); syncSelection(side);
  };

  // The selected image gets these adjustments (a Fabric filter list). Anything that is not an image is left alone.
  const adjust = (vals: ImageAdjust) => {
    const c = canvas(), o = c?.getActiveObject() as any; if (!c || !o || kindOf(o) !== 'image') return;
    applyAdjust(o, vals); touched(); syncSelection(side);
  };

  const setWidthPct = (pct: number) => {
    const c = canvas(), o = c?.getActiveObject(); if (!c || !o) return;
    o.scaleToWidth((c.getWidth() * pct) / 100); o.setCoords(); touched(); syncSelection(side);
  };

  const removePieces = (os: FabricObject[]) => { const c = canvas(); if (!c || readOnly || !os.length) return; c.discardActiveObject(); c.remove(...os); c.requestRenderAll(); };
  const removeActive = () => removePieces(canvas()?.getActiveObjects() ?? []);

  const arrange = (how: Arrange) => {
    const c = canvas(), os: FabricObject[] = c?.getActiveObjects() ?? []; if (!c || readOnly || !os.length) return;
    const all = c.getObjects(), bottomFirst = how === 'front' || how === 'backward';
    const order = os.slice().sort((a, b) => (bottomFirst ? 1 : -1) * (all.indexOf(a) - all.indexOf(b)));
    for (const o of order) { if (how === 'forward') c.bringObjectForward(o); else if (how === 'backward') c.sendObjectBackwards(o); else if (how === 'front') c.bringObjectToFront(o); else c.sendObjectToBack(o); }
    touched();
  };
  const reorder = (up: boolean) => arrange(up ? 'forward' : 'backward');

  const duplicate = async () => {
    const c = canvas(), os: FabricObject[] = c?.getActiveObjects() ?? []; if (!c || !os.length || readOnly) return;
    if (c.getObjects().length + os.length > PANEL_ART_MAX_OBJECTS) return full();
    try {
      c.discardActiveObject();
      const copies = await Promise.all(os.map(async o => { const k = await o.clone(PANEL_PROPS); k.set({ left: (o.left ?? 0) + 24, top: (o.top ?? 0) + 24 }); styleControls(k); return k; }));
      copies.forEach(k => c.add(k));
      c.setActiveObject(copies.length > 1 ? new ActiveSelection(copies, { canvas: c }) : copies[0]);
      c.requestRenderAll(); syncSelection(side);
    } catch { setProblem('That piece of artwork could not be copied.'); }
  };

  // Locking takes the piece off the canvas selection; the layers list shows it and unlocks it.
  const setLocked = (os: FabricObject[], locked: boolean) => {
    const c = canvas(); if (!c || readOnly || !os.length) return;
    c.discardActiveObject(); os.forEach(o => { o.set({ locked, ...lockProps(locked) } as never); o.setCoords(); }); touched();
  };
  const toggleLock = () => { const os: FabricObject[] = canvas()?.getActiveObjects() ?? []; setLocked(os, !os.every(isLocked)); };

  const mirror = () => patch({ flipX: !(canvas()?.getActiveObject()?.flipX ?? false) });
  // Align the selection, as one block, to the edges or centre of the panel's frame (its visible bounds, so rotation and scale are respected).
  const alignTo = (edge: AlignEdge) => {
    const c = canvas(), o = c?.getActiveObject(); if (!c || !o) return;
    const b = o.getBoundingRect(), W = c.getWidth(), H = c.getHeight();
    const dx = edge === 'left' ? -b.left : edge === 'right' ? W - (b.left + b.width) : edge === 'centerX' ? (W - b.width) / 2 - b.left : 0;
    const dy = edge === 'top' ? -b.top : edge === 'bottom' ? H - (b.top + b.height) : edge === 'centerY' ? (H - b.height) / 2 - b.top : 0;
    o.set({ left: (o.left ?? 0) + dx, top: (o.top ?? 0) + dy }); o.setCoords(); touched(); syncSelection(side);
  };
  const setCentre = (pct: { x?: number; y?: number }) => {
    const c = canvas(), o = c?.getActiveObject(); if (!c || !o || readOnly) return;
    const s = shiftForCentre(toBox(o.getBoundingRect()), c.getWidth(), c.getHeight(), pct);
    o.set({ left: (o.left ?? 0) + s.x, top: (o.top ?? 0) + s.y }); o.setCoords(); touched(); syncSelection(side);
  };
  const placeAt = (spot: PanelSpot) => {
    const c = canvas(), o = c?.getActiveObject(); if (!c || !o || readOnly) return;
    const k = spotScale(o.getScaledWidth(), o.getScaledHeight(), spot);
    o.set({ scaleX: (o.scaleX ?? 1) * k, scaleY: (o.scaleY ?? 1) * k });
    o.setPositionByOrigin(new Point(spot.cx, spot.cy), 'center', 'center'); o.setCoords(); touched(); syncSelection(side);
  };
  const clearSide = () => { const c = canvas(); if (!c) return; c.discardActiveObject(); c.remove(...c.getObjects()); c.requestRenderAll(); setConfirmClear(false); };

  const selectAll = () => {
    const c = canvas(); if (!c || readOnly) return;
    const os: FabricObject[] = c.getObjects().filter((o: FabricObject) => o.visible && !isLocked(o)); if (!os.length) return;
    c.discardActiveObject(); c.setActiveObject(os.length > 1 ? new ActiveSelection(os, { canvas: c }) : os[0]); c.requestRenderAll(); syncSelection(side);
  };

  const onStageKey = (e: ReactKeyboardEvent) => {
    const c = canvas(), typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName); if (!c || typing) return;
    const mod = e.ctrlKey || e.metaKey, o = c.getActiveObject();
    if (mod && e.code === 'KeyA' && !readOnly) { e.preventDefault(); selectAll(); return; }
    if (!o || readOnly || typing) return;
    if (mod && e.code === 'KeyD') { e.preventDefault(); void duplicate(); return; }
    if (mod && e.shiftKey && e.code === 'KeyL') { e.preventDefault(); toggleLock(); return; }
    const z = { BracketRight: e.shiftKey ? 'front' : 'forward', BracketLeft: e.shiftKey ? 'back' : 'backward' }[e.code] as Arrange | undefined;
    if (mod && z) { e.preventDefault(); arrange(z); return; }
    const step = e.shiftKey ? 10 : 1;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeActive(); return; }
    if (e.key === 'Escape') { c.discardActiveObject(); c.requestRenderAll(); return; }
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (d[e.key]) { e.preventDefault(); o.set({ left: (o.left ?? 0) + d[e.key][0], top: (o.top ?? 0) + d[e.key][1] }); o.setCoords(); touched(); }
  };
  return { addShape, addTrim, addText, addLogo, patch, adjust, setWidthPct, removeActive, removePieces, reorder, arrange, duplicate, mirror, alignTo, setCentre, placeAt, clearSide, onStageKey, toggleLock, setLocked, selectAll };
}
