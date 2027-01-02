// The two floating bars over the cutting mat: the tool rail (pointer, pan, add artwork) and the zoom bar with the calibration status.
import { useEffect, useRef, useState } from 'react';
import { MousePointer2, Hand, Image as ImageIcon, Type, Shapes, Shirt, Minus, Plus, Grid3x3, Columns2, Sun, Moon, type LucideIcon } from 'lucide-react';
import { SHAPES, type ShapeKind } from './panelArtOps';
import { TRIMS, TRIM_NOTE, type TrimKind } from './panelTrims';

export type PanelTool = 'select' | 'pan';
const RAIL = ['select', 'pan', 'image', 'text', 'shapes', 'trims'] as const;
type RailKey = (typeof RAIL)[number];
export const ZOOM_MIN = 1, ZOOM_MAX = 4, ZOOM_STEP = 0.25;
export const clampZoom = (z: number) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(z / ZOOM_STEP) * ZOOM_STEP));

export interface PanelCanvasBarProps {
  tool: PanelTool; setTool: (t: PanelTool) => void; zoom: number; setZoom: (z: number) => void; grid: boolean; setGrid: (g: boolean) => void;
  onFit: () => void; canPair?: boolean; pair?: boolean; onPair?: (on: boolean) => void; disabled: boolean; onImage: () => void; onText: () => void; onShape: (k: ShapeKind) => void; onTrim: (k: TrimKind) => void;
}

const face = (Icon: LucideIcon, label: string) => <><Icon size={20} strokeWidth={2} aria-hidden="true" /><span>{label}</span></>;

export default function PanelCanvasBar({ tool, setTool, zoom, setZoom, grid, setGrid, onFit, canPair, pair, onPair, disabled, onImage, onText, onShape, onTrim }: PanelCanvasBarProps) {
  const [open, setOpen] = useState<'' | 'shapes' | 'trims'>('');
  const box = useRef<HTMLDivElement>(null);
  const [mat, setMat] = useState<'light' | 'dark'>(() => { try { return localStorage.getItem('vfrb.ps.mat') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } });
  useEffect(() => {
    box.current?.closest('.ps-stage')?.setAttribute('data-mat', mat);
    try { localStorage.setItem('vfrb.ps.mat', mat); } catch { /* storage blocked: the choice lasts for this visit only */ }
  }, [mat]);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(''); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(''); };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  // Toolbar pattern with a roving tabindex: the rail is one Tab stop (the selected tool, or the last one focused). Up/Down (and Left/Right on a phone,
  // where the rail lies flat), Home and End move between the enabled tools. A disabled tool is never a stop or a target. The open Shapes and Trims
  // menus keep their own buttons in the normal Tab order.
  const [stop, setStop] = useState<RailKey>(tool);
  useEffect(() => { setStop(tool); }, [tool]);
  const enabled = RAIL.filter(k => !(k !== 'select' && k !== 'pan' && disabled));
  const stopKey = enabled.includes(stop) ? stop : enabled[0];
  const rove = (k: RailKey) => ({ 'data-tool': k, tabIndex: k === stopKey ? 0 : -1, onFocus: () => setStop(k) });
  const [flat, setFlat] = useState(() => typeof matchMedia === 'function' && matchMedia('(max-width: 900px)').matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const mq = matchMedia('(max-width: 900px)'), on = () => setFlat(mq.matches);
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  const railKeys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key) || target.closest('.ps-bar-pop')) return;
    const at = enabled.indexOf(target.closest<HTMLElement>('[data-tool]')?.dataset.tool as RailKey);
    if (at < 0) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? enabled.length - 1 : (at + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length;
    setStop(enabled[next]);
    e.currentTarget.querySelector<HTMLElement>(`[data-tool="${enabled[next]}"]`)?.focus();
  };
  return (
    <div className="ps-bar">
      <div className="ps-rail" role="toolbar" aria-label="Panel tools" aria-orientation={flat ? 'horizontal' : 'vertical'} onKeyDown={railKeys}>
        <button type="button" {...rove('select')} title="Select, move and resize artwork" aria-pressed={tool === 'select'} onClick={() => setTool('select')}>{face(MousePointer2, 'Select')}</button>
        <button type="button" {...rove('pan')} title="Drag the mat to move the panels" aria-pressed={tool === 'pan'} onClick={() => setTool('pan')}>{face(Hand, 'Pan')}</button>
        <button type="button" {...rove('image')} title="Add a logo or image to this side" onClick={onImage} disabled={disabled}>{face(ImageIcon, 'Image')}</button>
        <button type="button" {...rove('text')} title="Add text to this side" onClick={onText} disabled={disabled}>{face(Type, 'Text')}</button>
        <div className="ps-bar-menu" ref={box}>
          <button type="button" {...rove('shapes')} title="Add a shape" aria-expanded={open === 'shapes'} aria-haspopup="true" onClick={() => setOpen(o => (o === 'shapes' ? '' : 'shapes'))} disabled={disabled}>{face(Shapes, 'Shapes')}</button>
          {open === 'shapes' && (
            <div className="ps-bar-pop" role="group" aria-label="Shapes">
              {SHAPES.map(([k, label]) => <button key={k} type="button" onClick={() => { onShape(k); setOpen(''); }}>{label}</button>)}
            </div>
          )}
          <button type="button" {...rove('trims')} aria-expanded={open === 'trims'} aria-haspopup="true" onClick={() => setOpen(o => (o === 'trims' ? '' : 'trims'))} disabled={disabled} className="ps-trims" title={TRIM_NOTE}>{face(Shirt, 'Trims')}</button>
          {open === 'trims' && (
            <div className="ps-bar-pop" role="group" aria-label="Printed trims" title={TRIM_NOTE}>
              {TRIMS.map(([k, label]) => <button key={k} type="button" onClick={() => { onTrim(k); setOpen(''); }}>{label}</button>)}
              <small className="ps-bar-note">{TRIM_NOTE}</small>
            </div>
          )}
        </div>
      </div>
      <div className="ps-zoom" role="group" aria-label="Zoom and grid">
        <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => setZoom(clampZoom(zoom - ZOOM_STEP))} disabled={zoom <= ZOOM_MIN}><Minus size={18} aria-hidden="true" /></button>
        <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
        <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => setZoom(clampZoom(zoom + ZOOM_STEP))} disabled={zoom >= ZOOM_MAX}><Plus size={18} aria-hidden="true" /></button>
        <button type="button" title="Fit the panel to the view" onClick={onFit}>Fit</button>
        <button type="button" aria-label={`Mat: ${mat}. Switch to ${mat === 'light' ? 'dark' : 'light'}`} aria-pressed={mat === 'dark'} onClick={() => setMat(m => (m === 'light' ? 'dark' : 'light'))} title="Colour of the cutting mat behind the panels. The garment colours do not change.">{mat === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}</button>
        <button type="button" aria-label="Grid" aria-pressed={grid} onClick={() => setGrid(!grid)} title="Each square is a tenth of the panel width. It is not a real-world unit."><Grid3x3 size={18} aria-hidden="true" /></button>
        {canPair && <button type="button" aria-label="Show front and back side by side" aria-pressed={!!pair} onClick={() => onPair?.(!pair)} title="Front and back side by side. Turn it off for one larger sheet."><Columns2 size={18} aria-hidden="true" /></button>}
        <span className="ps-bar-flag" title="No measured calibration for this garment, so no centimetres, DPI or print files are claimed.">Not calibrated</span>
      </div>
    </div>
  );
}
