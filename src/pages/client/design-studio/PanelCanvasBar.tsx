// The two floating bars over the cutting mat: the tool rail (pointer, pan, add artwork) and the zoom bar with the calibration status.
import { useEffect, useRef, useState } from 'react';
import { MousePointer2, Hand, Image as ImageIcon, Type, Shapes, Shirt, Minus, Plus, Grid3x3, Columns2, Sun, Moon, type LucideIcon } from 'lucide-react';
import { SHAPES, type ShapeKind } from './panelArtOps';
import { TRIMS, TRIM_NOTE, type TrimKind } from './panelTrims';

export type PanelTool = 'select' | 'pan';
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
  // Toolbar pattern: one tab stop, Up/Down (and Home/End) move between the tools; the open Shapes and Trims menus keep their own buttons.
  const railKeys = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || (e.target as HTMLElement).closest('.ps-bar-pop')) return;
    const tools = [...e.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > button, :scope > .ps-bar-menu > button')].filter(b => !b.disabled);
    const at = tools.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0 || !tools.length) return;
    e.preventDefault();
    tools[e.key === 'Home' ? 0 : e.key === 'End' ? tools.length - 1 : (at + (e.key === 'ArrowDown' ? 1 : -1) + tools.length) % tools.length].focus();
  };
  return (
    <div className="ps-bar">
      <div className="ps-rail" role="toolbar" aria-label="Panel tools" aria-orientation="vertical" onKeyDown={railKeys}>
        <button type="button" title="Select, move and resize artwork" aria-pressed={tool === 'select'} onClick={() => setTool('select')}>{face(MousePointer2, 'Select')}</button>
        <button type="button" title="Drag the mat to move the panels" aria-pressed={tool === 'pan'} onClick={() => setTool('pan')}>{face(Hand, 'Pan')}</button>
        <button type="button" title="Add a logo or image to this side" onClick={onImage} disabled={disabled}>{face(ImageIcon, 'Image')}</button>
        <button type="button" title="Add text to this side" onClick={onText} disabled={disabled}>{face(Type, 'Text')}</button>
        <div className="ps-bar-menu" ref={box}>
          <button type="button" title="Add a shape" aria-expanded={open === 'shapes'} aria-haspopup="true" onClick={() => setOpen(o => (o === 'shapes' ? '' : 'shapes'))} disabled={disabled}>{face(Shapes, 'Shapes')}</button>
          {open === 'shapes' && (
            <div className="ps-bar-pop" role="group" aria-label="Shapes">
              {SHAPES.map(([k, label]) => <button key={k} type="button" onClick={() => { onShape(k); setOpen(''); }}>{label}</button>)}
            </div>
          )}
          <button type="button" aria-expanded={open === 'trims'} aria-haspopup="true" onClick={() => setOpen(o => (o === 'trims' ? '' : 'trims'))} disabled={disabled} className="ps-trims" title={TRIM_NOTE}>{face(Shirt, 'Trims')}</button>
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
