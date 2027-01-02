// Moves the flat panels like paper on a table: Hand tool, Space+drag, middle button, wheel, arrows and two fingers, at any zoom.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import type { PanelSide } from './pilotPanels';
import { clampZoom, ZOOM_STEP, type PanelTool } from './PanelCanvasBar';
import { zoomAbout } from './panelGeometry';
import { SIDES } from './panelCommon';

export interface Offset { x: number; y: number }
export const KEEP_VISIBLE = 96; // pixels of the sheet that always stay on the mat, so the garment cannot be lost
const ZERO: Offset = { x: 0, y: 0 };

export function clampOffset(o: Offset, sheet: { w: number; h: number }, host: { w: number; h: number }): Offset {
  const lim = (s: number, h: number) => Math.max(0, (s + h) / 2 - Math.min(KEEP_VISIBLE, s, h));
  const one = (v: number, m: number) => Math.max(-m, Math.min(m, v)) || 0;
  return { x: one(o.x, lim(sheet.w, host.w)), y: one(o.y, lim(sheet.h, host.h)) };
}

// Buttons keep Space only when reached by keyboard, so a clicked tool button never blocks Space+drag.
const typing = (keyboard: boolean) => {
  const a = document.activeElement as HTMLElement | null;
  if (!a) return false;
  return /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable || (keyboard && a.tagName === 'BUTTON');
};

interface Args {
  hosts: MutableRefObject<Record<PanelSide, HTMLDivElement | null>>;
  sheets: Record<PanelSide, { w: number; h: number }>;
  hostSize: Record<PanelSide, { w: number; h: number }>;
  zoom: number; setZoom: (z: number) => void; tool: PanelTool; setTool: (t: PanelTool) => void;
}

