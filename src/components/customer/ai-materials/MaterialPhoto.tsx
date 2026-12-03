// Picture for one suggested material, with a caption that says what the picture is.
import { useState } from 'react';
import { NavIcon } from '../../ui/icons';
import { materialColour } from '../../../utils/materialColour';
import { classifyPhoto, PHOTO_CAPTION } from '../../../utils/materialImage';
import type { MaterialLine } from '../../../utils/aiMaterials';

const weave = (hex: string) => `repeating-linear-gradient(0deg, rgb(255 255 255 / .09) 0 2px, transparent 2px 4px),
  repeating-linear-gradient(90deg, rgb(0 0 0 / .11) 0 2px, transparent 2px 4px), ${hex}`;

function Sketch({ line }: { line: MaterialLine }) {
  const hex = materialColour(line.name) as string | null;
  if (/fabric|lining/i.test(line.category)) return <div className="aim-tile" aria-hidden="true" style={{ background: weave(hex ?? 'var(--bg-surface-2)') }}/>;
  if (/thread/i.test(line.category)) {
    const c = hex ?? 'var(--text-faint)';
    return (
      <div className="aim-tile aim-tile--paper" aria-hidden="true">
        <svg width="64" height="88" viewBox="0 0 64 88">
          <rect x="6" y="4" width="52" height="10" rx="3" fill="var(--kraft, #C9A27A)"/>
          <rect x="6" y="74" width="52" height="10" rx="3" fill="var(--kraft, #C9A27A)"/>
          <rect x="12" y="14" width="40" height="60" fill={c}/>
          {[22, 30, 38, 46, 54, 62].map((y) => <line key={y} x1="12" x2="52" y1={y} y2={y + 2} stroke="rgb(0 0 0 / .16)" strokeWidth="1.5"/>)}
        </svg>
      </div>
    );
  }
  return <div className="aim-tile aim-tile--paper" aria-hidden="true"><NavIcon name="package" size={32} color="var(--pr-ink-muted)"/></div>;
}

export function MaterialPhoto({ line }: { line: MaterialLine }) {
  const [broken, setBroken] = useState(false);
  const info = classifyPhoto(line.imageUrl);
  const kind = broken ? 'sketch' : info.kind;
  const cap = PHOTO_CAPTION[kind];
  return (
    <figure className="aimx-photo" data-kind={kind}>
      <div className="aimx-frame">
        {kind !== 'sketch' && info.src
          ? <img src={info.src} alt={`${line.name} (${cap.label.toLowerCase()})`} loading="lazy" decoding="async" onError={() => setBroken(true)}/>
          : <Sketch line={line}/>}
        <span className="aimx-cat">{line.category}</span>
      </div>
      <figcaption><strong>{cap.label}</strong>{cap.note && <span> {cap.note}</span>}</figcaption>
    </figure>
  );
}
