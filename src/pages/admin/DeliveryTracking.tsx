import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import ListPager from '../../components/admin/ListPager';
import usePaged from '../../hooks/usePaged';
import axios from 'axios';
import { cacheGet, cacheSet } from '../../utils/cache';
import { NavIcon } from '../../components/ui';
import BottomSheet from '../../components/ui/BottomSheet';
import DeliveryReceipt from '../../components/admin/DeliveryReceipt';
import { PAYMENT_BANKS as BANKS, outstandingBalance, canRecordPayment, peso } from '../../utils/paymentBalance';
import { deliveryProgress, physicalTotal, freshDelivery } from '../../utils/deliveryQty';
import { intentKey, keepDeliveryKey, deliveryLanded, type KeyStore } from '../../utils/deliveryKey';
import { PageHeader, StatGrid, PillTabs, Panel, StatusPill, SearchBox, ErrorBlock, SkeletonRows, FilterSheet, FilterButton, useIsMobile, OrderLink } from '../../components/admin/AdminUI';

// Prepared once packing is done; staff move it to In transit, then Delivered. Full payment delivers an order already in transit.
// `tone` reuses an existing StatusPill colour.
const DEL_CFG = {
  ready:     { l:'Prepared',            c:'var(--warning)', tone:'preparing'  },
  in_transit:{ l:'In transit',          c:'var(--teal)',    tone:'in_transit' },
  partial:   { l:'Partially delivered', c:'var(--purple)',  tone:'in_transit' },
  delivered: { l:'Delivered',           c:'var(--success)', tone:'delivered'  },
  returned:  { l:'Returned',            c:'var(--danger)',  tone:'returned'   },
};
const autoStatus = (d) => (['delivered', 'returned'].includes(d.delivery_status) ? d.delivery_status : Number(d.delivered_qty) > 0 ? 'partial' : d.delivery_status === 'in_transit' ? 'in_transit' : 'ready');
const AutoPill = ({ d }: any) => { const k = autoStatus(d); return <StatusPill status={DEL_CFG[k].tone} label={k === 'partial' ? `${DEL_CFG[k].l} · ${d.delivered_qty}/${physicalTotal(d) || '—'}` : DEL_CFG[k].l} />; };


// Auto-created deliveries fall back to "Address pending"; the server refuses Delivered until a real address is on file.
const lacksAddress = (d) => d.delivery_method !== 'pickup' && (!d.delivery_address?.trim() || /^address pending$/i.test(d.delivery_address.trim()));

// The list row can be 60 s old (cached), so the form is built only from a fresh detail; on failure it shows an error and Retry, never the cached row.
export function MarkDeliveredModal({ delivery, onClose, onDone, isMobile }: any) {
  const [row, setRow] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let off = false;
    setRow(null); setFailed(false);
    axios.get(`/api/admin/delivery/${delivery.tracking_id}`)
      .then((r) => { if (!off) setRow(freshDelivery(delivery, r.data?.data ?? r.data)); })
      .catch(() => { if (!off) setFailed(true); });
    return () => { off = true; };
  }, [delivery.tracking_id, attempt]);
  if (!row) return (
    <BottomSheet title={`Order #${delivery.order_id} delivery`} onClose={onClose} isMobile={isMobile} maxWidth={480}>
      {failed
        ? <ErrorBlock msg="Could not load this delivery, so no quantities are shown." onRetry={() => setAttempt((n) => n + 1)} />
        : <SkeletonRows rows={3} h={44} />}
    </BottomSheet>
  );
  return <DeliveryForm delivery={row} onClose={onClose} onDone={onDone} isMobile={isMobile} />;
}

