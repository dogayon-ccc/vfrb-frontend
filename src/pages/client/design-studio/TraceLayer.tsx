// The tracing guide drawn in logical px inside a stage, so it zooms and pans with the garment. A DOM image, never a canvas object:
// exports, thumbnails and saves never see it. Under the garment by default (the canvas paints over it); over it while tracing.
import { useEffect, useState } from 'react';
import { traceBox } from './traceGuide';

export default function TraceLayer({ trace, w, h, over = false }: any) {
  const [nat, setNat] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => { setNat(null); }, [trace?.src]);
  if (!trace || trace.hidden || !w || !h) return null;
  const b = traceBox(trace, w, h, nat);
  return <img className={over ? 'ds-trace ds-trace--panel' : 'ds-trace'} src={trace.src} alt="" aria-hidden="true" draggable={false} data-over={!over && trace.over ? '1' : undefined}
    onLoad={e => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
    style={{ left: b.left, top: b.top, width: b.width, height: b.height, opacity: trace.opacity / 100, transform: trace.rotate ? `rotate(${trace.rotate}deg)` : undefined }}/>;
}
