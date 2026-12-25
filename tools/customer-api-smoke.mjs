#!/usr/bin/env node
// Customer API smoke test. Zero dependencies (Node 18+). Run it against YOUR local backend with a disposable test customer.
//   VFRB_API=http://localhost:8000 VFRB_EMAIL=testcustomer@example.com VFRB_PASSWORD=... node tools/customer-api-smoke.mjs
// Default mode is read-only (GET requests plus login/logout). --write adds reversible Settings checks on localhost / *.test only. Add --probe to also POST deliberately incomplete orders:
// they are rejected by validation (422) so nothing is created, and the replies show the server's real minimum quantity.
const API = (process.env.VFRB_API || 'http://localhost:8000').replace(/\/$/, '');
const EMAIL = process.env.VFRB_EMAIL, PASSWORD = process.env.VFRB_PASSWORD;
const PROBE = process.argv.includes('--probe');
if (!EMAIL || !PASSWORD) { console.error('Set VFRB_EMAIL and VFRB_PASSWORD (a disposable test customer, never a real one).'); process.exit(2); }

const rows = []; let token = '';
const note = (name, ok, info = '') => { rows.push({ name, ok, info }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  [${info}]` : ''}`); };
async function call(method, path, body, auth = true) {
  const res = await fetch(API + path, {
    method, headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(auth && token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null; try { data = await res.json(); } catch { /* empty or non-JSON body */ }
  return { status: res.status, data };
}
const list = (d) => (Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : null);
const has = (o, keys) => keys.filter((k) => !(o && k in o));

try {
  const t0 = Date.now();
  const login = await call('POST', '/api/login', { email: EMAIL, password: PASSWORD }, false);
  token = login.data?.token ?? '';
  note('POST /api/login returns a token and a customer user', login.status === 200 && !!token && login.data?.user?.role !== 'admin', `status ${login.status}, ${Date.now() - t0} ms`);
  if (!token) throw new Error('Cannot continue without a token.');

  const me = await call('GET', '/api/user');
  note('GET /api/user', me.status === 200 && !!me.data?.email, `status ${me.status}`);

  const designs = await call('GET', '/api/customer/designs');
  note('GET /api/customer/designs is a plain array (My Designs requires Array.isArray)', designs.status === 200 && Array.isArray(designs.data), `status ${designs.status}, ${Array.isArray(designs.data) ? designs.data.length + ' rows' : typeof designs.data}`);
  if (Array.isArray(designs.data) && designs.data[0]) { const miss = has(designs.data[0], ['id', 'label', 'config', 'is_archived', 'is_copy']); note('design rows carry id, label, config, is_archived, is_copy', miss.length === 0, miss.join(', ')); }
  const draft = await call('GET', '/api/customer/drafts/latest');
  note('GET /api/customer/drafts/latest is { draft: … } (draft may be null)', draft.status === 200 && draft.data && 'draft' in draft.data, `status ${draft.status}`);

  for (const [path, label] of [
    ['/api/customer/dashboard', 'dashboard stats'], ['/api/customer/shipping-addresses', 'shipping addresses'],
    ['/api/customer/notifications/summary', 'notification summary'], ['/api/customer/messages/unread-count', 'unread message count'],
  ]) { const r = await call('GET', path); note(`GET ${path} (${label})`, r.status === 200 && r.data !== null, `status ${r.status}`); }

  const orders = await call('GET', '/api/customer/orders');
  const rowsList = list(orders.data);
  note('GET /api/customer/orders returns a list (plain array or Laravel paginator)', orders.status === 200 && !!rowsList, `status ${orders.status}, ${rowsList?.length ?? '?'} orders, ${Array.isArray(orders.data) ? 'plain array' : 'paginator object'}`);
  const first = rowsList?.[0];
  if (first) {
    const missing = has(first, ['order_id', 'status', 'created_at']);
    note('order rows carry the fields the portal reads (order_id, status, created_at)', missing.length === 0, missing.join(', '));
    const d = await call('GET', `/api/customer/orders/${first.order_id}`);
    const detail = d.data?.order ?? d.data; // the app unwraps { order: … } the same way
    note(`GET /api/customer/orders/${first.order_id} (unwrapping { order } like the app)`, d.status === 200 && detail?.order_id === first.order_id, `status ${d.status}, ${d.data?.order ? 'wrapped in { order }' : 'unwrapped'}`);
    const m = await call('GET', `/api/customer/messages/${first.order_id}`);
    note(`GET /api/customer/messages/${first.order_id} returns { messages: [] }`, m.status === 200 && Array.isArray(m.data?.messages), `status ${m.status}`);
  } else note('order detail checks', true, 'skipped: this customer has no orders');

  // ---- Settings and billing contracts (read-only)
  let pref = await call('GET', '/api/customer/notification-preferences');
  if (typeof pref.data?.email_enabled !== 'boolean' && pref.status === 201) {
    console.log('      first GET created the preference row and returned 201 without email_enabled (backend quirk); reading again');
    pref = await call('GET', '/api/customer/notification-preferences');
  }
  note('GET notification-preferences returns a boolean email_enabled', pref.status === 200 && typeof pref.data?.email_enabled === 'boolean', `status ${pref.status}`);
  for (const path of ['/api/customer/profile', '/api/customer/billing-profiles', '/api/customer/fabric-preferences']) {
    const r = await call('GET', path); note(`GET ${path}`, r.status === 200 && r.data !== null, `status ${r.status}`);
  }
  const addr = await call('GET', '/api/customer/shipping-addresses');
  const addrRows = list(addr.data);
  note('shipping addresses: a list with at most one default', !!addrRows && addrRows.filter((a) => a.is_default).length <= 1, `${addrRows?.length ?? '?'} saved`);
  let invoiceSeen = false;
  for (const o of (rowsList ?? []).slice(0, 8)) {
    const b = await call('GET', `/api/customer/orders/${o.order_id}/billing`);
    if (b.status !== 200 || !b.data || !('invoice' in b.data) || !Array.isArray(b.data.receipts)) { note(`GET orders/${o.order_id}/billing returns { invoice, receipts }`, false, `status ${b.status}`); continue; }
    const money = ['total', 'balance', 'paid_to_date', 'amount'].filter((k) => k in b.data || (b.data.invoice && k in b.data.invoice));
    if (money.length) note(`billing for order ${o.order_id} exposes no money fields to customers`, false, money.join(', '));
    if (b.data.invoice && !invoiceSeen) {
      invoiceSeen = true;
      const res = await fetch(`${API}/api/customer/invoices/${b.data.invoice.invoice_id}/document?format=pdf`, { headers: { Authorization: `Bearer ${token}` } });
      note(`invoice ${b.data.invoice.invoice_number} downloads as a PDF`, res.status === 200 && (res.headers.get('content-type') || '').includes('pdf'), `status ${res.status}, ${res.headers.get('content-type')}`);
    }
  }
  note('order billing responses checked', true, invoiceSeen ? 'an invoice PDF was checked' : 'no order has an invoice yet: PDF not checked');

  // ---- Reversible write checks: only with --write, and only against a local host. Everything changed is put back.
  if (process.argv.includes('--write')) {
    const host = new URL(API).hostname;
    if (!(host === 'localhost' || host === '127.0.0.1' || host.endsWith('.test'))) note('--write refused: not a local host', false, host);
    else if (typeof pref.data?.email_enabled === 'boolean') {
      const was = pref.data.email_enabled;
      const flip = await call('PUT', '/api/customer/notification-preferences', { email_enabled: !was });
      const back = await call('PUT', '/api/customer/notification-preferences', { email_enabled: was });
      note('PUT notification-preferences saves and is restored', flip.status === 200 && flip.data?.email_enabled === !was && back.data?.email_enabled === was, `${flip.status}/${back.status}`);
      const made = await call('POST', '/api/customer/shipping-addresses', { label: 'SMOKE TEST (delete me)', recipient_name: 'Smoke Test', contact_number: '09170000000', address_line: '1 Test Street', city: 'Calamba', province: 'Laguna', postal_code: '4027', is_default: false });
      const id = made.data?.shipping_id ?? made.data?.data?.shipping_id;
      note('POST shipping-addresses creates a temporary address', [200, 201].includes(made.status) && !!id, `status ${made.status}${made.data?.errors ? ' ' + JSON.stringify(Object.keys(made.data.errors)) : ''}`);
      if (id) {
        const del = await call('DELETE', `/api/customer/shipping-addresses/${id}`);
        const left = list((await call('GET', '/api/customer/shipping-addresses')).data) ?? [];
        note('DELETE removes the temporary address again', del.status < 300 && !left.some((a) => a.shipping_id === id), `status ${del.status}`);
      }
    }
  }

  const noAuth = await call('GET', '/api/customer/orders', null, false);
  note('orders without a token are refused (401)', noAuth.status === 401, `status ${noAuth.status}`);
  const stranger = await call('GET', '/api/customer/orders/999999999');
  note('a non-existent / foreign order id is refused, not served (403 or 404)', [403, 404].includes(stranger.status), `status ${stranger.status}`);

  if (PROBE) {
    const empty = await call('POST', '/api/customer/orders', {});
    note('POST /api/customer/orders with an empty body is rejected (422) and creates nothing', empty.status === 422 && !!empty.data?.errors, `status ${empty.status}`);
    // The server derives quantity from size_matrix (one matrix for the top, one for the bottom) and checks it before it looks the
    // reference up. A reference id that cannot exist guarantees a 422 even when the quantities pass, so no order can be created.
    let minSeen = null;
    for (const n of [99, 100, 299, 300]) {
      const body = { reference_validation_id: 999999999, delivery_method: 'pickup', size_matrix: JSON.stringify({ top: { M: n }, bottom: { M: n } }) };
      const r = await call('POST', '/api/customer/orders', body);
      const msg = r.data?.errors?.size_matrix?.[0] ?? '';
      const rule = /at least (\d+)/.exec(msg);
      if (rule && minSeen === null) minSeen = Number(rule[1]);
      console.log(`      ${n} tops + ${n} bottoms: ${r.status} ${rule ? `REJECTED for quantity: "${msg}"` : 'quantity accepted (stopped later at the reference lookup)'}`);
      note(`probe ${n} per piece: rejected (422) and no order created`, r.status === 422, `status ${r.status}${r.status < 300 ? '  <-- AN ORDER MAY HAVE BEEN CREATED, check the Orders table' : ''}`);
    }
    console.log(minSeen ? `      Server minimum per piece (from its own message): ${minSeen}` : '      No quantity rejection seen for 99..300: the server may enforce no minimum, or the matrix format differs. Do not assume.');
  } else console.log('      (skipped write probes; add --probe to see the server\'s real minimum quantity)');

  const out = await call('POST', '/api/logout', {});
  note('POST /api/logout', out.status === 200, `status ${out.status}`);
  const after = await call('GET', '/api/user');
  note('the token stops working after logout (401)', after.status === 401, `status ${after.status}`);
} catch (e) { note('script ran to the end', false, e.message); }

const failed = rows.filter((r) => !r.ok).length;
console.log(`\n${rows.length - failed}/${rows.length} passed against ${API}`);
process.exit(failed ? 1 : 0);
