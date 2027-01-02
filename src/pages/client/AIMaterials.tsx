// AI raw-material recommendation (customer). Recommendation only: the AI never sets quantities, prices, stock or order state.
// API contract: docs/AI_MATERIALS_API.md in vfrb-capstone. A decision is shown only after the server confirmed it.
import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import usePageTitle from '../../hooks/usePageTitle';
import { NavIcon } from '../../components/ui/icons';
import { fetchAllPages } from '../../utils/fetchAllPages';
import { cacheClear } from '../../utils/cache';
import { garmentLabel } from '../../utils/designName';
import { STATUS, StatusPill, EmptyState, ErrorState } from '../../components/customer/kit';
import { PageHeader, Button, Field, Skeleton, AlertBanner } from '../../components/ui';
import { MaterialCard, CAT, stripCodes, legacyToLine } from '../../components/customer/ai-materials/MaterialCard';
import {
  AimDialog, DecisionDialog, DecisionPanel, LimitationsPanel, ReviewNotice, SourceBanner,
} from '../../components/customer/ai-materials/Panels';
import { useAiMaterials, type DecideOutcome } from '../../hooks/useAiMaterials';
import {
  AiError, fetchCatalog, selectOwnMaterials, sendDecision, toAiError, type CatalogMaterial, type DecisionAction,
} from '../../utils/aiMaterials';
import '../../styles/ai-materials.css';

export { CAT, stripCodes };

// Customer label for an order status: stage names never reach the customer.
const statusLabel = (s: string) => ((STATUS as any)[s] ?? STATUS.pending).label;

// Short brand burst on accept (300 ms); nothing under reduced motion. Shared with MaterialsReveal.
const BURST = ['var(--teal)', 'var(--kraft, #C9A27A)', '#C4313B', 'var(--navy)'];
export function ConfettiBurst() {
  const reduce = useReducedMotion();
  const [parts] = useState(() => Array.from({ length: 16 }, (_, i) => ({
    id: i, color: BURST[i % 4], x: (Math.random() - 0.5) * 180, y: -(40 + Math.random() * 80), r: Math.random() * 180,
  })));
  if (reduce) return null;
  return (
    <div className="aim-burst" aria-hidden="true">
      {parts.map((p) => (
        <motion.i key={p.id} style={{ background: p.color, borderRadius: p.id % 3 === 0 ? '50%' : 2 }}
          initial={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }} animate={{ opacity: 0, x: p.x, y: p.y, rotate: p.r, scale: .4 }}
          transition={{ duration: .3, ease: 'easeOut' }}/>
      ))}
    </div>
  );
}

const orderSub = (o: any) => `Order #${o.order_id} · ${garmentLabel(o.garment_type) || 'Custom'} · ${o.quantity_ordered} pcs`;

// Direct-API accept/decline dialogs for screens that do not own the list state (the post-order reveal).
function DirectDecisionDialog({ action, order, recs, onClose, onDone }: any) {
  const submit = async (notes: string): Promise<DecideOutcome> => {
    try {
      const r = await sendDecision(order.order_id, action, notes);
      cacheClear('orders_list', 'customer_dashboard');
      return { ok: true, repeated: r.repeated, error: null };
    } catch (e) { return { ok: false, repeated: false, error: toAiError(e) }; }
  };
  return <DecisionDialog action={action} subtitle={orderSub(order)} names={(recs ?? []).map((r: any) => stripCodes(r.material_name ?? r.name))}
    onClose={onClose} submit={submit} onDone={() => onDone()}/>;
}
export const AcceptModal = (p: any) => <DirectDecisionDialog action="accept" {...p}/>;
export const RejectModal = (p: any) => <DirectDecisionDialog action="reject" {...p}/>;

