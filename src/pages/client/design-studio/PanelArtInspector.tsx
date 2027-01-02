// Controls for the selected piece of panel artwork: content and style first, then placement, then order.
import type { ReactNode } from 'react';
import { ALL_FONTS, fontProps, weightsFor, gradientFill, isAdjusted, NO_ADJUST, type ArtInfo, type ImageAdjust, type PanelGradient } from './panelArtOps';
import type { PanelSpot } from './panelSpots';
import type { Arrange } from './usePanelArtActions';
import type { PanelSide } from './pilotPanels';

export type AlignEdge = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
const WEIGHT_NAMES: Record<number, string> = { 400: 'Regular', 700: 'Bold', 800: 'Extra bold', 900: 'Black' };

export interface PanelArtInspectorProps {
  side: PanelSide; sel: ArtInfo | null; count: number; palette: [string, string][]; spots: PanelSpot[]; readOnly: boolean; textEyedropper: ReactNode;
  patch: (p: Record<string, unknown>) => void; adjust: (v: ImageAdjust) => void; setWidthPct: (v: number) => void; placeAt: (s: PanelSpot) => void; alignTo: (e: AlignEdge) => void;
  onCopy: () => void; onMirror: () => void; onOrder: (up: boolean) => void; onDelete: () => void;
  onLock: () => void; onArrange: (how: Arrange) => void; setCentre: (pct: { x?: number; y?: number }) => void;
}

