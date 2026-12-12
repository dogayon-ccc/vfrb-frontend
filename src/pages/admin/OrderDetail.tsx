
import PageGuide from '../../components/admin/PageGuide';
import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import DesignPreview from '../../components/DesignPreview';
import OrderDesignDetails, { ReferenceFile } from '../../components/admin/OrderDesignDetails';
import OrderBilling from '../../components/OrderBilling';
import ProductionProgress from '../../components/admin/ProductionProgress';
import ClientMaterialsPanel from '../../components/admin/ClientMaterialsPanel';
import AiContextPanel from '../../components/admin/AiContextPanel';
import { savedDesignName } from '../../utils/designName';
import { NavIcon, StatusChip, AlertBanner, DataTable } from '../../components/ui';
import { canAccessArea, readAdminUser, isAdmin, isStation, canOpen } from '../../utils/jobAccess';
import { Panel, StatusPill, EmptyBlock, Toast, useToast, useIsMobile } from '../../components/admin/AdminUI';

function getIsManager() {
  try {
    return isAdmin();
  } catch { return false; }
}

const STAGES = ['pattern','cutting','segregation','sewing','qc','pressing','packing'];
const STAGE_LABEL = { pattern:'Pattern', cutting:'Cutting', segregation:'Segregation', sewing:'Sewing', qc:'QC', pressing:'Pressing', packing:'Packing' };
const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-PH', { month:'short', day:'numeric', year:'numeric' }) : null);

function Field({ label, value }: any) {
  if (value == null || value === '' || value === '—') return null;
  return (
    <div>
      <div style={{ fontSize:13, fontWeight:700, color:'var(--text-faint)',
        marginBottom:4, fontFamily:'var(--font)' }}>{label}</div>
      <div style={{ fontSize:14, fontWeight:600, color:'var(--ink)', fontFamily:'var(--font)' }}>{value ?? '—'}</div>
    </div>
  );
}

function ReviewPanel({ order, onUpdated }: any) {
  const [notes,          setNotes]          = useState('');
  const [busy,           setBusy]           = useState(false);
  const [err,            setErr]            = useState('');
  // The server refuses a manual confirm without a valid promised date, which the proposal sets.
  const noDate = !order.promised_date;

  const submit = async (status) => {
    if (status === 'cancelled' && !notes.trim()) {
      setErr('A reason is required to cancel an order — this is sent to the customer.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      const payload = { status, notes };
      const r = await axios.patch(`/api/admin/orders/${order.order_id}`, payload);
      onUpdated(r.data);
    } catch (e) {
      setErr(e.response?.data?.message ?? 'Could not update the order. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ background:'var(--warning-bg)', border:'1px solid var(--warning-border)', borderRadius:'var(--r-lg)',
      padding:20, marginBottom:16 }}>
      <h3 style={{ display:'flex', alignItems:'center', gap:7, margin:'0 0 4px', fontSize:13, fontWeight:800, color:'var(--warning-text)',
 fontFamily:'var(--font)' }}>
        <NavIcon name="warning" size={14} color="var(--warning)" /> Review & confirm
      </h3>
      <p style={{ fontSize:13, color:'var(--warning-text)', margin:'0 0 16px', fontFamily:'var(--font)' }}>
        This order is pending — nothing proceeds to production until it's confirmed here.
        Send the date and total with the VFRB proposal below; the customer accepts it to confirm. Cancel here with a reason.
      </p>

      <div style={{ marginBottom:14 }}>
        <label style={{ display:'block', fontSize:13, fontWeight:700, color:'var(--text-subtle)',
 marginBottom:6, fontFamily:'var(--font)' }}>Note to the customer (required if cancelling)</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2}
          placeholder="e.g. Quantity exceeds this week's production quota, proposing split delivery"
          style={{ width:'100%', padding:'9px 12px', borderRadius:'var(--r-md)', border:'1px solid var(--border)',
            fontSize:13, fontFamily:'var(--font)', resize:'vertical', boxSizing:'border-box', background:'var(--bg-card)', color:'var(--ink)' }}/>
      </div>

      {err && <AlertBanner tone="error" title={err} style={{ marginBottom:12 }} />}
      {noDate && <p role="status" style={{ fontSize:13, margin:'0 0 12px', color:'var(--warning-text)', fontFamily:'var(--font)' }}>Confirm is unavailable until the order has a promised date. Send the VFRB proposal below: it sets the date and total, and the customer accepting it confirms the order.</p>}
      {!noDate && order.proposal_status === 'pending' && <p role="status" style={{ fontSize:13, margin:'0 0 12px', color:'var(--warning-text)', fontFamily:'var(--font)' }}>A proposal is waiting for the customer. Confirming here skips their acceptance.</p>}

      <div style={{ display:'flex', gap:10, flexWrap:'wrap' }}>
        <button onClick={() => submit('confirmed')} disabled={busy || noDate} aria-disabled={busy || noDate}
          style={{ display:'flex', alignItems:'center', gap:6, padding:'10px 20px', borderRadius:'var(--r-md)', border:'none', cursor: busy ? 'wait' : noDate ? 'not-allowed' : 'pointer', opacity: noDate ? 0.5 : 1,
            background:'var(--success-text)', color:'#fff', fontSize:13, fontWeight:700, fontFamily:'var(--font)' }}>
          {busy ? 'Working…' : <><NavIcon name="success" size={14} color="#fff" /> Confirm Order</>}
        </button>
        <button onClick={() => submit('cancelled')} disabled={busy}
          style={{ display:'flex', alignItems:'center', gap:6, padding:'10px 20px', borderRadius:'var(--r-md)', border:'1px solid var(--danger)', cursor: busy ? 'wait' : 'pointer',
            background:'var(--bg-card)', color:'var(--danger-text)', fontSize:13, fontWeight:700, fontFamily:'var(--font)' }}>
          <NavIcon name="close" size={14} color="var(--danger)" /> Cancel Order
        </button>
      </div>
    </div>
  );
}

