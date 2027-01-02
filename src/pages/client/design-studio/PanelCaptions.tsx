// Small names under each flat piece, so laid-apart pieces read as parts of one garment.
import type { PieceCaption } from './panelCaptions';

export default function PanelCaptions({ items }: { items: PieceCaption[] }) {
  return (
    <div className="ps-captions" aria-hidden="true">
      {items.map(c => <span key={c.part} className="ps-caption" data-inside={c.fy > 0.965 || undefined} style={{ left: `${c.fx * 100}%`, top: `${Math.min(c.fy, 0.985) * 100}%` }}>{c.text}</span>)}
    </div>
  );
}
