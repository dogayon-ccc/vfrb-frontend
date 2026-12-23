import { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import { Skeleton } from '../ui';
import { getOnce } from '../../utils/requestOnce';
import { fetchDocument, openBlobIn, saveBlob, type DocKind } from '../../utils/invoiceDocument';
import { fmtDate } from './kit';

// Customer invoice details. GET /api/customer/orders/{id}/billing returns the invoice and receipt records only:
// the server deliberately sends customers no totals or balance, so none are shown or computed here.
type Invoice = { invoice_id: number; invoice_number: string; status: string; issued_at?: string; due_date?: string | null; paid_at?: string | null; billed_to_name?: string | null };
type Receipt = { receipt_id: number; receipt_number: string; payment_method?: string; bank?: string | null; reference_no?: string | null; paid_at?: string };
type Billing = { invoice: Invoice | null; receipts: Receipt[]; labels?: { invoice_title?: string; receipt_title?: string } };
export type InvoiceOrder = { id: number | string; garment: string; isSet: boolean; quantity: number; pieces: number };

const STATUS: Record<string, [string, string]> = { issued: ['Awaiting payment', 'due'], paid: ['Paid', 'paid'] };
const METHOD: Record<string, string> = { cash: 'Cash', bank_transfer: 'Bank transfer', check: 'Check', gcash: 'GCash' };
const day = (d?: string | null) => (d ? fmtDate(d) : '—');

export default function CustomerInvoicePanel({ order }: { order: InvoiceOrder }) {
  const [data, setData] = useState<Billing | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState('');
  const [docError, setDocError] = useState('');

  const load = useCallback(() => {
    setFailed(false);
    getOnce(`/api/customer/orders/${order.id}/billing`)
      .then((r: any) => setData({ invoice: r.data?.invoice ?? null, receipts: r.data?.receipts ?? [], labels: r.data?.labels }))
      .catch(() => setFailed(true));
  }, [order.id]);
  useEffect(() => { load(); }, [load]);

  const act = async (mode: 'view' | 'save', kind: DocKind, id: number, number: string) => {
    const tab = mode === 'view' ? window.open('', '_blank') : null;
    setBusy(`${mode}-${kind}-${id}`); setDocError('');
    try {
      const blob = await fetchDocument(kind, id);
      if (mode === 'save' || !openBlobIn(tab, blob)) saveBlob(blob, `${number}.pdf`);
    } catch {
      tab?.close();
      setDocError(`Couldn’t open ${number}. Please try again.`);
    } finally { setBusy(''); }
  };

  const actions = (kind: DocKind, id: number, number: string, title: string) => (
    <div className="inv-actions">
      <button type="button" className="inv-btn" disabled={!!busy} onClick={() => act('view', kind, id, number)} aria-label={`View / print ${title} ${number}`}>
        <Eye size={16} aria-hidden="true" />{busy === `view-${kind}-${id}` ? 'Opening…' : 'View / print'}</button>
      <button type="button" className="inv-btn" disabled={!!busy} onClick={() => act('save', kind, id, number)} aria-label={`PDF, download ${title} ${number}`}>
        <Download size={16} aria-hidden="true" />{busy === `save-${kind}-${id}` ? 'Preparing…' : 'PDF'}</button>
    </div>
  );

  // `.ob` / `data-empty` are Order Detail's contract: without `.ob` the card is hidden, with `data-empty` it collapses.
  if (failed) return <div className="ob inv"><p role="alert">Billing could not be loaded.</p><button type="button" className="inv-btn" onClick={load}>Try again</button></div>;
  if (!data) return <div className="ob inv"><Skeleton variant="block" height={96} label="Loading invoice" /></div>;

  const { invoice, receipts, labels = {} } = data;
  const invTitle = labels.invoice_title || 'Billing Invoice';
  const rctTitle = labels.receipt_title || 'Payment Acknowledgement';
  const [statusText, statusKey] = STATUS[invoice?.status ?? ''] ?? [invoice?.status, 'due'];

  return (
    <div className="ob inv" data-empty={(!invoice && receipts.length === 0) || undefined}>
      {!invoice && <p className="inv-empty"><FileText size={20} aria-hidden="true" />No invoice yet. It appears here once the VFRB team issues it.</p>}
      {invoice && (
        <article className="inv-doc" aria-label={`${invTitle} ${invoice.invoice_number}`}>
          <header>
            <div><span className="inv-kicker">{invTitle}</span><strong className="inv-no">{invoice.invoice_number}</strong></div>
            {statusText && <span className="inv-status" data-s={statusKey}>{statusText}</span>}
          </header>
          <dl className="inv-meta">
            <div><dt>Issued</dt><dd>{day(invoice.issued_at)}</dd></div>
            {invoice.due_date && <div><dt>Due</dt><dd>{day(invoice.due_date)}</dd></div>}
            {invoice.paid_at && <div><dt>Paid on</dt><dd>{day(invoice.paid_at)}</dd></div>}
            {invoice.billed_to_name && <div><dt>Billed to</dt><dd>{invoice.billed_to_name}</dd></div>}
          </dl>
          <div className="inv-line">
            <span><b>{order.garment}</b><small>Order #{order.id}</small></span>
            <span className="inv-qty">{order.isSet ? <><b>{order.quantity} sets</b><small>{order.pieces} garment pieces</small></> : <b>{order.quantity} pieces</b>}</span>
          </div>
          {actions('invoice', invoice.invoice_id, invoice.invoice_number, invTitle)}
        </article>
      )}
      {receipts.length > 0 && (
        <div>
          <h4 className="inv-h">{rctTitle}s</h4>
          <ul className="inv-list">
            {receipts.map((r) => (
              <li key={r.receipt_id}>
                <span><b>{r.receipt_number}</b><small>{[day(r.paid_at), METHOD[r.payment_method ?? ''] ?? r.payment_method, r.bank, r.reference_no && `Ref ${r.reference_no}`].filter(Boolean).join(' · ')}</small></span>
                {actions('receipt', r.receipt_id, r.receipt_number, rctTitle)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {docError && <p className="inv-err" role="alert">{docError}</p>}
    </div>
  );
}
