// Order Wizard: Design → Sizes → Delivery → Review, then MaterialsReveal for each created order.
// A Studio design (or each piece of a uniform set) arrives via sessionStorage and is never re-entered here.
import { useEffect, useMemo, useRef, useState } from 'react';
import usePageTitle from '../../hooks/usePageTitle';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import axios from 'axios';
import MaterialsReveal from './MaterialsReveal';
import { AlertBanner, NavIcon, PageHeader } from '../../components/ui';
import { clearStudioHandoff, draftFingerprint, peekDesignRef } from '../../utils/studioHandoff';
import { qtyShort } from '../../utils/orderQuantity';
import { orderQueue, ROLE_LABEL } from './design-studio/uniformSet';
import { isCompleteOutfit } from './design-studio/garmentCatalog';
import { STEPS, INIT, SHARED, prefillFrom, validateStep, garmentKind, garmentOf } from './order-wizard/orderForm';
import { INCOMPLETE_COPY, orderKind, sizeProblems, submitStudioOrder, onceAtATime, type StudioPiece } from './order-wizard/studioSetOrder';
import { StepDesign, StepSizes, StepDelivery, StepReview } from './order-wizard/WizardSteps';
import { SummaryPanel, SummaryBar } from './order-wizard/OrderSummary';
import { garmentLabel } from '../../utils/designName';
import SetUploadOrder from './order-wizard/SetUploadOrder';
import AfterSubmit from './order-wizard/AfterSubmit';

// Older builds placed one order per piece and remembered progress here; the key is cleared once so nothing stale is read.
const LEGACY_PLACED_KEY = 'set_orders_placed';

// Reads the Studio / My Designs handoff once: one form per piece, or one empty form for an upload order.
function readHandoff() {
  const ref = peekDesignRef();
  try {
    const raw = sessionStorage.getItem('studio_config');
    if (!raw) return { studios: [null], forms: [{ ...INIT, design_ref_file: ref }], fp: null, bad: false };
    const parsed = JSON.parse(raw);
    const list = orderQueue(parsed) ?? [parsed];
    return { studios: list, forms: list.map((cfg, i) => ({ ...INIT, ...prefillFrom(cfg), design_ref_file: i === 0 ? ref : null })), fp: draftFingerprint(parsed), bad: false };
  } catch {
    return { studios: [null], forms: [{ ...INIT, design_ref_file: ref }], fp: null, bad: true };
  }
}

// Upload-first orders are a complete top + bottom set with two size matrices. A Studio design is sent as ONE parent order: a set (top + bottom)
// or a full-length garment, through studio_set + size_matrix (order-wizard/studioSetOrder.ts).
export default function OrderWizard() {
  const [studioOrder] = useState(() => { try { return !!sessionStorage.getItem('studio_config') || !!peekDesignRef(); } catch { return false; } });
  return studioOrder ? <StudioOrderWizard /> : <SetUploadOrder />;
}