const ALIGN: [AlignEdge, string][] = [['left', 'Left'], ['centerX', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['centerY', 'Middle'], ['bottom', 'Bottom']];
const pct = (v: string) => Math.min(100, Math.max(0, Number(v)));
const ADJUST_ROWS: ['b' | 'c' | 's' | 'blur', string, number, number][] = [['b', 'Brightness', -100, 100], ['c', 'Contrast', -100, 100], ['s', 'Saturation', -100, 100], ['blur', 'Blur', 0, 100]];

export default function PanelArtInspector(p: PanelArtInspectorProps) {
  const { side, sel, patch, readOnly } = p;
  const setFont = async (css: string, weight: number) => patch(await fontProps(css, weight));
  const blend = (change: Partial<PanelGradient>) => sel && patch({ fill: gradientFill({ ...(sel.gradient ?? { from: sel.fill, to: sel.fill.toUpperCase() === '#FFD100' ? '#C8102E' : '#FFD100', angle: 90 }), ...change }) });
  const colourLabel = sel?.kind === 'text' ? 'Text colour' : sel?.kind === 'line' ? 'Line colour' : 'Fill colour';
  return (
    <section>
      <h2>Artwork on the {side}</h2>
      {!sel && <p className="ps-note">{p.count === 0 ? 'Nothing here yet. Add text, an image or a shape.' : 'Select a piece of artwork on the panel to change it.'}</p>}
      {sel?.kind === 'multi' && (
        <fieldset className="ps-art" disabled={readOnly}>
          <p className="ps-note" role="status">{sel.count} pieces selected. Drag to move them together. Hold Shift and tap a piece to add or remove it.</p>
          <h3 className="ps-sub">Align to the panel</h3>
          <div className="ps-row" role="group" aria-label="Align to the panel">
            {ALIGN.map(([k, label]) => <button key={k} type="button" className="ps-btn ps-btn--quiet" onClick={() => p.alignTo(k)}>{label}</button>)}
          </div>
          <div className="ps-row">
            <button type="button" className="ps-btn" onClick={p.onCopy}>Copy</button>
            <button type="button" className="ps-btn" onClick={() => p.onArrange('forward')}>Bring forward</button>
            <button type="button" className="ps-btn" onClick={() => p.onArrange('backward')}>Send back</button>
            <button type="button" className="ps-btn" onClick={p.onLock}>Lock</button>
            <button type="button" className="ps-btn ps-btn--danger" onClick={p.onDelete}>Delete {sel.count}</button>
          </div>
        </fieldset>
      )}
      {sel && sel.kind !== 'multi' && (
        <fieldset className="ps-art" disabled={readOnly}>
          {sel.kind === 'text' && (
            <>
              <label className="ps-field">Text<textarea value={sel.text} rows={2} maxLength={120} onChange={e => patch({ text: e.target.value })} /></label>
              <label className="ps-field">Font
                <select value={ALL_FONTS.find(f => f[1] === sel.font)?.[1] ?? ''} onChange={e => void setFont(e.target.value, sel.weight)}>
                  {ALL_FONTS.map(([n, v]) => <option key={n} value={v}>{n}</option>)}
                </select>
              </label>
              <label className="ps-field">Weight
                <select value={sel.weight} onChange={e => void setFont(sel.font, Number(e.target.value))}>
                  {weightsFor(sel.font).map(w => <option key={w} value={w}>{WEIGHT_NAMES[w] ?? w}</option>)}
                </select>
              </label>
              <div className="ps-row" role="group" aria-label="Text style and alignment">
                <button type="button" className="ps-btn ps-btn--quiet" aria-pressed={sel.italic} onClick={() => patch({ fontStyle: sel.italic ? 'normal' : 'italic' })}>Italic</button>
                <button type="button" className="ps-btn ps-btn--quiet" onClick={() => patch({ text: sel.text.toUpperCase() })}>UPPERCASE</button>
                {(['left', 'center', 'right'] as const).map(a => <button key={a} type="button" className="ps-btn ps-btn--quiet" aria-pressed={sel.align === a} onClick={() => patch({ textAlign: a })}>{a === 'center' ? 'Centred' : a === 'left' ? 'Flush left' : 'Flush right'}</button>)}
              </div>
              <label className="ps-field">Line height
                <input type="range" min={0.8} max={2} step={0.02} value={sel.lineHeight} onChange={e => patch({ lineHeight: Number(e.target.value) })} />
                <output>{sel.lineHeight.toFixed(2)}</output>
              </label>
              <label className="ps-field">Letter spacing
                <input type="range" min={-50} max={500} step={10} value={sel.spacing} onChange={e => patch({ charSpacing: Number(e.target.value) })} />
                <output>{sel.spacing}</output>
              </label>
            </>
          )}
          {sel.kind !== 'image' && (
            <>
              {sel.kind !== 'line' && (
                <div className="ps-row" role="group" aria-label="Fill type">
                  <button type="button" className="ps-btn ps-btn--quiet" aria-pressed={!sel.gradient} onClick={() => patch({ fill: sel.fill })}>Solid</button>
                  <button type="button" className="ps-btn ps-btn--quiet" aria-pressed={!!sel.gradient} onClick={() => blend({})}>Gradient</button>
                </div>
              )}
              <div className="ps-colors" role="group" aria-label={colourLabel}>
                {p.palette.map(([name, hex]) => <button key={hex} type="button" className="ps-chip" style={{ background: hex }} aria-label={`${colourLabel}: ${name}`} aria-pressed={sel.fill.toLowerCase() === hex.toLowerCase()} onClick={() => (sel.gradient ? blend({ from: hex }) : patch(sel.kind === 'line' ? { stroke: hex } : { fill: hex }))} />)}
                <input type="color" className="ps-chip" aria-label={`${colourLabel}: custom`} value={/^#[0-9a-f]{6}$/i.test(sel.fill) ? sel.fill : '#000000'} onChange={e => { const hex = e.target.value.toUpperCase(); if (sel.gradient) blend({ from: hex }); else patch(sel.kind === 'line' ? { stroke: hex } : { fill: hex }); }} />
              </div>
              {sel.gradient && (
                <>
                  <p className="ps-note">The swatches set the first colour.</p>
                  <label className="ps-field">Second colour<input type="color" className="ps-chip" value={/^#[0-9a-f]{6}$/i.test(sel.gradient.to) ? sel.gradient.to : '#FFD100'} onChange={e => blend({ to: e.target.value.toUpperCase() })} /></label>
                  <label className="ps-field">Gradient direction
                    <input type="range" min={0} max={345} step={15} value={sel.gradient.angle} onChange={e => blend({ angle: Number(e.target.value) })} />
                    <output>{sel.gradient.angle}°</output>
                  </label>
                </>
              )}
              {sel.kind === 'text' && p.textEyedropper}
            </>
          )}
          {(sel.kind === 'text' || sel.kind === 'shape') && (
            <label className="ps-field">Outline
              <span className="ps-inline">
                <input type="range" min={0} max={16} value={sel.outlineWidth} onChange={e => { const w = Number(e.target.value); patch({ stroke: w ? sel.outline : null, strokeWidth: w, paintFirst: 'stroke', strokeUniform: true }); }} />
                <input type="color" className="ps-chip" aria-label="Outline colour" value={sel.outline} disabled={!sel.outlineWidth} onChange={e => patch({ stroke: e.target.value.toUpperCase() })} />
              </span>
              <output>{sel.outlineWidth || 'None'}</output>
            </label>
          )}
          <label className="ps-field">Width, % of the panel
            <input type="range" min={3} max={100} value={Math.min(100, Math.max(3, sel.widthPct))} onChange={e => p.setWidthPct(Number(e.target.value))} />
            <output>{sel.widthPct}%</output>
          </label>
          <label className="ps-field">Rotation
            <input type="range" min={0} max={359} value={sel.angle} onChange={e => patch({ angle: Number(e.target.value) })} />
            <output>{sel.angle}°</output>
          </label>
          <label className="ps-field">Opacity
            <input type="range" min={10} max={100} value={Math.round(sel.opacity * 100)} onChange={e => patch({ opacity: Number(e.target.value) / 100 })} />
            <output>{Math.round(sel.opacity * 100)}%</output>
          </label>
          {sel.kind === 'image' && sel.adjust && (
            <div role="group" aria-label="Adjust image" className="ps-adjust">
              <h3 className="ps-sub">Adjust image</h3>
              {ADJUST_ROWS.map(([key, label, min, max]) => (
                <label className="ps-field" key={key}>{label}
                  <input type="range" min={min} max={max} value={sel.adjust![key]} onChange={e => p.adjust({ ...sel.adjust!, [key]: Number(e.target.value) })} />
                  <output>{sel.adjust![key]}</output>
                </label>
              ))}
              <div className="ps-row">
                <button type="button" className="ps-btn ps-btn--quiet" aria-pressed={sel.adjust.grey} onClick={() => p.adjust({ ...sel.adjust!, grey: !sel.adjust!.grey })}>Greyscale</button>
                <button type="button" className="ps-btn ps-btn--quiet" disabled={!isAdjusted(sel.adjust)} onClick={() => p.adjust(NO_ADJUST)}>Reset adjustments</button>
              </div>
              <p className="ps-note">Changes the picture itself, so it looks the same on any fabric colour.</p>
            </div>
          )}
          <div className="ps-xy" role="group" aria-label="Position, centre of the artwork as a percentage of the panel">
            <label className="ps-field">Across, %<input type="number" min={0} max={100} step={1} inputMode="numeric" value={sel.cx} onChange={e => e.target.value !== '' && p.setCentre({ x: pct(e.target.value) })} /></label>
            <label className="ps-field">Down, %<input type="number" min={0} max={100} step={1} inputMode="numeric" value={sel.cy} onChange={e => e.target.value !== '' && p.setCentre({ y: pct(e.target.value) })} /></label>
          </div>
          {p.spots.length > 0 && (
            <>
              <h3 className="ps-sub">Place at</h3>
              <div className="ps-row" role="group" aria-label="Place at">
                {p.spots.map(sp => <button key={sp.id} type="button" className="ps-btn ps-btn--quiet" onClick={() => p.placeAt(sp)}>{sp.label}</button>)}
              </div>
            </>
          )}
          <h3 className="ps-sub">Align to the panel</h3>
          <div className="ps-row" role="group" aria-label="Align to the panel">
            {ALIGN.map(([k, label]) => <button key={k} type="button" className="ps-btn ps-btn--quiet" onClick={() => p.alignTo(k)}>{label}</button>)}
          </div>
          <div className="ps-row">
            <button type="button" className="ps-btn ps-btn--quiet" onClick={() => patch({ angle: (sel.angle + 270) % 360 })}>Rotate 90° left</button>
            <button type="button" className="ps-btn ps-btn--quiet" onClick={() => patch({ angle: (sel.angle + 90) % 360 })}>Rotate 90° right</button>
            <button type="button" className="ps-btn" onClick={p.onCopy}>Copy</button>
            <button type="button" className="ps-btn" onClick={p.onMirror}>Mirror</button>
          </div>
          <div className="ps-row">
            <button type="button" className="ps-btn" onClick={() => p.onOrder(true)}>Bring forward</button>
            <button type="button" className="ps-btn" onClick={() => p.onOrder(false)}>Send back</button>
            <button type="button" className="ps-btn ps-btn--quiet" onClick={() => p.onArrange('front')}>To the front</button>
            <button type="button" className="ps-btn ps-btn--quiet" onClick={() => p.onArrange('back')}>To the back</button>
            <button type="button" className="ps-btn" onClick={p.onLock}>Lock</button>
            <button type="button" className="ps-btn ps-btn--danger" onClick={p.onDelete}>Delete</button>
          </div>
          <p className="ps-note">Arrow keys nudge the selected artwork, Shift moves it ten steps. Ctrl+D copies, Ctrl+A selects all, hold Alt while dragging to skip the snap guides.</p>
        </fieldset>
      )}
    </section>
  );
}