// Lets the customer skip the AI and pick materials from the VFRB catalogue directly.
export function SelfPickModal({ order, onClose, onDone }: any) {
  const [catalog, setCatalog] = useState<CatalogMaterial[]>([]);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const sending = useRef(false);

  useEffect(() => {
    let live = true;
    fetchCatalog().then((m) => live && setCatalog(m)).catch((e: AiError) => live && setErr(e.message)).finally(() => live && setLoading(false));
    return () => { live = false; };
  }, []);

  const toggle = (id: number) => setPicked((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  const submit = async () => {
    if (sending.current) return;
    if (picked.size === 0) { setErr('Pick at least one material.'); return; }
    sending.current = true; setBusy(true); setErr('');
    try { await selectOwnMaterials(order.order_id, Array.from(picked), notes); cacheClear('orders_list', 'customer_dashboard'); onDone(); }
    catch (e) { setErr((e as AiError).message); }
    finally { sending.current = false; setBusy(false); }
  };

  const byCategory = catalog.reduce<Record<string, CatalogMaterial[]>>((acc, m) => { (acc[m.category] ??= []).push(m); return acc; }, {});

  return (
    <AimDialog title="Choose your own materials" icon="materials" width={520} onClose={onClose}
      sub={`${orderSub(order)}. Skip the AI and pick from the VFRB catalogue yourself.`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={submit} loading={busy} disabled={busy || loading}>{busy ? 'Sending…' : `Send selection (${picked.size})`}</Button>
      </>}>
      {loading ? <Skeleton variant="block" height={120} label="Loading the catalogue"/>
        : catalog.length === 0 && !err ? <p className="aimx-dlg-note">The catalogue has no materials to choose from right now.</p>
        : Object.entries(byCategory).map(([cat, mats]) => (
          <fieldset key={cat} className="aim-pick">
            <legend>{cat}</legend>
            {mats.map((m) => (
              <label key={m.id} className="aim-pick-row" data-on={picked.has(m.id) || undefined}>
                <input type="checkbox" checked={picked.has(m.id)} onChange={() => toggle(m.id)}/>
                <span>{stripCodes(m.name)}</span>
              </label>
            ))}
          </fieldset>
        ))}
      <Field as="textarea" label="Note for the VFRB team (optional)" rows={2} maxLength={1000} value={notes} onChange={(e: any) => setNotes(e.target.value)}
        placeholder="Anything the team should know about your selection" style={{ resize: 'vertical', minHeight: 72 }}/>
      {err && <AlertBanner tone="error" title="Check this" style={{ marginTop: 12 }}>{err}</AlertBanner>}
    </AimDialog>
  );
}

// Card for older call sites (order detail, post-order reveal) that still hold the raw API row.
export function RecCard({ rec }: any) { return <MaterialCard line={legacyToLine(rec)}/>; }

// Shown once above any list of cards.
export const AI_OPTIONAL_LINE = 'Suggested by AI. Optional.';
export const STANDARD_OPTIONAL_LINE = 'Standard VFRB materials. Optional.';

// ── Page ──────────────────────────────────────────────────────────────────────
export default function AIMaterials() {
  usePageTitle('AI Material Recommendation');
  const nav = useNavigate();

  const [orders, setOrders] = useState<any[]>([]);
  const [selId, setSelId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [ordersError, setOrdersError] = useState(false);
  const [dialog, setDialog] = useState<DecisionAction | 'pick' | null>(null);
  const [burst, setBurst] = useState(false);

  const ai = useAiMaterials(selId);
  const { snapshot, load, loadError, generating, deciding, notice, setNotice } = ai;
  const working = generating || deciding !== null;

  const loadOrders = useCallback(() => {
    setLoading(true); setOrdersError(false);
    fetchAllPages('/api/customer/orders')
      .then((all: any[]) => {
        const active = all.filter((o) => o.status !== 'cancelled');
        setOrders(active);
        setSelId((prev) => prev ?? active[0]?.order_id ?? null);
      })
      .catch(() => setOrdersError(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { loadOrders(); }, [loadOrders]);

  const order = orders.find((o) => o.order_id === selId) ?? null;
  const hasList = snapshot.lines.length > 0;
  const names = snapshot.lines.map((l) => stripCodes(l.name));

  const onDecisionDone = (repeated: boolean) => {
    const accepted = dialog === 'accept';
    setDialog(null);
    if (accepted && !repeated) { setBurst(true); setTimeout(() => setBurst(false), 1500); }
  };
  const onPicked = () => { setDialog(null); setNotice({ tone: 'success', text: 'Your own selection is recorded and VFRB staff have been told.' }); void ai.reload(); };

  return (
    <>
      {dialog && dialog !== 'pick' && order && (
        <DecisionDialog action={dialog} subtitle={orderSub(order)} names={names} onClose={() => setDialog(null)}
          submit={(notes) => ai.decide(dialog, notes)} onDone={onDecisionDone}/>
      )}
      {dialog === 'pick' && order && <SelfPickModal order={order} onClose={() => setDialog(null)} onDone={onPicked}/>}

      <div className="cx-page aim aimx">
        <PageHeader title="AI Material Recommendation" subtitle="Suggests the types of material your order needs, and tells you why. VFRB's team confirms the final materials."/>

        <aside className="aim-how">
          <span className="aim-how-ic" aria-hidden="true"><NavIcon name="ai" size={18} color="currentColor"/></span>
          <div>
            <h2>How it works</h2>
            <p>The AI reads your garment, colours and design details and picks materials from the VFRB catalogue. You read the reasons, then accept or decline.
              Staff review every list. Quantities and prices are set by VFRB, never by the AI.</p>
          </div>
        </aside>

        {loading ? (
          <Skeleton variant="block" height={44} label="Loading your orders"/>
        ) : ordersError ? (
          <ErrorState title="Couldn't load your orders" onRetry={loadOrders}/>
        ) : orders.length === 0 ? (
          <EmptyState title="No orders yet" action={<Button variant="primary" icon="designStudio" onClick={() => nav('/order/create')}>Start a new order</Button>}>
            Place an order first, then get material suggestions for it here.
          </EmptyState>
        ) : (
          <div className="aim-body">
            <div className="aim-pickrow">
              <div className="aim-sel">
                <Field as="select" id="aim-order" label="Order" value={selId ?? ''} disabled={working} onChange={(e: any) => setSelId(Number(e.target.value))}>
                  {orders.map((o) => <option key={o.order_id} value={o.order_id}>{orderSub(o)} ({statusLabel(o.status)})</option>)}
                </Field>
              </div>
              {order && <StatusPill status={order.status}/>}
            </div>

            <AnimatePresence>
              {notice && (
                <motion.div key={notice.text} className="aim-done" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: .2 }}>
                  {burst && <ConfettiBurst/>}
                  <AlertBanner tone={notice.tone} title={notice.tone === 'success' ? 'Recorded' : notice.tone === 'warning' ? 'Already answered' : notice.tone === 'info' ? 'Note' : 'That did not work'}
                    action={<button type="button" className="aimx-x" onClick={() => setNotice(null)} aria-label="Dismiss message"><NavIcon name="close" size={16} color="currentColor"/></button>}>
                    {notice.text}
                  </AlertBanner>
                </motion.div>
              )}
            </AnimatePresence>

            {load === 'loading' ? (
              <div className="aim-grid" aria-busy="true">{[1, 2, 3].map((i) => <Skeleton key={i} variant="block" height={220} label="Loading suggestions"/>)}</div>
            ) : load === 'error' ? (
              <ErrorState title="Couldn't load suggestions for this order" onRetry={() => void ai.reload()}>{loadError?.message}</ErrorState>
            ) : !hasList ? (
              <section className="aimx-empty">
                {generating ? (
                  <div className="aim-grid" aria-busy="true" role="status"><span className="sr-only">Reading your order</span>{[1, 2, 3].map((i) => <Skeleton key={i} variant="block" height={220} label="Reading your order"/>)}</div>
                ) : (
                  <EmptyState title="No suggestions yet" art={<NavIcon name="ai" size={32} color="currentColor"/>}>
                    Ask the AI to read this order and suggest materials from the VFRB catalogue. Each suggestion comes with its reason.
                  </EmptyState>
                )}
                <div className="aim-act">
                  <Button variant="primary" fullWidth icon="ai" onClick={() => void ai.generate()} loading={generating} disabled={working}>{generating ? 'Reading your order…' : 'Get AI material suggestions'}</Button>
                  <Button variant="ghost" onClick={() => setDialog('pick')} disabled={working || !order}>Or choose your own materials</Button>
                </div>
                <ReviewNotice/>
              </section>
            ) : (
              <div className="aimx-layout" aria-busy={generating || undefined}>
                <div className="aimx-main">
                  <SourceBanner source={snapshot.source} summary={snapshot.summary}/>
                  <h2 className="aimx-h">{snapshot.lines.length} suggested {snapshot.lines.length === 1 ? 'material' : 'materials'}</h2>
                  <div className="aim-grid aimx-grid">{snapshot.lines.map((l) => <MaterialCard key={l.key} line={l} garment={garmentLabel(order?.garment_type) || undefined}/>)}</div>
                </div>
                <div className="aimx-side">
                  <DecisionPanel decision={snapshot.decision} busy={deciding} regenerating={generating}
                    onAccept={() => setDialog('accept')} onReject={() => setDialog('reject')}
                    onRegenerate={() => void ai.generate()} onSelfPick={() => setDialog('pick')}/>
                  <ReviewNotice/>
                  <LimitationsPanel/>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
