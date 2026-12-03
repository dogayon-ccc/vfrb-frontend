// Explanation, human-review and decision UI for AI Materials. Pure presentation: every decision goes through a `submit`
// callback that talks to the API, and what is shown as "accepted" always comes back from the server.
import { useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import useDialogFocus from '../../../hooks/useDialogFocus';
import { NavIcon } from '../../ui/icons';
import { Button, Field, AlertBanner } from '../../ui';
import type { DecideOutcome } from '../../../hooks/useAiMaterials';
import {
  SOURCE_COPY, canDecide, decisionLabel,
  type AiError, type Decision, type DecisionAction, type Source,
} from '../../../utils/aiMaterials';

export function AimDialog({ title, sub, icon, onClose, footer, children, width = 480 }: {
  title: string; sub?: string; icon: string; onClose: () => void; footer: ReactNode; children: ReactNode; width?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const id = useRef(`aim-dlg-${Math.random().toString(36).slice(2, 8)}`).current;
  useDialogFocus(ref, { onClose } as any); // the hook's option type omits onClose (pre-existing typing gap)
  return createPortal(
    <AnimatePresence>
      <motion.div className="aim-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .2 }} onClick={onClose}>
        <motion.div ref={ref} className="aim-dlg" role="dialog" aria-modal="true" aria-labelledby={id} style={{ '--w': `${width}px` } as any}
          initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .2, ease: 'easeOut' }}
          onClick={(e) => e.stopPropagation()}>
          <header className="aim-dlg-h">
            <h2 id={id}><NavIcon name={icon} size={18} color="currentColor"/>{title}</h2>
            {sub && <p>{sub}</p>}
          </header>
          <div className="aim-dlg-b">{children}</div>
          <footer className="aim-dlg-f">{footer}</footer>
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.querySelector('.cm-shell') ?? document.body,
  );
}

// Where the list came from, in plain words.
export function SourceBanner({ source, summary }: { source: Source | null; summary: string }) {
  const copy = source ? SOURCE_COPY[source] : null;
  if (!copy && !summary) return null;
  return (
    <section className={`aimx-source${source === 'catalog_default' ? ' aimx-source--std' : ''}`} aria-label="Where these suggestions come from">
      {copy && (
        <p className="aimx-source-row">
          <span className="aimx-badge"><NavIcon name={source === 'catalog_default' ? 'package' : 'ai'} size={14} color="currentColor"/>{copy.label}</span>
          <span>{copy.detail}</span>
        </p>
      )}
      {summary && <p className="aimx-summary">{summary}</p>}
    </section>
  );
}

export function ReviewNotice() {
  return (
    <div className="aimx-review" role="note">
      <NavIcon name="info" size={18} color="currentColor"/>
      <p><strong>A person reviews this.</strong> These are suggestions only. They are not approved materials, not a stock check and not a purchase. VFRB staff decide the real materials, quantities and buying.</p>
    </div>
  );
}

// Fixed statements about this page, written by the frontend. They describe what the suggestion does not cover; they are not API data.
export function LimitationsPanel() {
  return (
    <details className="aimx-limits">
      <summary>What these suggestions do not cover</summary>
      <ul>
        <li>No quantities, yardage, prices or stock levels. VFRB sets those.</li>
        <li>Colour fit compares catalogue colours with your order. Staff check the real fabric.</li>
        <li>Suggestions come from the VFRB materials catalogue only.</li>
        <li>Answering here does not approve your order or start production.</li>
      </ul>
    </details>
  );
}

const STATE_TEXT: Record<Decision, string> = {
  none: 'Ask for suggestions to begin.',
  generating: 'New suggestions are being prepared for this order. Check again in a moment. You can answer once they are ready.',
  awaiting: 'Review the suggestions, then accept or decline them. Staff are notified when you answer.',
  accepted: 'You accepted this list. VFRB staff will review it and confirm the final materials. Accepting does not buy, reserve or approve anything by itself.',
  rejected: 'You declined this list. VFRB staff have been told. You can ask for new suggestions or choose your own.',
};