export function usePanelPan({ hosts, sheets, hostSize, zoom, setZoom, tool, setTool }: Args) {
  const [offsets, setOffsets] = useState<Record<PanelSide, Offset>>({ front: ZERO, back: ZERO });
  const [space, setSpace] = useState(false);
  const [dragging, setDragging] = useState(false);
  const live = useRef({ sheets, hostSize, zoom, offsets });
  live.current = { sheets, hostSize, zoom, offsets };

  const moveTo = useCallback((s: PanelSide, to: Offset) => {
    setOffsets(v => ({ ...v, [s]: clampOffset(to, live.current.sheets[s], live.current.hostSize[s]) }));
  }, []);
  const moveBy = useCallback((s: PanelSide, dx: number, dy: number) => {
    setOffsets(v => ({ ...v, [s]: clampOffset({ x: v[s].x + dx, y: v[s].y + dy }, live.current.sheets[s], live.current.hostSize[s]) }));
  }, []);
  const reset = useCallback(() => setOffsets({ front: ZERO, back: ZERO }), []);

  // Zooming keeps the point under the cursor (or the middle of the view) where it was.
  const lastZoom = useRef(zoom), anchor = useRef<Offset>(ZERO);
  const zoomTo = useCallback((z: number, at: Offset = ZERO) => { const next = clampZoom(z); if (next !== live.current.zoom) anchor.current = at; setZoom(next); }, [setZoom]);
  useEffect(() => {
    const k = zoom / lastZoom.current; lastZoom.current = zoom;
    const at = anchor.current; anchor.current = ZERO;
    setOffsets(v => Object.fromEntries(SIDES.map(s => [s, clampOffset(zoomAbout(v[s], k, at), sheets[s], hostSize[s])])) as Record<PanelSide, Offset>);
  }, [zoom, sheets, hostSize]);

  // One drag, followed on the window so it survives leaving the mat; releasing or cancelling ends it.
  const stop = useRef<(() => void) | null>(null);
  const drag = useCallback((s: PanelSide, x: number, y: number, id: number | null) => {
    stop.current?.();
    const from = live.current.offsets[s];
    const move = (e: PointerEvent) => { if (id === null || e.pointerId === id) moveTo(s, { x: from.x + e.clientX - x, y: from.y + e.clientY - y }); };
    const end = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('blur', end); stop.current = null; setDragging(false); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('blur', end);
    stop.current = end; setDragging(true);
  }, [moveTo]);
  useEffect(() => () => stop.current?.(), []);

  const startDrag = useCallback((s: PanelSide) => (e: ReactPointerEvent) => {
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault(); e.stopPropagation();
    drag(s, e.clientX, e.clientY, e.pointerId);
  }, [drag]);

  // Native capture listeners, so the middle button, wheel and two fingers are taken before Fabric sees them.
  useEffect(() => {
    const off = SIDES.map(s => {
      const el = hosts.current[s]; if (!el) return () => {};
      // A point on screen as a distance from the middle of the mat's content box, which is where the sheet is centred.
      const fromMid = (x: number, y: number): Offset => {
        const r = el.getBoundingClientRect(), cs = getComputedStyle(el), pl = parseFloat(cs.paddingLeft), pr = parseFloat(cs.paddingRight), pt = parseFloat(cs.paddingTop), pb = parseFloat(cs.paddingBottom);
        return { x: x - (r.left + pl + (r.width - pl - pr) / 2), y: y - (r.top + pt + (r.height - pt - pb) / 2) };
      };
      const mouse = (e: MouseEvent) => { if (e.button === 1) { e.preventDefault(); e.stopPropagation(); drag(s, e.clientX, e.clientY, null); } };
      const wheel = (e: WheelEvent) => {
        e.preventDefault();
        const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
        if (e.ctrlKey || e.metaKey) { zoomTo(live.current.zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), fromMid(e.clientX, e.clientY)); return; }
        const sideways = e.shiftKey && !e.deltaX;
        moveBy(s, -(sideways ? e.deltaY : e.deltaX) * unit, sideways ? 0 : -e.deltaY * unit);
      };
      let two: { x: number; y: number; d: number; z: number } | null = null;
      const read = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2, d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) });
      const touchStart = (e: TouchEvent) => { if (e.touches.length !== 2) return; e.preventDefault(); e.stopPropagation(); stop.current?.(); two = { ...read(e.touches), z: live.current.zoom }; };
      const touchMove = (e: TouchEvent) => {
        if (!two || e.touches.length !== 2) return;
        e.preventDefault(); e.stopPropagation();
        const n = read(e.touches); moveBy(s, n.x - two.x, n.y - two.y); zoomTo(two.z * n.d / (two.d || 1), fromMid(n.x, n.y)); two.x = n.x; two.y = n.y;
      };
      const touchEnd = (e: TouchEvent) => { if (e.touches.length < 2) two = null; };
      const opt = { capture: true, passive: false } as const;
      el.addEventListener('mousedown', mouse, opt); el.addEventListener('wheel', wheel, opt);
      el.addEventListener('touchstart', touchStart, opt); el.addEventListener('touchmove', touchMove, opt); el.addEventListener('touchend', touchEnd, opt); el.addEventListener('touchcancel', touchEnd, opt);
      return () => {
        el.removeEventListener('mousedown', mouse, opt); el.removeEventListener('wheel', wheel, opt);
        el.removeEventListener('touchstart', touchStart, opt); el.removeEventListener('touchmove', touchMove, opt); el.removeEventListener('touchend', touchEnd, opt); el.removeEventListener('touchcancel', touchEnd, opt);
      };
    });
    return () => off.forEach(f => f());
  }, [hosts, drag, moveBy, zoomTo]);

  // H and V pick the tool; holding Space borrows the Hand.
  useEffect(() => {
    let keyboard = false;
    const down = (e: KeyboardEvent) => {
      if (e.key === 'Tab') keyboard = true;
      if (typing(keyboard) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) setSpace(true); return; }
      const k = e.key.toLowerCase();
      if (k === 'h') setTool('pan'); else if (k === 'v') setTool('select');
      else if (e.key === '+' || e.key === '=') zoomTo(live.current.zoom + ZOOM_STEP);
      else if (e.key === '-') zoomTo(live.current.zoom - ZOOM_STEP);
      else if (e.key === '0') { zoomTo(1); reset(); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    const blur = () => setSpace(false);
    const pointer = () => { keyboard = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur); window.addEventListener('pointerdown', pointer, true);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); window.removeEventListener('pointerdown', pointer, true); };
  }, [setTool, zoomTo, reset]);

  const panning = tool === 'pan' || space;
  // With the Hand active the arrows move the view; returns true when it used the key.
  const panKey = useCallback((s: PanelSide, e: ReactKeyboardEvent) => {
    const step = e.shiftKey ? 120 : 40;
    const d: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!panning || !d[e.key]) return false;
    e.preventDefault(); moveBy(s, ...d[e.key]); return true;
  }, [panning, moveBy]);

  return { offsets, panning, dragging, startDrag, panKey, reset, zoomTo };
}
