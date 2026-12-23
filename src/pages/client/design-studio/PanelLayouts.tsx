import LayoutPreview from './LayoutPreview';
import type { OfferedLayout } from './layoutLibrary';
import './panelLayouts.css';

export default function PanelLayouts({ layouts, side, disabled, onPick }: { layouts: OfferedLayout[]; side: string; disabled: boolean; onPick: (l: OfferedLayout) => void }) {
  return (
    <details className="ps-lays">
      <summary>Ready-made layouts ({layouts.length})</summary>
      {layouts.length === 0
        ? <p className="ps-note">No layout fits the {side} of this garment. Add text or a shape instead.</p>
        : (
          <ul>
            {layouts.map(l => (
              <li key={l.id}>
                <button type="button" disabled={disabled} title={l.note} onClick={() => onPick(l)}><LayoutPreview layout={l} /><span>{l.name}</span></button>
              </li>
            ))}
          </ul>
        )}
    </details>
  );
}