export function DecisionPanel({ decision, busy, onAccept, onReject, onRegenerate, onSelfPick, regenerating }: {
  decision: Decision; busy: DecisionAction | null; regenerating: boolean;
  onAccept: () => void; onReject: () => void; onRegenerate: () => void; onSelfPick: () => void;
}) {
  const working = busy !== null || regenerating;
  return (
    <aside className="aimx-decide" aria-labelledby="aimx-decide-h">
      <h2 id="aimx-decide-h">Your answer</h2>
      <p className="aimx-state" data-state={decision} role="status">
        <span className="aimx-dot" aria-hidden="true"/>
        <strong>{decisionLabel(decision)}</strong>
      </p>
      <p className="aimx-state-t">{STATE_TEXT[decision]}</p>
      {canDecide(decision) && (
        <div className="aimx-btns">
          <Button variant="primary" icon="success" fullWidth onClick={onAccept} disabled={working} loading={busy === 'accept'}>Accept these materials</Button>
          <Button variant="secondary" fullWidth onClick={onReject} disabled={working} loading={busy === 'reject'}>Decline these materials</Button>
        </div>
      )}
      {decision !== 'accepted' && (
        <div className="aimx-more">
          <p>{decision === 'rejected' ? 'Next step' : 'Not quite right?'}</p>
          <Button variant="ghost" icon="ai" fullWidth onClick={onRegenerate} disabled={working || decision === 'generating'} loading={regenerating}>Ask the AI again</Button>
          <Button variant="ghost" icon="materials" fullWidth onClick={onSelfPick} disabled={working}>Modify: choose my own materials</Button>
        </div>
      )}
    </aside>
  );
}

// One dialog for accept and decline. `submit` returns the API outcome; the dialog never decides anything itself.
export function DecisionDialog({ action, subtitle, names, onClose, submit, onDone }: {
  action: DecisionAction; subtitle: string; names: string[]; onClose: () => void;
  submit: (notes: string) => Promise<DecideOutcome>;
  onDone: (repeated: boolean) => void;
}) {
  const accept = action === 'accept';
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<AiError | null>(null);
  const sending = useRef(false); // set synchronously so a double tap cannot send twice

  const send = async () => {
    if (sending.current) return;
    sending.current = true; setBusy(true); setErr(null);
    const out = await submit(notes);
    sending.current = false; setBusy(false);
    if (out.ok) onDone(out.repeated); else setErr(out.error);
  };

  // After these errors the answer cannot change from here, so the only useful action is to close.
  const final = err?.kind === 'conflict' || err?.kind === 'locked' || err?.kind === 'forbidden' || err?.kind === 'not_found' || err?.kind === 'unauthorized';

  return (
    <AimDialog title={accept ? 'Accept these materials' : 'Decline these materials'} icon={accept ? 'success' : 'info'} onClose={onClose} sub={subtitle}
      footer={<>
        <Button variant="secondary" onClick={onClose}>{final ? 'Close' : 'Cancel'}</Button>
        {!final && <Button variant="primary" onClick={send} loading={busy} disabled={busy}>{busy ? 'Sending…' : accept ? 'Accept and tell VFRB' : 'Decline and tell VFRB'}</Button>}
      </>}>
      <div className="aim-list">
        <p className="aim-list-h">{accept ? 'Materials you are accepting' : 'Materials you are declining'}</p>
        {names.map((n, i) => <div key={`${n}-${i}`} className="aim-list-row"><div><strong>{n}</strong></div></div>)}
      </div>
      <p className="aimx-dlg-note">{accept
        ? 'This records your answer for the VFRB team. Staff still review the list and confirm the final materials.'
        : 'This records your answer for the VFRB team. You can ask for new suggestions or choose your own afterwards.'}</p>
      <Field as="textarea" label={accept ? 'Note for the VFRB team (optional)' : 'Why are you declining? (optional, helps the team)'} rows={3} maxLength={1000} value={notes} disabled={final} onChange={(e: any) => setNotes(e.target.value)}
        placeholder={accept ? 'For example: prefer a cotton blend, navy thread' : 'For example: the colour is too light, or I need a stretch fabric'} style={{ resize: 'vertical', minHeight: 88 }}/>
      {err && <AlertBanner tone={err.kind === 'conflict' ? 'warning' : 'error'} title={err.kind === 'conflict' ? 'Already answered' : 'Not sent'} style={{ marginTop: 12 }}>{err.message}</AlertBanner>}
    </AimDialog>
  );
}
