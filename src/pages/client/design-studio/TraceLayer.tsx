// The tracing guide drawn in logical px inside a stage, so it zooms and pans with the garment. A DOM image, never a canvas object:
// exports, thumbnails and saves never see it. Under the garment by default (the canvas paints over it); over it while tracing.
// With front and back pictures it shows the one for `face`, or the view the customer pinned.
import { useEffect, useState } from 'react';
import { guideFor, traceBox } from './traceGuide';

export default function TraceLayer({ trace, w, h, over = false, face }: any) {
  const [nat, setNat] = useState<{ src: string; w: number; h: number } | null>(null);
  const guide = guideFor(trace, face);
  const src = guide?.src;
  useEffect(() => { setNat(n => (n && n.src === src ? n : null)); }, [src]);
  if (!guide || guide.hidden || !w || !h) return null;
  const b = traceBox(guide, w, h, nat?.src === src ? nat : null);
  return <img key={src} className={over ? 'ds-trace ds-trace--panel' : 'ds-trace'} src={src} alt="" aria-hidden="true" draggable={false} data-over={!over && guide.over ? '1' : undefined} data-view={guide.side}
    onLoad={e => setNat({ src: guide.src, w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
    style={{ left: b.left, top: b.top, width: b.width, height: b.height, opacity: guide.opacity / 100, transform: guide.rotate ? `rotate(${guide.rotate}deg)` : undefined }}/>;
}
