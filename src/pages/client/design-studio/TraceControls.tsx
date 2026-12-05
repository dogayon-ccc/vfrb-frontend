// Tracing guide controls (Garment panel): show/hide, under or over the garment, opacity, size, position and remove.
import { TRACE_LIMITS, guideSide, patchPicture, pictureFor, removeView } from './traceGuide';

function Range({ label, value, range: [min, max], unit = '%', onChange }: any) {
  return (
    <label className="ds-ins-range ds-byo-range">
      <span>{label} <output>{value}{unit}</output></span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={e => onChange(Number(e.target.value))}/>
    </label>
  );
}

// overOnly: panel garments have a filled outline, so the guide always sits over it. `face` is the garment view on screen, when the host knows it.
export default function TraceControls({ trace, setTrace, overOnly = false, face }: any) {
  if (!trace) return null;
  const side = guideSide(trace, face), pic = pictureFor(trace, side), two = !!trace.other;
  const set = patch => setTrace(t => (t ? { ...t, ...patch } : t));
  const place = patch => setTrace(t => patchPicture(t, side, patch));
  const show = [...(face ? [[null, 'Match garment']] : []), ['front', 'Front'], ['back', 'Back']] as [string | null, string][];
  const on = face ? trace.pick : side;
  return (
    <section className="ds-trace-ctl" aria-label="Tracing guide">
      <p className="ds-h3">Tracing guide</p>
      <div className="ds-chips" role="group" aria-label="Picture shown">
        {show.map(([v, label]) => <button key={label} type="button" className="ds-chip" aria-pressed={on === v} onClick={() => set({ pick: v })}>{label}</button>)}
      </div>
      <p className="ds-note" role="status">{pic ? `${pic.name}: ${side} picture, see-through, never exported or sent with the order.` : `There is no ${side} picture. ${two ? '' : 'Choose the other view to see yours.'}`}</p>
      <div className="ds-chips">
        <button type="button" className="ds-chip" onClick={() => set({ hidden: !trace.hidden })}>{trace.hidden ? 'Show' : 'Hide'}</button>
        {!overOnly && <button type="button" className="ds-chip" aria-pressed={trace.over} onClick={() => set({ over: !trace.over })} title="Over the garment while you trace details; under it to compare the outline">{trace.over ? 'Over garment' : 'Under garment'}</button>}
        {pic && <button type="button" className="ds-chip" onClick={() => place({ x: 0, y: 0, scale: 100, rotate: 0 })}>Reset position</button>}
        {pic && two && <button type="button" className="ds-chip" onClick={() => setTrace(t => removeView(t, side))}>Remove {side}</button>}
        <button type="button" className="ds-chip" onClick={() => setTrace(null)}>{two ? 'Remove both' : 'Remove'}</button>
      </div>
      {pic && <>
        <Range label="Opacity" value={pic.opacity} range={TRACE_LIMITS.opacity} onChange={v => place({ opacity: v })}/>
        <Range label="Size" value={pic.scale} range={TRACE_LIMITS.scale} onChange={v => place({ scale: v })}/>
        <Range label="Rotate" value={pic.rotate} range={TRACE_LIMITS.rotate} unit="°" onChange={v => place({ rotate: v })}/>
        <Range label="Move left / right" value={pic.x} range={TRACE_LIMITS.x} onChange={v => place({ x: v })}/>
        <Range label="Move up / down" value={pic.y} range={TRACE_LIMITS.y} onChange={v => place({ y: v })}/>
      </>}
    </section>
  );
}
