import { useState, useEffect, useCallback, useMemo } from 'react';
import ListPager from '../../components/admin/ListPager';
import usePaged from '../../hooks/usePaged';
import axios from 'axios';
import { cacheGet, cacheSet, cacheClear } from '../../utils/cache';
import { NavIcon } from '../../components/ui';
import { isAdmin } from '../../utils/jobAccess';
import BottomSheet from '../../components/ui/BottomSheet';
import { PageHeader, StatGrid, Panel, SearchBox, Banner, ErrorBlock, SkeletonRows, OrderLink, useIsMobile, RecordedBy } from '../../components/admin/AdminUI';

const fmt = (v) => `₱${Number(v || 0).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`;
const BANKS = ['BDO', 'Metrobank'];
// Full payment on delivery: orders that can take a payment.
const PAYABLE = ['for_delivery', 'completed'];
const METHOD_CFG = {
  // Old records can still carry these; new payments are bank transfer only.
  cash:          { label: 'Cash (old)',    icon: 'salesPay', bg: 'var(--success-bg)', fg: 'var(--success-text)' },
  gcash:         { label: 'GCash (old)',   icon: 'phone',    bg: 'var(--purple-50)',  fg: 'var(--purple)' },
  ewallet:       { label: 'E-wallet (old)', icon: 'ewallet', bg: 'var(--info-bg)',    fg: 'var(--info-text)' },
  bank_transfer: { label: 'Bank Transfer', icon: 'bank',     bg: 'var(--warning-bg)', fg: 'var(--warning-text)' },
  not_yet_paid:  { label: 'Not yet paid',  icon: 'pending',  bg: 'var(--danger-bg)',  fg: 'var(--danger-text)' },
};
// Admin list endpoints return the client as customer_name (a join), not a nested user.
// When the payment was recorded (the server's processed_at), with older fallbacks.
const recordedAt = (t) => t.processed_at ?? t.date_processed ?? t.created_at ?? t.payment_date;
const clientOf = (x) => x?.customer_name ?? x?.user?.name ?? x?.order?.user?.name ?? '—';
const Method = ({ m }: any) => {
  const c = METHOD_CFG[m] ?? { label: m ?? '—', icon: 'ewallet', bg: 'var(--bg-surface)', fg: 'var(--text-subtle)' };
  return <span className="adm-pill" style={{ background: c.bg, color: c.fg, display: 'inline-flex', alignItems: 'center', gap: 4 }}><NavIcon name={c.icon} size={12} color="currentColor" />{c.label}</span>;
};
// The order total is a manager decision (the API rejects amount_total from staff), so only managers see or set it.
function getIsManager() {
  return isAdmin();
}
const Balance = ({ t }: any) => (Number(t.balance_due) > 0
  ? <span style={{ fontWeight: 700, color: 'var(--warning-text)' }}>{fmt(t.balance_due)}</span>
  : <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700, color: 'var(--success-text)' }}><NavIcon name="success" size={12} color="currentColor" />Paid</span>);

