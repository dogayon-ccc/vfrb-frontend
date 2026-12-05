// Front and back reference pictures on the start screen: add, replace or remove each, and swap them if they were labelled the wrong way round.
import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { addOtherView, patchPicture, pictureFor, removeView, swapViews } from './traceGuide';
import { readReference, REFERENCE_ACCEPT } from './readReference';

const VIEWS = [['front', 'Front'], ['back', 'Back']] as const;

export default function ReferenceViews({ trace, setTrace }: { trace: any; setTrace: (v: any) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<{ side: string; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<'front' | 'back'>('front');

  const choose = (side: 'front' | 'back') => { target.current = side; input.current?.click(); };
  const take = async (side: 'front' | 'back', file?: File) => {
    if (!file) return;
    setBusy(side); setProblem(null);
    const r = await readReference(file);
    setBusy(null);
    if (!r.ok) { setProblem({ side, text: r.message }); return; }
    const pic = { src: r.src, name: r.name };
    setTrace((t: any) => {
      if (!t) return { ...pic, side };
      // A new picture starts at the default position; the other view keeps its own.
      return pictureFor(t, side) ? patchPicture(t, side, { ...pic, x: 0, y: 0, scale: 100, rotate: 0 }) : addOtherView(t, pic);
    });
  };

  return (
    <div className="ds-hub-views">
      <ul>
        {VIEWS.map(([side, label]) => {
          const pic = pictureFor(trace, side);
          return (
            <li key={side} data-view={side} onDragOver={e => { e.preventDefault(); e.stopPropagation(); }}
              onDrop={e => { e.preventDefault(); e.stopPropagation(); take(side, e.dataTransfer.files?.[0]); }}>
              <h3>{label} view{side === 'back' && <span> (optional)</span>}</h3>
              <div className="ds-hub-frame">
                {pic ? <img src={pic.src} alt={`${label} reference: ${pic.name}`}/> : <ImagePlus size={36} aria-hidden="true"/>}
              </div>
              {pic && <p className="ds-hub-name">{pic.name}</p>}
              <div className="ds-hub-actions">
                <button type="button" className={pic ? 'ds-btn' : 'ds-btn ds-btn--primary'} disabled={busy !== null} onClick={() => choose(side)}>
                  {busy === side ? 'Reading image…' : pic ? `Replace ${side}` : `Upload ${side} picture`}
                </button>
                {pic && <button type="button" className="ds-btn" disabled={busy !== null} onClick={() => setTrace((t: any) => removeView(t, side))}>Remove {side}</button>}
              </div>
              {problem?.side === side && <p role="alert" className="ds-hub-error">{problem.text}</p>}
            </li>
          );
        })}
      </ul>
      <input ref={input} type="file" hidden accept={REFERENCE_ACCEPT}
        onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; take(target.current, f); }}/>
      {trace && <button type="button" className="ds-btn" onClick={() => setTrace(swapViews)}>{trace.other ? 'Swap front and back' : `This is the ${trace.side === 'back' ? 'front' : 'back'} view`}</button>}
      <p className="ds-hub-note">PNG, JPG, WEBP or SVG, up to 5 MB each. You can also drop a file on a view.</p>
    </div>
  );
}