function DeliveryForm({ delivery, onClose, onDone, isMobile }: any) {
  const needsAddress = lacksAddress(delivery);
  // A delivery still being prepared can ship first; pickups go straight to Delivered.
  // A delivered order can only be returned; a returned one is checked and sent again.
  const isReturn = delivery.delivery_status === 'delivered';
  const canTransit = ['preparing', 'returned'].includes(delivery.delivery_status) && delivery.delivery_method !== 'pickup';
  const [step, setStep] = useState(isReturn ? 'returned' : canTransit ? 'in_transit' : 'delivered');
  const [courier, setCourier] = useState(delivery.courier_name ?? '');
  const [trackingNo, setTrackingNo] = useState(delivery.tracking_number ?? '');
  const [address, setAddress] = useState(needsAddress ? (delivery.customer_address ?? '') : '');
  const [notes, setNotes] = useState('');
  const [busy,  setBusy]  = useState(false);
  const [err,   setErr]   = useState('');
  const [warn,  setWarn]  = useState('');
  const [marked, setMarked] = useState(false);
  // Packed pieces not yet delivered; the server caps delivered_qty at this too.
  const [ready, setReady] = useState(null);
  const [qty,   setQty]   = useState('');
  const loadReady = useCallback((off: () => boolean = () => false) => axios.get(`/api/admin/orders/${delivery.order_id}/production-summary`)
    .then((r) => { if (off()) return; const n = Number(r.data?.ready_for_delivery) || 0; setReady(n); setQty(String(n)); })
    .catch(() => { if (!off()) setReady(false); }), [delivery.order_id]);
  useEffect(() => { let off = false; loadReady(() => off); return () => { off = true; }; }, [loadReady]);
  const qtyNum = Number(qty);
  const qtyBad = ready !== false && (!Number.isInteger(qtyNum) || qtyNum < 1 || (ready != null && qtyNum > ready));
  const prog = deliveryProgress(delivery, qtyNum);
  const { total: ordered, already, isPartial } = prog;
  const keyStore = useRef<KeyStore>(null);
  const inFlight = useRef(false);
  const landed = useRef<any>(null);
  const done = () => onDone(landed.current);

  const [recordPayment, setRecordPayment] = useState(true);
  const [bank,          setBank]          = useState('');
  const [orNumber,      setOrNumber]      = useState('');
  const [receiptOk,     setReceiptOk]     = useState(false);
  // The amount is never typed: it is the server's exact outstanding balance.
  const [orderInfo, setOrderInfo] = useState<any>(null);
  const [balErr, setBalErr] = useState(false);
  useEffect(() => {
    let off = false;
    axios.get(`/api/admin/orders/${delivery.order_id}`)
      .then((r) => { if (!off) setOrderInfo(r.data?.order ?? r.data); })
      .catch(() => { if (!off) setBalErr(true); });
    return () => { off = true; };
  }, [delivery.order_id]);
  const bal = outstandingBalance(orderInfo);
  // The server accepts the full balance once the order is for_delivery or completed, even after a partial delivery.
  const payNow = step === 'delivered' && recordPayment && bal.state === 'due';
  const payReady = canRecordPayment(bal, bank, receiptOk);

  // The same request body keeps one idempotency key, so a retry can never record a delivery twice.
  const send = (path: string, body: object) => {
    const { store, key } = intentKey(keyStore.current, body);
    keyStore.current = store;
    return axios.patch(path, { ...body, idempotency_key: key });
  };
  // After an uncertain failure, ask the server what it holds before anyone presses retry.
  const reconcile = async () => {
    try {
      const r = await axios.get(`/api/admin/delivery/${delivery.tracking_id}`);
      const fresh = r.data?.data ?? r.data;
      if (!deliveryLanded(step, delivery, qtyNum, fresh)) return false;
      landed.current = fresh;
      return true;
    } catch { return false; }
  };
  // A partial reply carries the running total; a closing reply omits it, so the detail is fetched again.
  const rememberReply = async (res: any) => {
    const d = res?.data;
    if (d && d.delivered_qty != null) { landed.current = { tracking_id: delivery.tracking_id, delivered_qty: d.delivered_qty, delivery_status: d.delivery_status, packed_total: d.packed_total }; return; }
    try { const r = await axios.get(`/api/admin/delivery/${delivery.tracking_id}`); landed.current = r.data?.data ?? r.data; } catch { landed.current = null; }
  };
  // Returns true when the delivery step is done (including "the server already had it").
  const settle = async (e: any, fallback: string) => {
    if (keepDeliveryKey(e)) {
      if (await reconcile()) { keyStore.current = null; return true; }
      setErr(`${e.response?.data?.message ?? fallback} It may have been saved. Press the button again: the same request is sent and it cannot be recorded twice.`);
    } else {
      keyStore.current = null;
      setErr(e.response?.data?.message ?? fallback);
      if (e.response?.status === 422) await loadReady();
    }
    return false;
  };

  const run = async () => {
    setBusy(true); setErr(''); setWarn('');
    const base = `/api/admin/delivery/${delivery.tracking_id}`;
    if (step === 'returned' || step === 'in_transit') {
      const body = step === 'returned'
        ? { delivery_status: 'returned', notes: notes.trim() }
        : { delivery_status: 'in_transit', courier_name: courier.trim() || null, tracking_number: trackingNo.trim() || null, notes: notes || null, ...(needsAddress ? { delivery_address: address.trim() } : {}) };
      try { const res = await send(`${base}/status`, body); keyStore.current = null; await rememberReply(res); done(); return; }
      catch (e) {
        if (await settle(e, step === 'returned' ? 'Failed to record the return.' : 'Failed to mark in transit.')) { done(); return; }
        setBusy(false); return;
      }
    }
    if (payNow && !payReady) { setErr('Choose BDO or Metrobank and confirm the bank receipt, or switch off "Record the payment now" to record it later.'); setBusy(false); return; }
    try {
      const res = await send(`${base}/delivered`, { notes, ...(ready !== false && qty ? { delivered_qty: qtyNum } : {}), ...(needsAddress ? { delivery_address: address.trim() } : {}) });
      keyStore.current = null;
      await rememberReply(res);
    } catch (e) {
      if (!(await settle(e, 'Failed to mark delivered.'))) { setBusy(false); return; }
    }
    if (payNow) {
      try {
        await axios.post('/api/admin/transactions', { order_id: delivery.order_id, amount_paid: bal.balance, payment_method: 'bank_transfer', bank, payment_terms: 'full_payment', reference_no: orNumber || null, notes: notes || null });
      } catch (e) {
        // The delivery is already marked: never offer to submit it twice, only to close.
        setMarked(true);
        setWarn(`${e.response?.data?.errors?.amount_paid?.[0] ?? e.response?.data?.message ?? 'Payment could not be recorded.'} The payment was not recorded. The delivery is already saved, so record the payment from Sales & Pay.`);
        setBusy(false);
        return;
      }
    }
    done();
  };
  const submit = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try { await run(); } finally { inFlight.current = false; }
  };

  return (
    <BottomSheet title={isReturn ? `Record a return · order #${delivery.order_id}` : canTransit ? `Update delivery · order #${delivery.order_id}` : `Mark order #${delivery.order_id} delivered`} onClose={marked ? done : onClose} isMobile={isMobile} maxWidth={480}>
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        {canTransit && (
          <div className="adm-chip-row" role="radiogroup" aria-label="New delivery status">
            {[['in_transit', 'In transit'], ['delivered', 'Delivered']].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={step === k} className={`adm-fchip${step === k ? ' on' : ''}`} onClick={() => setStep(k)} disabled={marked}>{l}</button>
            ))}
          </div>
        )}
        {step === 'in_transit' && (
          <div className="adm-form-grid">
            <label><span className="adm-field">Courier / driver</span>
              <input className="adm-input" maxLength={100} value={courier} onChange={e=>setCourier(e.target.value)} placeholder="Optional" />
            </label>
            <label><span className="adm-field">Tracking number</span>
              <input className="adm-input" maxLength={100} value={trackingNo} onChange={e=>setTrackingNo(e.target.value)} placeholder="Optional" />
            </label>
          </div>
        )}
        {step === 'delivered' && <label><span className="adm-field">Pieces delivered now</span>
          <input className="adm-input" type="number" inputMode="numeric" min={1} max={ready || undefined} value={qty} onChange={e=>setQty(e.target.value)} disabled={marked || ready === null || ready === false} aria-describedby="dlv-qty-hint" />
          <span id="dlv-qty-hint" style={{ display:'block', fontSize:12, marginTop:4, color: qtyBad ? 'var(--danger-text)' : 'var(--text-subtle)' }}>
            {ready === null ? 'Checking packed pieces…' : ready === false ? 'Packed count unavailable — the full remaining quantity will be delivered.'
              : `${ready} packed and ready · ${already}${ordered > 0 ? ` of ${ordered}` : ''} pieces delivered so far${prog.setsDiffer ? ` (${prog.sets} sets)` : ''}${!qtyBad && isPartial ? ' · this is a partial delivery' : ''}`}
          </span>
        </label>}
        {needsAddress && !isReturn && (
          <label><span className="adm-field">Delivery address (required)</span>
            <textarea className="adm-input" rows={2} value={address} onChange={e=>setAddress(e.target.value)} disabled={marked} required
              placeholder="Street, barangay, city" />
          </label>
        )}
        <label><span className="adm-field">{isReturn ? 'Reason for the return (required)' : 'Delivery notes'}</span>
          <textarea className="adm-input" rows={3} value={notes} onChange={e=>setNotes(e.target.value)} disabled={marked} required={isReturn}
            placeholder={isReturn ? 'e.g. Wrong collar colour on 20 pieces' : 'e.g. Received by the principal, complete, no damage…'} />
        </label>

        {step === 'delivered' && <label className="adm-mrow" style={{ cursor:'pointer', fontSize:13, fontWeight:700, minHeight:44 }}>
          <span style={{ display:'inline-flex', alignItems:'center', gap:6 }}><NavIcon name="salesPay" size={14} color="currentColor" /> Record the payment now</span>
          <input type="checkbox" checked={recordPayment} onChange={e=>setRecordPayment(e.target.checked)} disabled={marked} style={{ width:20, height:20 }} />
        </label>}

        {step === 'delivered' && recordPayment && !marked && (
          <div style={{ display:'flex', flexDirection:'column', gap:12, padding:14, borderRadius:12, background:'var(--bg)', border:'1px solid var(--border)' }}>
            <div role="status" aria-live="polite">
              <span className="adm-field">Full balance to record</span>
              {bal.state === 'loading' && <div style={{ fontSize:13, color:'var(--text-subtle)' }}>{balErr ? 'The balance could not be loaded. Switch off "Record the payment now" and record it from Sales & Pay.' : 'Loading the balance…'}</div>}
              {bal.state === 'no_total' && <div className="adm-callout warn" style={{ marginBottom:0 }}><NavIcon name="warning" size={16} color="currentColor" /><div>This order has no agreed total yet. The total comes from the accepted proposal, so no payment can be recorded.</div></div>}
              {bal.state === 'settled' && <div className="adm-callout ok" style={{ marginBottom:0 }}><NavIcon name="success" size={16} color="currentColor" /><div>Balance is {peso(0)}. This order is fully paid.</div></div>}
              {bal.state === 'due' && <>
                <div style={{ fontSize:22, fontWeight:800, fontVariantNumeric:'tabular-nums' }} aria-label={`Exact balance ${peso(bal.balance)}`}>{peso(bal.balance)}</div>
                <span style={{ fontSize:11, color:'var(--text-subtle)' }}>Agreed total {peso(bal.total)}{bal.paid > 0 ? ` · already recorded ${peso(bal.paid)}` : ''}. One full bank transfer; the amount cannot be changed.</span>
              </>}
            </div>
            {bal.state === 'due' && <>
            <div>
              <span className="adm-field">Bank</span>
              <div className="adm-chip-row" role="radiogroup" aria-label="Bank">
                {BANKS.map(b => (
                  <button key={b} type="button" role="radio" aria-checked={bank === b} className={`adm-fchip${bank === b ? ' on' : ''}`} onClick={()=>setBank(b)}>{b}</button>
                ))}
              </div>
            </div>
            <label><span className="adm-field">Bank reference number</span>
              <input className="adm-input" maxLength={50} value={orNumber} onChange={e=>setOrNumber(e.target.value)} placeholder="Optional" />
            </label>
            <label style={{ display:'flex', gap:10, alignItems:'flex-start', fontSize:13, minHeight:44 }}>
              <input type="checkbox" checked={receiptOk} onChange={e=>setReceiptOk(e.target.checked)} style={{ width:20, height:20, marginTop:1, flexShrink:0 }} />
              <span>I checked the bank receipt. The full {bal.state === 'due' ? peso(bal.balance) : 'balance'} arrived in {bank || 'the chosen bank'}.</span>
            </label>
            </>}
          </div>
        )}

        {payNow && !payReady && !marked && <div style={{ fontSize:12, color:'var(--text-subtle)' }} role="status">To record the payment, choose a bank and confirm the bank receipt. Or switch off "Record the payment now" to record it later.</div>}
        {err && <ErrorBlock msg={err} />}
        {warn && <div className="adm-callout warn" role="alert" style={{ marginBottom:0 }}><NavIcon name="warning" size={16} color="currentColor" /><div>{warn}</div></div>}
        <div className="adm-sheet-foot">
          {marked ? <button className="adm-btn primary" onClick={done}>Close</button> : (
            <>
              <button className="adm-btn" onClick={onClose}>Cancel</button>
              <button className="adm-btn success" onClick={submit} disabled={busy || (isReturn && !notes.trim()) || (step === 'delivered' && (ready === null || qtyBad)) || (needsAddress && !address.trim()) || (payNow && !payReady)}><NavIcon name="success" size={14} color="currentColor" /> {busy ? 'Saving…' : isReturn ? 'Record return' : step === 'in_transit' ? 'Mark in transit' : isPartial && ready !== false ? `Deliver ${qtyNum} piece${qtyNum === 1 ? '' : 's'}` : 'Confirm delivery'}</button>
            </>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

const fmtDate = (d, y = true) => (d ? new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) }) : '—');
const schedOf = (d) => d.estimated_delivery_date ?? d.expected_delivery_date;

