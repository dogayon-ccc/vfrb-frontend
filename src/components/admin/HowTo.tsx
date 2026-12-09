// Collapsible "How this works" card. Open the first time, then remembers the choice in this browser only.
import { useState, useId } from 'react';
import { NavIcon } from '../ui/icons';

const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage can be blocked */ } };

export type HowToStep = { title: string; body: string };

export default function HowTo({ id, title, steps, footer }: { id: string; title: string; steps: HowToStep[]; footer?: string }) {
  const key = `vfrb_howto_${id}`;
  const [open, setOpen] = useState(() => read(key) !== 'closed');
  const panel = useId();
  const toggle = () => { setOpen((v) => { write(key, v ? 'closed' : 'open'); return !v; }); };
  return (
    <section className="adm-callout info" style={{ display: 'block', marginBottom: 14 }} aria-label={title}>
      <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panel}
        style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', minHeight: 44, background: 'none', border: 0, padding: 0, font: 'inherit', color: 'inherit', cursor: 'pointer', textAlign: 'left' }}>
        <NavIcon name="info" size={16} color="currentColor" />
        <b style={{ flex: 1, margin: 0 }}>{title}</b>
        <span style={{ fontSize: 12 }}>{open ? 'Hide' : 'Show'}</span>
      </button>
      {open && (
        <div id={panel}>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20, display: 'grid', gap: 6 }}>
            {steps.map((s) => <li key={s.title}><b>{s.title}.</b> {s.body}</li>)}
          </ol>
          {footer && <p style={{ margin: '10px 0 0', fontSize: 12, opacity: 0.85 }}>{footer}</p>}
        </div>
      )}
    </section>
  );
}

export const OUTPUT_LOG_STEPS: HowToStep[] = [
  { title: 'Pick the order and your stage', body: 'Stages run in this order: Pattern, Cutting, Segregation, Sewing, QC, Pressing, Packing.' },
  { title: 'Enter the pieces finished today, per size', body: 'A stage can only log pieces the stage before it has released. If a size is full, the form tells you how many remain.' },
  { title: 'Save once', body: 'If the connection drops, press Log output again. The same entry is never counted twice. If you see "Already saved", it went through.' },
  { title: 'QC is inspected piece by piece', body: 'At the QC stage the inspection card opens here. The order moves to Pressing only when every piece has passed.' },
];

export const QC_STEPS: HowToStep[] = [
  { title: 'Answer the batch checks', body: 'Mark stitching, color, size, labels and finish as Pass or Fail. Buttons and zip are optional.' },
  { title: 'List the pieces that passed', body: 'Every physical piece is inspected; there is no sampling. Type piece numbers or ranges, like 1-20, 25. A piece that passed is final and cannot be inspected again.' },
  { title: 'Add each piece that failed', body: 'Give its number, pick the defect, and add a note if it is Other. Failed pieces go to the rework queue.' },
  { title: 'Measure if needed', body: 'Enter how many inches a measurement is over (+) or under (−) the spec. More than 1 inch fails the size check and needs a failed piece.' },
  { title: 'Save, then rework and re-test', body: 'After rework, inspect the same piece number again from the rework queue. Each re-test adds a new line to the piece history; nothing is edited or deleted.' },
];
export const QC_FOOTER = 'If your order has a component and size breakdown, you can tag pieces with it. Tag every piece in an entry or none of them: a failed piece takes the passed pieces\' tag unless you change it. Only QC staff or a manager can save QC; any other account sees the server\'s message and nothing is saved.';

export const PAYMENT_STEPS: HowToStep[] = [
  { title: 'Wait for the bank transfer', body: 'The customer pays the full price once, by bank transfer to BDO or Metrobank, after delivery. There is no down payment, partial payment, cash, GCash or e-wallet.' },
  { title: 'Check the bank receipt', body: 'Record the payment only after you have seen the transfer arrive in the bank. Tick the receipt box to confirm it.' },
  { title: 'Record the full balance', body: 'The amount is fixed at the exact balance from the agreed total and cannot be edited. Choose the bank and add the bank reference number if you have it.' },
  { title: 'Check the result', body: 'After saving, the balance shows zero and the order moves from For delivery to Completed. If the server refuses, the payment was not recorded and the message says why.' },
];