function StudioOrderWizard() {
  usePageTitle('Place an order');
  const nav = useNavigate();
  const [init] = useState(readHandoff);
  const [studios, setStudios] = useState(init.studios);
  const [forms, setForms] = useState(init.forms);
  const [errs, setErrs] = useState(() => init.forms.map(() => ({})));
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [apiErr, setApiErr] = useState('');
  const [created, setCreated] = useState(null);
  const [failStep, setFailStep] = useState<number | null>(null);
  const [dupId, setDupId] = useState<number | null>(null);
  const [revealIdx, setRevealIdx] = useState(0);
  const cardRef = useRef(null);
  const moved = useRef(false);

  const isSet = forms.length > 1;
  const roleOf = i => studios[i]?.uniformSet?.role ?? null;
  const pieceName = i => `${ROLE_LABEL[roleOf(i)] ?? `Piece ${i + 1}`}: ${garmentLabel(forms[i].garment_type) || 'Garment'}`;
  const titleOf = i => (isSet ? pieceName(i) : null);
  const kindOf = i => garmentKind(forms[i].garment_type || garmentOf(studios[i]), roleOf(i));
  // What the server is sent: each piece's slot (top, bottom or full), garment, saved design and size form.
  const pieces: StudioPiece[] = useMemo(() => studios.map((st, i) => ({
    slot: st?.uniformSet?.role ?? (isCompleteOutfit(garmentOf(st)) ? 'full' : null), garment: forms[i].garment_type || garmentOf(st),
    cfg: st, form: forms[i], previewPng: st?.previewPng ?? null,
  })) as StudioPiece[], [studios, forms]);
  const kind = orderKind(pieces);
  const incomplete = kind === 'incomplete';
  const live = useRef<any>(null);
  live.current = { pieces, forms };
  // One request for the whole order; a second click while it runs gets the same promise.
  const send = useRef(onceAtATime(() => {
    const { pieces: ps, forms: fs } = live.current;
    return submitStudioOrder(fd => axios.post('/api/customer/orders', fd, { headers: { 'Content-Type': 'multipart/form-data' } }), ps, { colour: fs[0].color, snapshot: fs[0].design_3d_snapshot, reference: fs[0].design_ref_file });
  })).current;

  useEffect(() => {
    document.documentElement.dataset.wizard = '1';
    return () => { delete document.documentElement.dataset.wizard; };
  }, []);

  // After a step change: scroll up and move focus to the step card for screen readers.
  useEffect(() => {
    if (!moved.current) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    cardRef.current?.focus({ preventScroll: true });
    moved.current = false;
  }, [step]);

  const setFor = i => (k, v) => {
    setForms(fs => fs.map((f, n) => (n === i || SHARED.includes(k) ? { ...f, [k]: v } : f)));
    setErrs(es => es.map((e, n) => (n === i ? { ...e, [k]: '' } : e)));
  };

  const goTo = n => { moved.current = true; setApiErr(''); setErrs(forms.map(() => ({}))); setStep(n); };
  const validate = () => {
    const all = forms.map((f, i) => (step === 2 && i > 0 ? {} : validateStep(step, f, studios[i])));
    if (step === 1 && kind === 'set') {
      const gap = sizeProblems(pieces).find(m => m.startsWith('A full set'));
      if (gap) all[all.length - 1] = { ...all[all.length - 1], sizes: all[all.length - 1].sizes || gap };
    }
    setErrs(all);
    return all.every(e => !Object.values(e).some(Boolean));
  };
  // A failed Next takes keyboard and screen-reader users to the first problem; its message is already a role="alert".
  const focusErr = useRef(false);
  const next = () => { if (validate()) goTo(step + 1); else focusErr.current = true; };
  useEffect(() => {
    if (!focusErr.current) return;
    focusErr.current = false;
    const hit = cardRef.current?.querySelector('[aria-invalid="true"], [data-error]');
    const el = hit?.matches('input,select,textarea,button') ? hit : hit?.querySelector('input:not([type=file]),select,textarea,button');
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
    el.focus({ preventScroll: true });
  }, [errs]);

  const clearDesign = () => {
    clearStudioHandoff();
    setStudios([null]);
    setForms(f => [{ ...INIT, ...Object.fromEntries(SHARED.map(k => [k, f[0][k]])) }]);
    setErrs([{}]);
    goTo(0);
  };

  const submit = async () => {
    setBusy(true); setApiErr(''); setDupId(null); setFailStep(null);
    const r = await send();
    if (r.ok === false) {
      const f = r.failure;
      setApiErr(f.message);
      if (f.kind === 'duplicate') setDupId(f.orderId ?? null);
      if (f.kind === 'invalid' && f.step != null) setFailStep(f.step);
      setBusy(false);
      return;
    }
    // Retire the account draft only if it still holds the design that was handed in.
    const fp = init.fp;
    if (fp) axios.get('/api/customer/drafts/latest')
      .then(d => { if (draftFingerprint(d.data?.draft?.studio_config) === fp) return axios.delete('/api/customer/drafts/latest'); })
      .catch(() => {});
    clearStudioHandoff();
    try { sessionStorage.removeItem(LEGACY_PLACED_KEY); } catch { /* storage blocked */ }
    setRevealIdx(0); setCreated([r.order]); setBusy(false);
  };
  const openDuplicate = () => { clearStudioHandoff(); nav(`/orders/${dupId}`); };

  const createdOrder = created?.[revealIdx];
  if (createdOrder) return (
    <MaterialsReveal key={createdOrder.order_id} order={createdOrder}
      onDone={() => (revealIdx < created.length - 1 ? setRevealIdx(revealIdx + 1) : nav(`/orders/${created[0].order_id}`, { state: { justCreated: true } }))}/>
  );

  const perPiece = render => forms.map((f, i) => <div key={i} className="wz-piece">{render(f, i)}</div>);
  const common = i => ({ form: forms[i], set: setFor(i), errors: errs[i] ?? {}, studio: studios[i], title: titleOf(i), uid: `wz${i}` });
  const body = [
    () => perPiece((_, i) => <StepDesign {...common(i)} onOpenStudio={() => nav('/design-studio')}/>),
    () => perPiece((_, i) => <StepSizes {...common(i)} kind={kindOf(i)} allowCustom={false}/>),
    () => <StepDelivery form={forms[0]} set={setFor(0)} errors={errs[0] ?? {}}/>,
    () => perPiece((_, i) => <StepReview {...common(i)} sharedShown={i > 0} onEdit={goTo}/>),
  ][step];
  const last = step === STEPS.length - 1;
  const belowMin = forms.some(f => qtyShort(f));

  return (
    <div className="cx-page wz-page">
      <PageHeader back={{ to: '/design-studio', label: 'Design Studio' }} eyebrow="Create order · Studio design" title={isSet ? 'Order a uniform set' : 'Place an order'}
        subtitle={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`} />
      <ol className="wz-steps" aria-label="Order steps">
        {STEPS.map((l, i) => (
          <li key={l} className="wz-step" data-s={i < step ? 'done' : i === step ? 'now' : 'todo'} aria-current={i === step ? 'step' : undefined}>
            {i < step
              ? <button type="button" className="wz-dot" onClick={() => goTo(i)} aria-label={`Back to ${l}`}><NavIcon name="success" size={14}/></button>
              : <span className="wz-dot">{i + 1}</span>}
            <span className="wz-lbl">{l}</span>
          </li>
        ))}
      </ol>

      {init.bad && <AlertBanner tone="warning" title="Your saved design couldn't be read">Reopen it from My Designs, or order from your own file below.</AlertBanner>}
      {incomplete && (
        <AlertBanner tone="warning" title="This design is not a complete uniform">
          {INCOMPLETE_COPY} <button type="button" className="wz-clear" onClick={() => nav('/design-studio')}>Open Design Studio</button>
        </AlertBanner>
      )}
      {isSet && <p className="wz-set" role="note">Uniform set: <strong>{forms.map((_, i) => pieceName(i)).join(' + ')}</strong>. Both pieces are placed together as one order.</p>}

      <div className="wz-cols">
        <div className="wz-main">
          <motion.section key={step} className="cx-card wz-card" ref={cardRef} tabIndex={-1} aria-label={`Step ${step + 1}: ${STEPS[step]}`}
            initial={moved.current ? { opacity: 0, y: 8 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
            {body()}
            {step === 0 && studios[0] && <button type="button" className="wz-clear" onClick={clearDesign}>Order from my own file instead</button>}
          </motion.section>

          {apiErr && (
            <div className="wz-err" role="alert" tabIndex={-1} ref={el => el?.focus({ preventScroll: false })}>
              <NavIcon name="warning" size={14}/> {apiErr}
              {dupId && <> <button type="button" className="wz-clear" onClick={openDuplicate}>View order #{dupId}</button></>}
              {failStep != null && failStep !== step && <> <button type="button" className="wz-clear" onClick={() => goTo(failStep)}>Go to {STEPS[failStep]}</button></>}
            </div>
          )}

          <div className="wz-actions">
            <SummaryBar forms={forms} studios={studios}/>
            <div className="wz-btns">
              <button type="button" className="cx-btn cx-btn-s" onClick={step ? () => goTo(step - 1) : () => nav(-1)}>{step ? 'Back' : 'Cancel'}</button>
              <button type="button" className="cx-btn cx-btn-p wz-next" aria-busy={busy || undefined} disabled={busy || incomplete || (last && belowMin)} onClick={last ? submit : next}>
                {busy ? 'Submitting…' : last ? 'Submit order' : `Next: ${STEPS[step + 1]}`}
              </button>
            </div>
          </div>
        </div>
        <div className="wz-side"><SummaryPanel forms={forms} studios={studios}/><AfterSubmit kind="studio"/></div>
      </div>
    </div>
  );
}
