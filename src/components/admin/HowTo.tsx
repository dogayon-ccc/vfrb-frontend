// "?" help button: opens a short how-to panel on demand. Closed by default, Escape or an outside click closes it.
import { useState, useId, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import type { HowToStep } from './guides';
export type { HowToStep } from './guides';
export { OUTPUT_LOG_STEPS, PAYMENT_STEPS, QC_STEPS, QC_FOOTER } from './guides';

export default function HowTo({ title, steps, footer }: { id?: string; title: string; steps: HowToStep[]; footer?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 12 });
  const panel = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // The panel lives on <body> so no page section can cover or clip it.
  const place = () => {
    const r = btn.current?.getBoundingClientRect(); if (!r) return;
    const w = Math.min(420, window.innerWidth - 24);
    setPos({ top: r.bottom + 6, left: Math.max(12, Math.min(r.left, window.innerWidth - w - 12)) });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const away = (e: MouseEvent) => { const t = e.target as Node; if (!btn.current?.contains(t) && !box.current?.contains(t)) close(); };
    const scroll = (e: Event) => { if (!box.current?.contains(e.target as Node)) close(); };
    document.addEventListener('keydown', key); document.addEventListener('mousedown', away);
    window.addEventListener('resize', place); window.addEventListener('scroll', scroll, true);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('mousedown', away); window.removeEventListener('resize', place); window.removeEventListener('scroll', scroll, true); };
  }, [open]);

  return (
    <span className="adm-help">
      <button ref={btn} type="button" className="adm-help-btn" aria-label={title} title={title} aria-expanded={open} aria-controls={panel} onClick={() => setOpen((v) => !v)}>
        <span aria-hidden="true">?</span>
      </button>
      {open && createPortal(
        <div ref={box} id={panel} role="region" aria-label={title} className="adm-help-panel" style={{ top: pos.top, left: pos.left }}>
          <b>{title}</b>
          <ol>{steps.map((s) => <li key={s.title}><b>{s.title}.</b> {s.body}</li>)}</ol>
          {footer && <p>{footer}</p>}
        </div>,
        document.body,
      )}
    </span>
  );
}