function DeliveryActions({ d, onModal, stop }: any) {
  const click = (fn) => (e) => { if (stop) e.stopPropagation(); fn(); };
  const open = click(() => onModal({ type: 'delivered', delivery: d }));
  const receipt = <button className="adm-btn" onClick={click(() => onModal({ type: 'receipt', delivery: d }))}><NavIcon name="print" size={13} color="currentColor" /> Receipt</button>;
  if (d.delivery_status === 'delivered') return <>{receipt}<button className="adm-btn" onClick={open}><NavIcon name="warning" size={13} color="currentColor" /> Record return</button></>;
  const update = ['preparing', 'returned'].includes(d.delivery_status);
  return <>{receipt}<button className="adm-btn success" onClick={open}><NavIcon name={update ? 'delivery' : 'success'} size={13} color="currentColor" /> {update ? 'Update delivery' : 'Mark delivered'}</button></>;
}

export default function AdminDeliveryTracking() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(false);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sheet, setSheet] = useState(false);
  const [modal, setModal] = useState(null);
  const isMobile = useIsMobile();

  const load = useCallback((force = false) => {
    if (!force) {
      const cached = cacheGet('delivery_list');
      if (cached) { setDeliveries(cached); setLoading(false); return; }
    }
    setLoading(true); setLoadErr(false);
    axios.get('/api/admin/delivery').then((r) => {
      const list = r.data?.data?.data ?? r.data?.data ?? r.data ?? [];
      setDeliveries(list);
      cacheSet('delivery_list', list, 60_000);
    }).catch(() => setLoadErr(true)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const counts = useMemo(() => deliveries.reduce((a, d) => { const s = autoStatus(d); a[s] = (a[s] ?? 0) + 1; return a; }, {}), [deliveries]);
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return deliveries.filter((d) => (filter === 'all' || autoStatus(d) === filter)
      && (!q || String(d.order_id).includes(q) || String(d.tracking_id).includes(q)
        || d.customer_name?.toLowerCase().includes(q) || d.po_reference?.toLowerCase().includes(q) || (d.delivery_address ?? d.customer_address ?? '').toLowerCase().includes(q)));
  }, [deliveries, filter, search]);
  const paged = usePaged(filtered, `${filter}|${search}`);
  const hasAddr = deliveries.some((d) => (d.delivery_address ?? d.customer_address ?? '').trim());

  const tabs = [{ key: 'all', label: 'All', count: deliveries.length }, ...Object.entries(DEL_CFG).map(([k, c]) => ({ key: k, label: c.l, count: counts[k] ?? 0 }))];
  const active = (counts.ready ?? 0) + (counts.in_transit ?? 0) + (counts.partial ?? 0);
  const clearFilters = () => { setSearch(''); setFilter('all'); };

  return (
    <>
      {modal?.type === 'receipt' && <DeliveryReceipt delivery={modal.delivery} onClose={() => setModal(null)} />}
      {modal?.type === 'delivered' && <MarkDeliveredModal isMobile={isMobile} delivery={modal.delivery} onClose={() => setModal(null)} onDone={(u) => { setModal(null); if (u) setDeliveries((p) => p.map((x) => (x.tracking_id === (u.tracking_id ?? modal.delivery.tracking_id) ? { ...x, ...u } : x))); load(true); }} />}
      {sheet && <FilterSheet title="Filter by status" options={tabs} value={filter} onChange={setFilter} onClose={() => setSheet(false)} isMobile={isMobile} />}

      <PageHeader title="Delivery Tracking" sub={`${deliveries.length} deliveries · ${active} active`}>
        <button className="adm-btn" onClick={() => load(true)}><NavIcon name="refresh" size={14} color="currentColor" /> Refresh</button>
      </PageHeader>
      {loadErr && <div style={{ marginBottom: 14 }}><ErrorBlock msg="Could not load deliveries." onRetry={() => load(true)} /></div>}

      <StatGrid loading={loading} items={Object.entries(DEL_CFG).map(([k, c]) => ({
        label: c.l, value: counts[k] ?? 0, color: filter === k ? c.c : undefined, onClick: () => setFilter(k === filter ? 'all' : k),
      }))} />

      <div className="adm-toolbar">
        <SearchBox value={search} onChange={setSearch} placeholder="Search order, PO, tracking #, customer, address…" label="Search deliveries" />
        <FilterButton label={`Status: ${tabs.find((t) => t.key === filter)?.label}`} onClick={() => setSheet(true)} />
      </div>
      <div className="adm-only-d"><PillTabs value={filter} onChange={setFilter} tabs={tabs} /></div>

      <div className="adm-only-d adm-d-lg adm-tabpanel" key={filter}>
        <Panel flush>
          <div className="adm-tbl-scroll">
            <table className="adm-table">
              <thead><tr><th>Order</th><th>Customer</th><th>Scheduled</th>{hasAddr && <th className="adm-hide-t">Address</th>}<th>Status</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
              <tbody>
                {!loading && paged.rows.map((d, i) => {
                  const ds = autoStatus(d);
                  return (
                    <tr key={d.tracking_id ?? i}>
                      <td style={{ fontWeight: 600 }}><OrderLink id={d.order_id}/><div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-subtle)', whiteSpace: 'nowrap' }}>Tracking #{d.tracking_id}</div></td>
                      <td><div style={{ maxWidth: '18ch', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={d.customer_name ?? ''}>{d.customer_name ?? '—'}</div></td>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-subtle)' }}>{fmtDate(schedOf(d))}</td>
                      {hasAddr && <td className="adm-hide-t" style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--text-subtle)' }} title={d.delivery_address ?? d.customer_address ?? ''}>{d.delivery_address ?? d.customer_address ?? '—'}</td>}
                      <td>
                        <AutoPill d={d} />
                        {d.actual_delivery_date && <div style={{ fontSize: 10, color: 'var(--text-faint)', marginTop: 4 }}>on {fmtDate(d.actual_delivery_date, false)}</div>}
                      </td>
                      <td><div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}><DeliveryActions d={d} onModal={setModal} /></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {loading && <SkeletonRows rows={5} h={48} />}
          {!loading && !loadErr && filtered.length === 0 && (
            <div className="adm-empty"><NavIcon name="delivery" size={30} color="currentColor" />
              <div style={{ marginTop: 8, fontWeight: 700 }}>{search || filter !== 'all' ? 'No deliveries match' : 'No deliveries yet'}</div>
              <div style={{ fontSize: 12, marginTop: 4 }}>Deliveries are auto-created when orders complete Packing.</div>
              {(search || filter !== 'all') && <button className="adm-link-btn" onClick={clearFilters}>Clear filters</button>}
            </div>
          )}
        </Panel>
      </div>

      <div className="adm-only-m adm-m-lg adm-cards-t adm-stagger" key={`${filter}-${search}`}>
        {loading ? <SkeletonRows rows={3} h={140} /> : loadErr ? null : filtered.length === 0 ? (
          <div className="adm-empty"><NavIcon name="delivery" size={30} color="currentColor" /><div style={{ marginTop: 8, fontWeight: 700 }}>No deliveries found</div></div>
        ) : paged.rows.map((d, i) => {
          const ds = autoStatus(d);
          return (
            <div key={d.tracking_id ?? i} className="adm-mcard accent" style={{ '--i': Math.min(i, 8), '--acc': DEL_CFG[ds]?.c ?? 'var(--teal)' }}>
              <div className="adm-mrow"><b style={{ color: 'var(--teal)' }}><OrderLink id={d.order_id} prefix="Order #"/></b><AutoPill d={d} /></div>
              <div style={{ marginTop: 6, fontWeight: 700 }}>{d.customer_name ?? '—'}</div>
              <div style={{ fontSize: 12, color: 'var(--text-subtle)' }}>Tracking #{d.tracking_id} · scheduled {fmtDate(schedOf(d))}</div>
              {(d.delivery_address ?? d.customer_address) && <div style={{ fontSize: 12, color: 'var(--text-subtle)', marginTop: 4, display: 'flex', gap: 5 }}><NavIcon name="location" size={13} color="currentColor" style={{ flexShrink: 0, marginTop: 2 }} />{d.delivery_address ?? d.customer_address}</div>}
              {d.actual_delivery_date && <div style={{ fontSize: 11, color: 'var(--text-faint)', marginTop: 4 }}>Delivered {fmtDate(d.actual_delivery_date)}</div>}
              <div className="adm-mfoot"><DeliveryActions d={d} onModal={setModal} /></div>
            </div>
          );
        })}
      </div>
      {!loading && !loadErr && filtered.length > 0 && <ListPager paged={paged} label="Delivery pages" noun="deliveries" />}
    </>
  );
}