const inpStyle = { width:'100%', minHeight:44, padding:'9px 12px', borderRadius:'var(--r-md)', border:'1px solid var(--border)',
  fontSize:13, boxSizing:'border-box', fontFamily:'var(--font)', background:'var(--bg-card)', color:'var(--ink)' };
const lblStyle = { display:'block', fontSize:13, fontWeight:700, color:'var(--text-subtle)', marginBottom:6, fontFamily:'var(--font)' };
const peso = v => `₱${Number(v ?? 0).toLocaleString('en-PH', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
const PROPOSAL_LABEL = { pending:'Sent, waiting for the customer', accepted:'Accepted by the customer', declined:'Declined by the customer' };
const apiError = (e, fallback) => {
  const fe = e.response?.data?.errors;
  return (fe && Object.values(fe)[0]?.[0]) ?? e.response?.data?.message ?? fallback;
};

// Manager: VFRB proposal (promised date, total, note) and the order's message thread beside it.
function ProposalPanel({ order, onUpdated }: any) {
  const id = order.order_id;
  const customerDate = order.target_delivery_date ? String(order.target_delivery_date).slice(0, 10) : '';
  const [date,  setDate]  = useState(order.promised_date ? String(order.promised_date).slice(0, 10) : customerDate);
  const [total, setTotal] = useState(order.agreed_total ?? '');
  const [note,  setNote]  = useState(order.proposal_note ?? '');
  const [suggested, setSuggested] = useState(null);
  const [busy,  setBusy]  = useState(null);
  const [msg,   setMsg]   = useState(null); // { ok, text }
  const [thread, setThread] = useState(null);
  const [reply,  setReply]  = useState('');

  useEffect(() => {
    let live = true;
    axios.get(`/api/admin/orders/${id}/suggested-date`).then(r => {
      if (!live) return;
      const d = r.data?.suggested_promised_date ?? null;
      setSuggested(d);
      setDate(cur => cur || d || '');
    }).catch(() => {});
    return () => { live = false; };
  }, [id]);

  const loadThread = () => axios.get(`/api/admin/messages/${id}`)
    .then(r => setThread(r.data?.messages ?? []))
    .catch(() => setThread(false));
  useEffect(() => { loadThread(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (key, fn, okText) => {
    setBusy(key); setMsg(null);
    try {
      const r = await fn();
      if (r.data?.order) onUpdated(r.data.order);
      setMsg({ ok:true, text: r.data?.message ?? okText });
      return true;
    } catch (e) {
      setMsg({ ok:false, text: apiError(e, 'Could not save. Please try again.') });
      return false;
    } finally { setBusy(null); }
  };

  const canPropose = order.status === 'pending' && order.proposal_status !== 'accepted';
  // Same limits as POST /propose: total 0.01 to 99,999,999.99, note 10-5000 characters, date at least 7 days out.
  const totalNum = Number(total);
  const totalOk = total !== '' && Number.isFinite(totalNum) && totalNum > 0 && totalNum <= 99999999.99;
  const noteLen = note.trim().length;
  const noteOk = noteLen >= 10 && noteLen <= 5000;
  const minDate = new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA');
  const dateOk = !date || date >= minDate;
  const problems = [
    !totalOk && (total === '' ? 'Enter the total.' : 'Total must be above 0 and at most 99,999,999.99.'),
    !noteOk && (noteLen < 10 ? `Note needs ${10 - noteLen} more character${10 - noteLen === 1 ? '' : 's'} (10 minimum).` : 'Note is over 5000 characters.'),
    !dateOk && `Promised date must be on or after ${fmtDay(minDate)} (at least 7 days out).`,
  ].filter(Boolean) as string[];
  const canSend = problems.length === 0;

  const sendProposal = () => canSend && run('propose', () => axios.post(`/api/admin/orders/${id}/propose`, {
    promised_date: date || undefined, total, proposal_note: note.trim(),
  }), 'Proposal sent.').then(ok => ok && loadThread());
  const sendReply = async () => {
    const ok = await run('reply', () => axios.post('/api/admin/messages', { order_id: id, body: reply.trim() }), 'Message sent.');
    if (ok) { setReply(''); loadThread(); }
  };

  return (
    <div className="adm-prop">
      <Panel title="VFRB proposal">
        {order.proposal_status && (
          <div style={{ margin:'0 0 12px' }}>
            <StatusChip status={order.proposal_status === 'declined' ? 'rejected' : order.proposal_status === 'accepted' ? 'accepted' : 'pending'}
              label={PROPOSAL_LABEL[order.proposal_status] ?? order.proposal_status} />
          </div>
        )}
        {canPropose ? (
          <>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:14, marginBottom:14 }}>
              <div>
                <label style={lblStyle} htmlFor="adm-prop-date">Promised date</label>
                <input id="adm-prop-date" type="date" min={minDate} value={date} onChange={e => setDate(e.target.value)} aria-invalid={!dateOk} style={inpStyle}/>
                <p className="adm-prop-hint">
                  {customerDate ? `Customer asked for ${fmtDay(customerDate)}. ` : ''}
                  {suggested ? `Suggested: ${fmtDay(suggested)} (from quantity).` : 'Leave blank to use the suggested date.'}
                </p>
              </div>
              <div>
                <label style={lblStyle} htmlFor="adm-prop-total">Total (₱)</label>
                <input id="adm-prop-total" type="number" inputMode="decimal" min="0.01" max="99999999.99" step="0.01" value={total} onChange={e => setTotal(e.target.value)} aria-invalid={total !== '' && !totalOk} style={inpStyle}/>
              </div>
            </div>
            <label style={lblStyle} htmlFor="adm-prop-note">Note to the customer</label>
            <textarea id="adm-prop-note" rows={3} maxLength={5000} value={note} onChange={e => setNote(e.target.value)} aria-invalid={note !== '' && !noteOk} aria-describedby="adm-prop-note-count" style={{ ...inpStyle, resize:'vertical' }}
              placeholder="Fabric availability, any cheaper or better option, and why this date and total"/>
            <p id="adm-prop-note-count" className="adm-prop-hint" style={{ textAlign:'right' }}>{noteLen}/5000 (10 minimum)</p>
            {problems.length > 0 && (
              <ul className="adm-prop-hint" role="status" aria-live="polite" style={{ margin:'8px 0 0', paddingLeft:18, color:'var(--warning-text)' }}>
                {problems.map(t => <li key={t}>{t}</li>)}
              </ul>
            )}
            <button className="adm-btn primary" style={{ marginTop:12 }} disabled={!!busy || !canSend} onClick={sendProposal}>
              {busy === 'propose' ? 'Sending…' : order.proposal_status ? 'Send new proposal' : 'Send proposal'}
            </button>
          </>
        ) : (
          <div className="adm-od-fields">
            <Field label="Promised date" value={fmtDay(order.promised_date)}/>
            <Field label="Total" value={order.agreed_total != null ? peso(order.agreed_total) : null}/>
            {order.proposal_note && <Field label="Note" value={order.proposal_note}/>}
          </div>
        )}

        <div className="adm-prop-dp">
          <p style={{ ...lblStyle, marginBottom:8 }}>Payment</p>
          <p className="adm-prop-hint">
            One full payment by bank transfer (BDO or Metrobank) once the order is packed and delivered. No down payment is needed to start production.
            Record it in Sales Transactions when the order is for delivery or completed.
          </p>
        </div>

        {msg && <AlertBanner tone={msg.ok ? 'success' : 'error'} title={msg.text} style={{ margin:'12px 0 0' }} />}
      </Panel>

      <Panel title="Messages">
        <div className="adm-thread" aria-live="polite">
          {thread === null && <EmptyBlock>Loading messages…</EmptyBlock>}
          {thread === false && <EmptyBlock>Could not load messages.</EmptyBlock>}
          {Array.isArray(thread) && thread.length === 0 && <EmptyBlock>No messages yet.</EmptyBlock>}
          {Array.isArray(thread) && thread.map(m => (
            <div key={m.message_id} className="adm-thread-m" data-me={m.sender_id === order.user_id ? undefined : ''}>
              <p className="adm-thread-h">{m.sender_name ?? 'User'} · {m.sent_at ? new Date(m.sent_at).toLocaleString('en-PH', { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' }) : ''}</p>
              <p className="adm-thread-b">{m.body}</p>
            </div>
          ))}
        </div>
        <div style={{ display:'flex', gap:8, marginTop:10 }}>
          <textarea rows={2} value={reply} onChange={e => setReply(e.target.value)} aria-label="Reply to the customer"
            placeholder="Reply to the customer" style={{ ...inpStyle, resize:'vertical', flex:1 }}/>
          <button className="adm-btn primary" disabled={!!busy || !reply.trim()} onClick={sendReply}>{busy === 'reply' ? 'Sending…' : 'Send'}</button>
        </div>
      </Panel>
    </div>
  );
}

// Staff verdict on one AI-recommended line. Rejections become "avoid" hints in later prompts.
function StaffCheck({ rec, setToast, onSaved }: any) {
  const [busy, setBusy] = useState(false);
  if (!rec.rec_id) return null;
  const send = async (verdict) => {
    setBusy(true);
    try {
      const r = await axios.patch(`/api/admin/material-recommendations/${rec.rec_id}/feedback`, { verdict });
      onSaved(r.data?.data ?? { staff_feedback: verdict === 'clear' ? null : verdict });
    } catch (e) {
      setToast({ type: 'error', msg: e.response?.data?.message ?? 'Could not save your check.' });
    } finally { setBusy(false); }
  };
  const v = rec.staff_feedback;
  if (!getIsManager()) return <span style={{ color:'var(--text-subtle)' }}>{v === 'accept' ? 'Suits' : v === 'reject' ? "Doesn't suit" : '—'}</span>;
  return (
    <div className="adm-verdict" role="group" aria-label={`Staff check for ${rec.material_name ?? 'material'}`}>
      <button type="button" className={`adm-btn${v === 'accept' ? ' on ok' : ''}`} disabled={busy} aria-pressed={v === 'accept'}
        onClick={() => send(v === 'accept' ? 'clear' : 'accept')}>Suits</button>
      <button type="button" className={`adm-btn${v === 'reject' ? ' on no' : ''}`} disabled={busy} aria-pressed={v === 'reject'}
        onClick={() => send(v === 'reject' ? 'clear' : 'reject')}>Doesn't suit</button>
    </div>
  );
}

const NEXT_STEPS = ['Send proposal', 'Customer decides', 'Production', 'Delivery and payment'];
const jump = (sel) => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'center' });

// Where the manager stands: 0 proposal, 1 customer reply, 2 production, 3 delivery and full payment.
function orderStep(order) {
  const ps = order.proposal_status;
  const finished = order.status === 'completed';
  let active = 2;
  if (order.status === 'pending') active = ps === 'pending' ? 1 : 0;
  else if (['for_delivery', 'completed'].includes(order.status)) active = 3;
  const copy = [
    ps === 'declined' ? 'The customer declined. Revise the date, total or note and send the proposal again.'
      : 'Set the promised date (at least 7 days out) and the total, add a note, then send your proposal.',
    'Waiting for the customer to accept or decline. You can message them from here.',
    order.status === 'confirmed' ? 'The customer accepted. Production starts at Pattern; staff log output in the Output Log.'
      : 'Production is open. Staff log output in the Output Log.',
    finished ? 'Order complete.' : 'Packed. Record the full balance by bank transfer (BDO or Metrobank) in Sales Transactions.',
  ][active];
  return { active, finished, copy, title: finished ? 'All done' : NEXT_STEPS[active], needsStart: false };
}

function useStepAction(order, step) {
  const navigate = useNavigate();
  if (!step) return null;
  if (step.active === 0) return { label: 'Open proposal form', run: () => jump('#adm-prop-date') };
  if (step.active === 2) return { label: 'Open Production', run: () => navigate(`/admin/production/${order.order_id}`) };
  if (step.active === 3 && !step.finished) return { label: 'Record payment', run: () => navigate('/admin/transactions') };
  return null;
}

// One clear "what do I do now" card for the manager: proposal, customer reply, production, delivery payment.
function NextAction({ step, action }: any) {
  const { active, finished, copy, title } = step;
  return (
    <section className="adm-next" aria-label="Next action">
      <ol className="adm-next-steps">
        {NEXT_STEPS.map((label, i) => (
          <li key={label} data-state={finished || i < active ? 'done' : i === active ? 'now' : 'todo'}>
            <span className="adm-next-dot">{finished || i < active ? '✓' : i + 1}</span>
            <span className="adm-next-lbl">{label}</span>
          </li>
        ))}
      </ol>
      <div className="adm-next-body">
        <div>
          <div className="adm-next-kicker">Next action</div>
          <div className="adm-next-title">{title}</div>
          <p className="adm-next-copy">{copy}</p>
        </div>
        {action && <button className="adm-btn primary" onClick={action.run}>{action.label}</button>}
      </div>
    </section>
  );
}

// Follows the reader once the order header scrolls away: order, status, current step and its one action.
function OrderActionBar({ order, watch, title, action }: any) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = watch.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setShow(!e.isIntersecting && e.boundingClientRect.top < 0), { rootMargin: '-80px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [watch]);
  if (!action && !title) return null;
  return (
    <div className="adm-od-bar-anchor">
      <div className="adm-od-bar" data-show={show || undefined} data-solo={!action || undefined} aria-hidden={!show} inert={show ? undefined : ''}>
        <div className="adm-od-bar-id">
          <strong>#{order.order_id}</strong>
          <StatusPill status={order.status} />
        </div>
        {title && <span className="adm-od-bar-step">{title}</span>}
        {action && <button type="button" className="adm-btn primary" onClick={action.run}>{action.label}</button>}
      </div>
    </div>
  );
}

export default function AdminOrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  const [order,   setOrder]   = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [toast, setToast] = useToast();
  const [stages,  setStages]  = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true); setError(''); setStages(null); setNotFound(false);
      try {
        const r = await axios.get(`/api/admin/orders/${id}`);
        if (!cancelled) setOrder(r.data?.order ?? r.data);
      } catch (e) {
        if (!cancelled) setLoading(false);
        // A missing order is final: no follow-up requests and no Retry.
        if (e.response?.status === 404) { if (!cancelled) setNotFound(true); return; }
        if (!cancelled) setError('Failed to load order.');
        return;
      }
      if (!cancelled) setLoading(false);
      try {
        const p = await axios.get(`/api/admin/orders/${id}/production`);
        const list = p.data?.stages ?? p.data;
        if (!cancelled) setStages(Array.isArray(list) ? list : []);
      } catch {
        if (!cancelled) setStages(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, attempt]);

  const handleDownloadPdf = async (kind = 'invoice-pdf', name = `VFRB-Order-${order?.order_id}.pdf`) => {
    if (!order) return;
    setDownloadingPdf(kind);
    try {
      const res = await axios.get(`/api/admin/orders/${order.order_id}/${kind}`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setToast({ type: 'error', msg: 'Could not generate the PDF. Please try again.' });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const headRef = useRef(null);
  const step = order && getIsManager() && order.status !== 'cancelled' ? orderStep(order) : null;
  const stepAction = useStepAction(order, step);

  if (loading) {
    return (
      <div className="adm-od">
        <div className="adm-sk" style={{ height:28, width:180, marginBottom:10 }} />
        <div className="adm-sk" style={{ height:16, width:260, marginBottom:20 }} />
        <div className="adm-sk" style={{ height:320, marginBottom:14 }} />
        <div className="adm-sk" style={{ height:160 }} />
      </div>
    );
  }
  if (notFound) {
    return (
      <div className="adm-od" style={{ textAlign:'center', padding:'48px 16px' }}>
        <h1 className="adm-h1" style={{ margin:'0 0 6px', fontSize:20 }}>Order not found</h1>
        <p className="adm-sub" style={{ margin:'0 0 16px' }}>Order #{id} does not exist or was removed.</p>
        <button className="adm-btn" style={{ minHeight:44 }} onClick={() => navigate('/admin/orders')}>
          <NavIcon name="back" size={14} color="currentColor" /> Back to Orders
        </button>
      </div>
    );
  }
  if (error) {
    return (
      <div className="adm-od">
        <AlertBanner tone="error" title={error} action={<button className="adm-btn" onClick={() => setAttempt((n) => n + 1)}>Retry</button>} />
        <button className="adm-btn" style={{ marginTop:12 }} onClick={() => navigate('/admin/orders')}>
          <NavIcon name="back" size={14} color="currentColor" /> Back to Orders
        </button>
      </div>
    );
  }
  if (!order) return null;

  const recs = order.recommendations ?? [];
  const client = order.user ?? {};
  const clientName = client.name ?? order.customer_name;

  const isManager = getIsManager(), canTrack = canAccessArea(readAdminUser(), 'production');
  const hasStudioConfig = !!order.studio_config;
  const hasRefFile      = !!order.client_design_ref_file;

  const stageRows = Array.isArray(stages) ? STAGES.map((k) => ({ key:k, row: stages.find((t) => t.stage === k) })) : [];
  const stagesWithData = stageRows.filter((x) => x.row);
  const qcHold = order.status === 'qc' && order.qc_required && !order.qc_passed_at;

  return (
    <div className="adm-od">
      <OrderActionBar order={order} watch={headRef} title={step?.title}
        action={stepAction ?? (canTrack ? { label: 'Track Production', run: () => navigate(`/admin/production/${order.order_id}`) } : null)} />

      <div className="adm-od-head" ref={headRef}>
        <div style={{ minWidth:0 }}>
          <button className="adm-link-btn" onClick={() => navigate('/admin/orders')} style={{ display:'inline-flex', alignItems:'center', gap:5, padding:0, marginBottom:8, color:'var(--text-subtle)' }}>
            <NavIcon name="back" size={13} color="currentColor" /> All Orders
          </button>
          <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap' }}>
            <h1 className="adm-h1" style={{ margin:0, fontSize:24 }}>Order #{order.order_id}</h1>
            <StatusPill status={order.status} />
            <PageGuide />
          </div>
          <div className="adm-sub" style={{ marginTop:6 }}>
            {order.garment_type ?? 'Custom'} · {order.quantity_ordered ?? 0} pcs · {order.color ?? '—'}
            {order.po_reference ? ` · PO ${order.po_reference}` : ''}
          </div>
        </div>
        {/* Each action only for accounts its route allows: production tracking (job area) and the PDF (manager-only endpoint). */}
        {(canTrack || isManager) && (
          <div className="adm-actions">
            {canTrack && (
              <button className="adm-btn primary" onClick={() => navigate(`/admin/production/${order.order_id}`)}>
                <NavIcon name="production" size={14} color="currentColor" /> Track Production
              </button>
            )}
            {isManager && (
              <button className="adm-btn" onClick={() => handleDownloadPdf()} disabled={!!downloadingPdf}>
                <NavIcon name="download" size={14} color="currentColor" />
                {downloadingPdf === 'invoice-pdf' ? 'Generating…' : 'Order Summary (PDF)'}
              </button>
            )}
            {isManager && hasStudioConfig && (
              <button className="adm-btn" onClick={() => handleDownloadPdf('spec-sheet', `VFRB-Spec-Sheet-ORD-${order.order_id}.pdf`)} disabled={!!downloadingPdf}>
                <NavIcon name="download" size={14} color="currentColor" />
                {downloadingPdf === 'spec-sheet' ? 'Generating…' : 'Download spec sheet'}
              </button>
            )}
          </div>
        )}
      </div>

      {order.status !== 'cancelled' && <ProductionProgress orderId={order.order_id} />}

      {step && <NextAction step={step} action={stepAction} />}

      {order.status === 'pending' && isManager && (
        <details className="adm-more">
          <summary>Cancel this order or confirm it manually</summary>
          <ReviewPanel order={order} onUpdated={(updated) => setOrder(o => ({ ...o, ...updated }))}/>
        </details>
      )}

      {isManager && (
        <ProposalPanel order={order} onUpdated={(updated) => setOrder(o => ({ ...o, ...updated }))}/>
      )}
      <style>{`
        .adm-prop { display:grid; grid-template-columns:minmax(0,1fr); gap:16px; margin-bottom:16px; }
        @media (min-width:1024px) { .adm-prop { grid-template-columns:minmax(0,1.2fr) minmax(0,1fr); } }
        .adm-prop-st { display:inline-block; margin:0 0 12px; padding:3px 10px; border-radius:99px; font-size:13px; font-weight:700; background:var(--warning-bg); color:var(--warning-text); }
        .adm-prop-st[data-s="accepted"] { background:var(--success-bg, #dcfce7); color:var(--success-text); }
        .adm-prop-st[data-s="declined"] { background:var(--danger-bg, #fee2e2); color:var(--danger-text); }
        .adm-prop-hint { margin:4px 0 0; font-size:13px; color:var(--text-faint); }
        .adm-prop-dp { margin-top:18px; padding-top:14px; border-top:1px solid var(--border); }
        .adm-prop-msg { margin:12px 0 0; font-size:13px; font-weight:600; color:var(--danger-text); }
        .adm-prop-msg[data-ok="true"] { color:var(--success-text); }
        .adm-thread { display:flex; flex-direction:column; gap:8px; max-height:360px; overflow-y:auto; }
        .adm-thread-m { padding:8px 10px; border-radius:10px; background:var(--bg-surface); border:1px solid var(--border); max-width:90%; }
        .adm-thread-m[data-me] { align-self:flex-end; background:var(--bg-card); }
        .adm-thread-h { margin:0 0 2px; font-size:13px; color:var(--text-faint); }
        .adm-thread-b { margin:0; font-size:13px; color:var(--ink); white-space:pre-wrap; overflow-wrap:anywhere; }
      `}</style>

      <div className="adm-od-grid">
        <div className="adm-od-side">
          <Panel title="Customer" style={{ order:1 }}>
            <div className="adm-od-fields">
              <Field label="Name"          value={clientName}/>
              <Field label="Organization"  value={client.organization_name ?? order.organization_name}/>
              <Field label="Email"         value={client.email}/>
              <Field label="Contact"       value={client.contact_number}/>
            </div>
          </Panel>

          <Panel title="Order Information" style={{ order:3 }}>
            <div className="adm-od-fields">
              <Field label="Garment type"   value={order.garment_type}/>
              <Field label="Quantity"       value={order.quantity_ordered ? `${order.quantity_ordered} pcs` : null}/>
              <Field label="Color"          value={order.color}/>
              <Field label="Collar"         value={order.collar_type}/>
              <Field label="Sleeve"         value={order.sleeve_type}/>
              <Field label="Pocket"         value={order.pocket_type}/>
              <Field label="Order type"     value={order.order_type}/>
              <Field label="Sizing type"    value={order.sizing_type}/>
              <Field label="PO reference"   value={order.po_reference}/>
            </div>
          </Panel>

          <Panel title="Size Breakdown" style={{ order:3 }}>
            {(order.measurements ?? []).length === 0 ? (
              <EmptyBlock>No size breakdown submitted.</EmptyBlock>
            ) : (
              <div className="adm-chipset">
                {order.measurements.map((m) => (
                  <span key={m.measurement_id}><i>{m.size_label ?? (m.type === 'custom' ? 'Custom' : '—')}</i>{m.qty ?? '—'}</span>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="Quality Control" style={{ order:5 }}
            action={canOpen('/admin/qc') ? <button className="adm-link-btn" onClick={() => navigate('/admin/qc')}>QC checklist</button> : null}>
            <div className="adm-od-fields">
              <Field label="QC required" value={order.qc_required ? 'Yes' : 'No'}/>
              <Field label="QC result" value={order.qc_passed_at ? `Passed ${fmtDay(order.qc_passed_at)}` : (qcHold ? 'Awaiting passing checklist' : 'Not passed yet')}/>
            </div>
          </Panel>

          <Panel title="Delivery" style={{ order:6 }}
            action={isManager ? <button className="adm-link-btn" onClick={() => navigate('/admin/delivery')}>Delivery</button> : null}>
            <div className="adm-od-fields">
              <Field label="Customer requested" value={fmtDay(order.target_delivery_date)}/>
              <Field label="Negotiated"       value={fmtDay(order.negotiated_delivery_date)}/>
              <Field label="Est. completion"  value={fmtDay(order.estimated_completion_date)}/>
            </div>
          </Panel>

          {isManager && <Panel title="Communication" style={{ order:7 }}>
            <button className="adm-btn" onClick={() => navigate(`/admin/messages?order=${order.order_id}`)} style={{ width:'100%', justifyContent:'center' }}>
              <NavIcon name="messages" size={14} color="currentColor" /> Message customer about #{order.order_id}
            </button>
          </Panel>}
        </div>

        <div className="adm-od-main">
          <Panel title="Submitted Design" style={{ order:2 }}>
            {hasStudioConfig ? (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'stretch', gap:6, width:'100%', minWidth:0 }}>
                {savedDesignName(order.studio_config) && (
                  <div style={{ fontSize:13, fontWeight:700, color:'var(--ink)', textAlign:'center', overflowWrap:'anywhere' }}>{savedDesignName(order.studio_config)}</div>
                )}
                <DesignPreview cfg={order.studio_config} height={isMobile ? 260 : 360} previewUrl={order.design_preview_url ?? null} snapshot={order.design_3d_snapshot_url ?? null}/>
                {order.design_preview_url && (
                  <a href={order.design_preview_url} target="_blank" rel="noopener noreferrer"
                    style={{ display:'inline-flex', alignSelf:'flex-start', alignItems:'center', gap:5, minHeight:44, fontSize:13, fontWeight:600,
                      color:'var(--teal)', textDecoration:'none' }}>
                    <NavIcon name="download" size={13} color="var(--teal)" /> View Submitted Design (PNG)
                  </a>
                )}
              </div>
            ) : hasRefFile ? (
              <ReferenceFile path={order.client_design_ref_file} />
            ) : (
              <EmptyBlock>No design submitted for this order.</EmptyBlock>
            )}
            {order.client_design_notes && (
              <div style={{ marginTop:16, padding:12, background:'var(--bg-surface)', borderRadius:'var(--r-md)',
                fontSize:13, color:'var(--text-muted)', lineHeight:1.5 }}>
                <strong style={{ color:'var(--ink)' }}>Customer notes: </strong>{order.client_design_notes}
              </div>
            )}
            <OrderDesignDetails order={order} />
          </Panel>

          {!isStation() && <ClientMaterialsPanel order={order} style={{ order:8 }} setToast={setToast}
            canWrite={isManager} canMessage={isManager} />}

          <Panel title="Material Recommendations" flush style={{ order:8 }}>
            <DataTable label="Material recommendations" mobileCards densityToggle={false} className="adm-flush-table"
              isEmpty={recs.length === 0} empty={<EmptyBlock>No material recommendations recorded yet.</EmptyBlock>}>
              <thead><tr><th>Material</th><th>Customer</th><th>Staff check</th><th>Consumption</th><th>In stock</th></tr></thead>
              <tbody>
                {recs.map((rec, i) => (
                  <tr key={rec.rec_id ?? i}>
                    <td data-label="Material" style={{ fontWeight:600 }}>{rec.material_name ?? rec.material?.material_name ?? rec.category ?? '—'}</td>
                    <td data-label="Customer" style={{ textTransform:'capitalize' }}>{rec.customer_accepted ? 'Accepted' : (rec.status ?? 'pending')}</td>
                    <td data-label="Staff check"><StaffCheck rec={rec} setToast={setToast} onSaved={(f) => setOrder(o => ({ ...o, recommendations: o.recommendations.map(r => r.rec_id === rec.rec_id ? { ...r, ...f } : r) }))}/></td>
                    <td data-label="Consumption">{rec.actual_qty_issued != null
                      ? <>{rec.actual_qty_issued} {rec.unit ?? rec.material?.unit ?? ''} <span style={{ color:'var(--text-subtle)', fontSize:12 }}>· {rec.issued_at ? 'issued at Cutting' : 'recorded, deducts at Cutting'}</span></>
                      : <span style={{ color:'var(--text-faint)' }}>Not yet recorded</span>}</td>
                    <td data-label="In stock" style={{ color:'var(--text-subtle)' }}>{rec.material?.ownership === 'client'
                      ? 'Client-supplied'
                      : <>{rec.material?.quantity_in_stock ?? '—'} {rec.material?.unit ?? ''}</>}</td>
                  </tr>
                ))}
              </tbody>
            </DataTable>
          </Panel>

          {!isStation() && <AiContextPanel orderId={order.order_id} />}

          {!isStation() && <Panel title="Billing" style={{ order:9 }}>
            <OrderBilling orderId={order.order_id} mode="admin" isManager={isManager} />
          </Panel>}
        </div>
      </div>
      <Toast toast={toast} />
    </div>
  );
}
