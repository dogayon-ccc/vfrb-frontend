// Real-API smoke test against YOUR running backend. Read-only unless CONFIRM_WRITE=1.
// Run: API=http://localhost:5173 TOKEN=<vfrb_token> ORDER_ID=<test order> [CONFIRM_WRITE=1] node tools/real-api-smoke.mjs
// TOKEN: browser devtools > Application > Local Storage > vfrb_token (use a MANAGER account on a TEST order).
import { outstandingBalance } from '../src/utils/paymentBalance.ts';

const { API = 'http://localhost:5173', TOKEN, ORDER_ID, CONFIRM_WRITE } = process.env;
if (!TOKEN || !ORDER_ID) { console.error('Set TOKEN and ORDER_ID.'); process.exit(2); }
const call = async (method, path, body) => {
  const r = await fetch(`${API}${path}`, { method, headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/json', 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let data = null; try { data = await r.json(); } catch { /* no body */ }
  return { status: r.status, data };
};
let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(ok ? 'PASS' : 'FAIL', name, detail); };

const ord = await call('GET', `/api/admin/orders/${ORDER_ID}`);
check('GET order', ord.status === 200, `status ${ord.status}`);
const o = ord.data?.order ?? ord.data;
const bal = outstandingBalance(o);
console.log(`INFO order status=${o?.status} balance state=${bal.state} balance=${bal.balance}`);
const qc = await call('GET', `/api/admin/orders/${ORDER_ID}/qc`);
check('GET qc info', qc.status === 200, `status ${qc.status}`);

if (CONFIRM_WRITE !== '1') { console.log('\nRead-only run. Set CONFIRM_WRITE=1 for the write/reject checks (use a TEST order).'); process.exit(bad ? 1 : 0); }

// Rejected-by-validation checks: expected to write nothing.
const gc = await call('POST', '/api/admin/transactions', { order_id: Number(ORDER_ID), amount_paid: bal.balance || 1, payment_method: 'gcash', bank: 'BDO', payment_terms: 'full_payment' });
check('GCash payment is refused (422)', gc.status === 422, `status ${gc.status}`);
const lo = await call('POST', '/api/admin/transactions', { order_id: Number(ORDER_ID), amount_paid: 0.01, payment_method: 'bank_transfer', bank: 'BDO', payment_terms: 'full_payment' });
check('Wrong amount is refused (422)', lo.status === 422 || bal.balance === 0.01, `status ${lo.status}`);
const half = await call('POST', `/api/admin/orders/${ORDER_ID}/qc`, { stitching_ok: true, color_ok: true, size_ok: true, label_ok: true, finish_ok: true,
  pieces: [{ piece_no: 1, result: 'pass', component: 'Top', size_label: 'M' }, { piece_no: 2, result: 'pass' }] });
check('Half-tagged QC entry is refused (422)', half.status === 422 || half.status === 403, `status ${half.status} ${JSON.stringify(half.data?.errors ?? half.data?.message ?? '')}`);

// Writes one output row, then replays the same key: expects 409 + duplicate:true. Needs an order at a production stage.
const key = `smoke-${Date.now()}`;
const entry = { order_id: Number(ORDER_ID), log_date: new Date().toISOString().slice(0, 10), qty_m: 1, idempotency_key: key, stage: o?.status };
const a = await call('POST', '/api/admin/output-logs', entry);
console.log(`INFO first output-log POST status ${a.status} ${a.data?.message ?? ''}`);
const b = await call('POST', '/api/admin/output-logs', entry);
if (a.status >= 200 && a.status < 300) check('Same key replay is 409 + duplicate:true', b.status === 409 && b.data?.duplicate === true, `status ${b.status}`);
else console.log('SKIP replay: first POST was refused, so nothing was saved (order may not be at a production stage).');
console.log(bad ? `\n${bad} check(s) failed` : '\nAll checks passed');
process.exit(bad ? 1 : 0);
