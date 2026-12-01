// A small bar that rides above the selected artwork: the five things people reach for most. It follows the selection and flips below it near the top edge.
import { Copy, Lock, BringToFront, SendToBack, Trash2 } from 'lucide-react';
import { barPlacement, type Box } from './panelGeometry';

export const BAR_SIZE = { w: 236, h: 52 };

export interface PanelSelectionBarProps {
  box: Box; scale: number; sheet: { w: number; h: number }; count: number;
  onCopy: () => void; onForward: () => void; onBackward: () => void; onLock: () => void; onDelete: () => void;
}

export default function PanelSelectionBar({ box, scale, sheet, count, onCopy, onForward, onBackward, onLock, onDelete }: PanelSelectionBarProps) {
  const { left, top } = barPlacement(box, scale, sheet, BAR_SIZE);
  const what = count > 1 ? `${count} pieces` : 'artwork';
  const icon = { size: 20, strokeWidth: 2, 'aria-hidden': true } as const;
  return (
    <div className="ps-selbar" role="toolbar" aria-label="Selected artwork" style={{ left, top }}>
      <button type="button" aria-label={`Copy ${what}`} title="Copy (Ctrl+D)" onClick={onCopy}><Copy {...icon} /></button>
      <button type="button" aria-label="Bring forward" title="Bring forward (Ctrl+])" onClick={onForward}><BringToFront {...icon} /></button>
      <button type="button" aria-label="Send back" title="Send back (Ctrl+[)" onClick={onBackward}><SendToBack {...icon} /></button>
      <button type="button" aria-label={`Lock ${what}`} title="Lock (Ctrl+Shift+L). Unlock it in the layers list." onClick={onLock}><Lock {...icon} /></button>
      <button type="button" className="ps-selbar-danger" aria-label={`Delete ${what}`} title="Delete" onClick={onDelete}><Trash2 {...icon} /></button>
    </div>
  );
}