function RecordModal({ onClose, onDone, isMobile }: any) {
  const [orders,    setOrders]    = useState(null);
  const [orderInfo, setOrderInfo] = useState(null);
  const [form, setForm] = useState({ order_id: '', amount_paid: '', bank: '', reference_no: '', or_number: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [receiptOk, setReceiptOk] = useState(false);
  const [err,  setErr]  = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    axios.get('/api/admin/orders', { params: { per_page: 100 } })
      .then((r) => setOrders((r.data?.data ?? r.data ?? []).filter((o) => PAYABLE.includes(o.status))))
      .catch(() => { setOrders([]); setErr('Orders could not be loaded. Close and try again.'); });
  }, []);
  useEffect(() => {
    setOrderInfo(null); setReceiptOk(false); setForm((f) => ({ ...f, amount_paid: '' }));
    if (!form.order_id) return;
    axios.get(`/api/admin/orders/${form.order_id}`).then((r) => setOrderInfo(r.data?.order ?? r.data)).catch(() => setErr('That order could not be loaded.'));
  }, [form.order_id]);

  const existingTxn = orderInfo?.transactions?.[0] ?? null;
  const alreadyPaid = existingTxn ? Number(existingTxn.amount_paid ?? 0) : 0;
  const agreedTotal = Number(existingTxn?.amount_total ?? orderInfo?.agreed_total ?? 0);
  const noTotal = !!orderInfo && orderInfo.agreed_total == null && !existingTxn;
  const balance = Math.max(0, agreedTotal - alreadyPaid);
  const settled = !!orderInfo && !noTotal && balance <= 0;
  const paid = Number(form.amount_paid || 0);

  // The server accepts only the exact remaining balance, so fill it in once the order is known.
  useEffect(() => {
    if (orderInfo && !noTotal && balance > 0) setForm((f) => ({ ...f, amount_paid: balance.toFixed(2) }));
  }, [orderInfo]); // eslint-disable-line react-hooks/exhaustive-deps

  const canSubmit = !!form.order_id && !noTotal && !settled && !!form.bank && balance > 0 && receiptOk;

  const submit = async () => {
    if (!form.order_id) { setErr('Select an order.'); return; }
    if (noTotal) { setErr('The total is set by the proposal. Send the proposal first.'); return; }
    if (!form.bank) { setErr('Choose BDO or Metrobank.'); return; }
    if (!(balance > 0)) { setErr('There is no balance to record for this order.'); return; }
    if (!receiptOk) { setErr('Confirm that you checked the bank receipt.'); return; }
    setBusy(true); setErr('');
    try {
      await axios.post('/api/admin/transactions', {
        order_id: Number(form.order_id), amount_paid: balance, payment_method: 'bank_transfer', bank: form.bank,
        payment_terms: 'full_payment', reference_no: form.reference_no || null, or_number: form.or_number || null, notes: form.notes || null,
      });
      onDone();
    } catch (e) { setErr(e.response?.data?.errors?.amount_paid?.[0] ?? e.response?.data?.message ?? 'Failed to record payment.'); }
    finally { setBusy(false); }
  };

  return (
    <BottomSheet title="Record payment" onClose={onClose} isMobile={isMobile} maxWidth={520}>
      <p style={{ fontSize: 12, color: 'var(--text-subtle)', margin: '-8px 0 14px' }}>One full bank transfer per order, recorded after you confirm it arrived. Only packed or delivered orders are listed.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <label><span className="adm-field">Order *</span>
          <select className="adm-input" value={form.order_id} onChange={(e) => set('order_id', e.target.value)} disabled={!orders}>
            <option value="">{orders ? (orders.length ? 'Select order…' : 'No orders are ready for payment') : 'Loading orders…'}</option>
            {(orders ?? []).map((o) => <option key={o.order_id} value={o.order_id}>#{o.order_id} — {clientOf(o)} ({o.status.replace('_', ' ')}) · {o.garment_type ?? ''}</option>)}
          </select>
        </label>

        {orderInfo && !noTotal && (
          <div className={`adm-callout ${settled ? 'ok' : 'info'}`} style={{ marginBottom: 0 }}>
            <NavIcon name={settled ? 'success' : 'orders'} size={16} color="currentColor" />
            <div>
              <b>{orderInfo.garment_type ?? 'Order'} · {orderInfo.quantity_ordered ?? '—'} pcs</b>
              {settled ? 'Already paid in full.' : <>Total {fmt(agreedTotal)} · paid {fmt(alreadyPaid)} · balance to record {fmt(balance)}</>}
            </div>
          </div>
        )}

        {noTotal && (
          <div className="adm-callout warn" style={{ marginBottom: 0 }} role="alert">
            <NavIcon name="warning" size={16} color="currentColor" />
            <div><b>No agreed total on this order</b>The total comes from the VFRB proposal. A manager sends it from the order page.</div>
          </div>
        )}

        <div>
          <span className="adm-field">Bank *</span>
          <div className="adm-chip-row" role="radiogroup" aria-label="Bank">
            {BANKS.map((b) => (
              <button key={b} type="button" role="radio" aria-checked={form.bank === b} className={`adm-fchip${form.bank === b ? ' on' : ''}`} onClick={() => set('bank', b)}>{b}</button>
            ))}
          </div>
        </div>

        <div className="adm-form-grid">
          <label><span className="adm-field">Amount received (₱) *</span>
            <input className="adm-input" readOnly aria-readonly="true" value={balance > 0 ? balance.toFixed(2) : ''} placeholder={orderInfo ? '—' : 'Select an order'} style={{ background: 'var(--bg)', fontVariantNumeric: 'tabular-nums' }} />
            <span style={{ fontSize: 11, color: 'var(--text-subtle)' }}>Fixed at the full balance. It cannot be changed.</span>
          </label>
          <label><span className="adm-field">Bank reference #</span>
            <input className="adm-input" maxLength={50} value={form.reference_no} onChange={(e) => set('reference_no', e.target.value)} placeholder="Optional" />
          </label>
        </div>

        <div className="adm-form-grid">
          <label><span className="adm-field">OR number</span>
            <input className="adm-input" value={form.or_number} onChange={(e) => set('or_number', e.target.value)} placeholder="Optional" />
          </label>
          <label><span className="adm-field">Notes</span>
            <input className="adm-input" value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Optional" />
          </label>
        </div>

        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, minHeight: 44 }}>
          <input type="checkbox" checked={receiptOk} onChange={(e) => setReceiptOk(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
          <span>I checked the bank receipt. The full balance arrived in {form.bank || 'the chosen bank'}.</span>
        </label>

        {err && <ErrorBlock msg={err} />}
        <div className="adm-sheet-foot">
          <button className="adm-btn" onClick={onClose}>Cancel</button>
          <button className="adm-btn primary" onClick={submit} disabled={busy || !canSubmit}>{busy ? 'Recording…' : 'Record payment'}</button>
        </div>
      </div>
    </BottomSheet>
  );
}

export default function AdminSalesTransactions() {
  const [txns,    setTxns]    = useState([]);
  const [total,   setTotal]   = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState(false);
  const [search,  setSearch]  = useState('');
  const [modal,   setModal]   = useState(false);
  const isMobile = useIsMobile();
  const isManager = getIsManager();

  const load = useCallback((force = false) => {
    if (!force) {
      const cached = cacheGet('sales_transactions_v2');
      if (cached) { setTxns(cached.txns); setTotal(cached.total); setLoading(false); return; }
    }
    setLoading(true); setLoadErr(false);
    // Paginated (default 20): ask for the most recent 100 so the totals cover more than one page.
    axios.get('/api/admin/transactions', { params: { per_page: 100 } })
      .then((r) => {
        const list = r.data?.data ?? r.data ?? [];
        const t = r.data?.total ?? list.length;
        setTxns(list); setTotal(t);
        cacheSet('sales_transactions_v2', { txns: list, total: t }, 120_000);
      })
      .catch(() => setLoadErr(true))
      .finally(() => setLoading(false));
  }, []);
  useEffect(() => { load(); }, [load]);

  const sum = (k) => txns.reduce((a, t) => a + Number(t[k] ?? 0), 0);
  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return txns.filter((t) => !q || String(t.order_id).includes(q) || clientOf(t).toLowerCase().includes(q) || (t.or_number ?? '').toLowerCase().includes(q));
  }, [txns, search]);
  const paged = usePaged(filtered, search);

  const empty = (
    <div className="adm-empty"><NavIcon name="salesPay" size={30} color="currentColor" />
      <div style={{ marginTop: 8, fontWeight: 700 }}>{search ? `No payments match “${search}”` : 'No payments recorded yet'}</div>
      {search ? <button className="adm-link-btn" onClick={() => setSearch('')}>Clear search</button>
        : isManager && <button className="adm-link-btn" onClick={() => setModal(true)}>Record the first payment</button>}
    </div>
  );

  return (
    <>
      {modal && <RecordModal isMobile={isMobile} isManager={isManager} onClose={() => setModal(false)} onDone={() => { setModal(false); cacheClear('sales_transactions_v2'); load(true); }} />}

      <PageHeader title="Sales & Payments" sub="Full payment on delivery · bank transfer (BDO or Metrobank) · recorded by staff">
        <button className="adm-btn" onClick={() => load(true)}><NavIcon name="refresh" size={14} color="currentColor" /> Refresh</button>
        {isManager && <button className="adm-btn primary" onClick={() => setModal(true)}><NavIcon name="add" size={14} color="currentColor" /> Record payment</button>}
      </PageHeader>
      {loadErr && <div style={{ marginBottom: 14 }}><ErrorBlock msg="Could not load payments." onRetry={() => load(true)} /></div>}
      {!loading && total > txns.length && <Banner tone="warn" icon="warning">Showing the latest {txns.length} of {total} payments — the totals below cover only these.</Banner>}

      <StatGrid loading={loading} items={[
        { label: 'Total collected', value: fmt(sum('amount_paid')), color: 'var(--success-text)' },
        { label: 'Balance due', value: fmt(sum('balance_due')), color: sum('balance_due') > 0 ? 'var(--warning-text)' : undefined },
        { label: 'Payments', value: txns.length },
      ]} />

      <div className="adm-toolbar"><SearchBox value={search} onChange={setSearch} placeholder="Search order #, customer or OR / ref number…" label="Search payments" /></div>

      <div className="adm-only-d">
        <Panel flush>
          {loading ? <SkeletonRows rows={5} h={44} /> : loadErr ? null : filtered.length === 0 ? empty : (
            <div className="adm-tbl-scroll">
              <table className="adm-table">
                <thead><tr><th>Txn</th><th>Order</th><th>Customer</th><th>Paid</th><th>Balance</th><th>Method</th><th className="adm-hide-t">OR / ref</th><th>Recorded</th></tr></thead>
                <tbody>
                  {paged.rows.map((t, i) => (
                    <tr key={t.transaction_id ?? i}>
                      <td style={{ color: 'var(--text-subtle)' }}>#{t.transaction_id}</td>
                      <td><OrderLink id={t.order_id} /></td>
                      <td style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{clientOf(t)}</td>
                      <td style={{ fontWeight: 800, color: 'var(--success-text)' }}>{fmt(t.amount_paid)}</td>
                      <td><Balance t={t} /></td>
                      <td><Method m={t.payment_method} /></td>
                      <td className="adm-hide-t" style={{ color: 'var(--text-subtle)' }}>{t.or_number ?? '—'}</td>
                      <td style={{ minWidth: 150 }}><RecordedBy name={t.processed_by_name} at={recordedAt(t)} label="" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      <div className="adm-only-m adm-stagger" key={search}>
        {loading ? <SkeletonRows rows={3} h={110} /> : loadErr ? null : filtered.length === 0 ? empty : paged.rows.map((t, i) => (
          <div key={t.transaction_id ?? i} className="adm-mcard accent" style={{ '--i': Math.min(i, 8), '--acc': Number(t.balance_due) > 0 ? 'var(--warning)' : 'var(--success)' }}>
            <div className="adm-mrow"><OrderLink id={t.order_id} prefix="Order #" /><Method m={t.payment_method} /></div>
            <div style={{ marginTop: 6, fontWeight: 700 }}>{clientOf(t)}</div>
            <div className="adm-mrow" style={{ marginTop: 8 }}>
              <span style={{ fontSize: 18, fontWeight: 800, color: 'var(--success-text)' }}>{fmt(t.amount_paid)}</span>
              <Balance t={t} />
            </div>
            <div style={{ marginTop: 4 }}><RecordedBy name={t.processed_by_name} at={recordedAt(t)} label="Recorded by" />{t.or_number && <span className="adm-recby"> · OR {t.or_number}</span>}</div>
          </div>
        ))}
      </div>
      {!loading && !loadErr && filtered.length > 0 && <ListPager paged={paged} label="Payment pages" noun="payments" />}
    </>
  );
}
