#!/usr/bin/env node
// Customer API smoke test. Zero dependencies (Node 18+). Run it against YOUR local backend with a disposable test customer.
//   VFRB_API=http://localhost:8000 VFRB_EMAIL=testcustomer@example.com VFRB_PASSWORD=... node tools/customer-api-smoke.mjs
// Default mode is read-only (GET requests plus login/logout). Add --probe to also POST deliberately incomplete orders:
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

  for (const [path, label] of [
    ['/api/customer/dashboard', 'dashboard stats'], ['/api/customer/designs', 'saved designs'], ['/api/customer/shipping-addresses', 'shipping addresses'],
    ['/api/customer/notifications/summary', 'notification summary'], ['/api/customer/messages/unread-count', 'unread message count'], ['/api/customer/drafts/latest', 'latest Studio draft'],
  ]) { const r = await call('GET', path); note(`GET ${path} (${label})`, r.status === 200 && r.data !== null, `status ${r.status}`); }

  const orders = await call('GET', '/api/customer/orders');
  const rowsList = list(orders.data);
  note('GET /api/customer/orders returns a list', orders.status === 200 && !!rowsList, `status ${orders.status}, ${rowsList?.length ?? '?'} orders`);
  const first = rowsList?.[0];
  if (first) {
    const missing = has(first, ['order_id', 'status', 'created_at']);
    note('order rows carry the fields the portal reads (order_id, status, created_at)', missing.length === 0, missing.join(', '));
    const d = await call('GET', `/api/customer/orders/${first.order_id}`);
    note(`GET /api/customer/orders/${first.order_id}`, d.status === 200 && d.data?.order_id === first.order_id, `status ${d.status}`);
    const m = await call('GET', `/api/customer/messages/${first.order_id}`);
    note(`GET /api/customer/messages/${first.order_id}`, m.status === 200, `status ${m.status}`);
  } else note('order detail checks', true, 'skipped: this customer has no orders');

  const noAuth = await call('GET', '/api/customer/orders', null, false);
  note('orders without a token are refused (401)', noAuth.status === 401, `status ${noAuth.status}`);
  const stranger = await call('GET', '/api/customer/orders/999999999');
  note('a non-existent / foreign order id is refused, not served (403 or 404)', [403, 404].includes(stranger.status), `status ${stranger.status}`);

  if (PROBE) {
    const empty = await call('POST', '/api/customer/orders', {});
    note('POST /api/customer/orders with an empty body is rejected (422) and creates nothing', empty.status === 422 && !!empty.data?.errors, `status ${empty.status}`);
    for (const q of [99, 100, 299, 300]) {
      const r = await call('POST', '/api/customer/orders', { quantity_ordered: q });
      const msg = r.data?.errors?.quantity_ordered?.[0];
      console.log(`      quantity_ordered=${q}: ${r.status} ${msg ? `quantity error: "${msg}"` : 'no quantity error (accepted as far as validation goes)'}`);
      note(`probe quantity ${q} created no order`, r.status === 422, `status ${r.status}`);
    }
    console.log('      Read the four lines above: the first quantity WITHOUT a quantity error is the server\'s real minimum.');
  } else console.log('      (skipped write probes; add --probe to see the server\'s real minimum quantity)');

  const out = await call('POST', '/api/logout', {});
  note('POST /api/logout', out.status === 200, `status ${out.status}`);
  const after = await call('GET', '/api/user');
  note('the token stops working after logout (401)', after.status === 401, `status ${after.status}`);
} catch (e) { note('script ran to the end', false, e.message); }

const failed = rows.filter((r) => !r.ok).length;
console.log(`\n${rows.length - failed}/${rows.length} passed against ${API}`);
process.exit(failed ? 1 : 0);
