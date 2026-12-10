// "?" help button: opens a short how-to panel on demand. Closed by default, Escape or an outside click closes it.
import { useState, useId, useEffect, useRef } from 'react';

import type { HowToStep } from './guides';
export type { HowToStep } from './guides';
export { OUTPUT_LOG_STEPS, PAYMENT_STEPS, QC_STEPS, QC_FOOTER } from './guides';

export default function HowTo({ title, steps, footer }: { id?: string; title: string; steps: HowToStep[]; footer?: string }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const away = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', away); };
  }, [open]);
  return (
    <span className="adm-help" ref={box}>
      <button type="button" className="adm-help-btn" aria-label={title} title={title} aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">?</span>
      </button>
      {open && (
        <div id={panel} role="region" aria-label={title} className="adm-help-panel">
          <b>{title}</b>
          <ol>{steps.map((s) => <li key={s.title}><b>{s.title}.</b> {s.body}</li>)}</ol>
          {footer && <p>{footer}</p>}
        </div>
      )}
    </span>
  );
}
