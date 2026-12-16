// Run: node tools/delivery-flow-checks.mjs
// Renders the real MarkDeliveredModal (esbuild + jsdom + react-dom) against a MOCKED axios. No real API is called.
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><body><div id="root"></div></body>', { url: 'http://localhost/', pretendToBeVisual: true });
for (const k of ['window', 'document', 'HTMLElement', 'SVGElement', 'Node', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'Element', 'KeyboardEvent', 'MouseEvent', 'Event', 'HTMLInputElement', 'ResizeObserver', 'CustomEvent', 'DOMRect']) if (dom.window[k] && !(k in globalThis)) globalThis[k] = dom.window[k];
globalThis.window = dom.window; globalThis.document = dom.window.document;
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
dom.window.matchMedia = dom.window.matchMedia ?? (() => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.__axios = { handler: null, calls: [] };
const call = async (method, url, body) => { globalThis.__axios.calls.push({ method, url, body }); return globalThis.__axios.handler(method, url, body); };
globalThis.__axiosApi = { get: (u) => call('get', u), patch: (u, b) => call('patch', u, b), post: (u, b) => call('post', u, b) };

const dir = mkdtempSync(join(tmpdir(), 'dlv-'));
const entry = join(dir, 'entry.tsx');
writeFileSync(entry, `export { MarkDeliveredModal } from ${JSON.stringify(resolve('src/pages/admin/DeliveryTracking.tsx'))};\nexport { createRoot } from 'react-dom/client';\nexport { act } from 'react-dom/test-utils';\nexport { Simulate } from 'react-dom/test-utils';\nexport { createElement } from 'react';`);
const out = join(dir, 'bundle.mjs');
await build({ entryPoints: [entry], bundle: true, format: 'esm', outfile: out, platform: 'browser', logLevel: 'error', nodePaths: [resolve('node_modules')], absWorkingDir: process.cwd(), jsx: 'automatic', loader: { '.css': 'empty', '.glb': 'empty', '.svg': 'empty', '.png': 'empty' }, define: { 'import.meta.env': '{"DEV":false,"PROD":true,"BASE_URL":"/"}' },
  plugins: [{ name: 'axios-mock', setup(b) { b.onResolve({ filter: /^axios$/ }, () => ({ path: 'axios', namespace: 'mock' })); b.onLoad({ filter: /.*/, namespace: 'mock' }, () => ({ contents: 'export default globalThis.__axiosApi;', loader: 'js' })); } }] });
const { MarkDeliveredModal, createRoot, act, Simulate, createElement } = await import(pathToFileURL(out).href);

let n = 0;
const ERR = (status, message, extra = {}) => ({ response: { status, data: { message, ...extra } } });
const calls = (m, re) => globalThis.__axios.calls.filter((c) => c.method === m && re.test(c.url));
const flush = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setTimeout(r, 0)); });
const btn = (re) => [...document.body.querySelectorAll('button')].find((b) => re.test(b.textContent));
const hint = () => document.getElementById('dlv-qty-hint')?.textContent ?? '';

// stale = the row the list cached; detail/order/summary are what the server answers now.
async function open({ pay = false, stale, detail, ready = 50, order = { order: { agreed_total: 1000, transactions: [] } }, patch, onDone = () => {} }) {
  globalThis.__axios.calls = [];
  const state = { ready, patch };
  globalThis.__axios.handler = async (m, url, body) => {
    if (m === 'get' && /\/delivery\/\d+$/.test(url)) return { data: typeof detail === 'function' ? detail() : detail };
    if (m === 'get' && /production-summary/.test(url)) return { data: { ready_for_delivery: state.ready } };
    if (m === 'get' && /\/orders\/\d+$/.test(url)) return { data: order };
    if (m === 'patch') return state.patch(url, body, state);
    if (m === 'post') return { data: {} };
    throw new Error(`unmocked ${m} ${url}`);
  };
  document.body.innerHTML = '<div id="root"></div>';
  const root = createRoot(document.getElementById('root'));
  await act(async () => root.render(createElement(MarkDeliveredModal, { delivery: stale, onClose() {}, onDone, isMobile: false })));
  await flush();
  if (!pay) await act(async () => Simulate.change(document.querySelector('input[type=checkbox]'), { target: { checked: false } }));
  return { root, state };
}
const close = (h) => act(async () => h.root.unmount());
const t = async (name, fn) => { await fn(); n++; console.log('ok', name); };
const ROW = (o = {}) => ({ tracking_id: 9, order_id: 7, delivery_status: 'in_transit', delivery_method: 'delivery', delivery_address: 'Bayanan, Muntinlupa', quantity_ordered: 50, physical_pieces: 50, delivered_qty: 0, ...o });
const setQty = (v) => act(async () => { Simulate.change(document.querySelector('input[type=number]'), { target: { value: String(v) } }); });
const press = (re) => act(async () => { Simulate.click(btn(re)); await flush(); });

await t('100 billed sets / 200 physical pieces shows 0 of 200 pieces with 100-set context', async () => {
  const h = await open({ stale: ROW({ quantity_ordered: 100, physical_pieces: 200 }), detail: ROW({ quantity_ordered: 100, physical_pieces: 200 }), ready: 200 });
  assert.match(hint(), /0 of 200 pieces delivered so far \(100 sets\)/); await close(h);
});
await t('50 / 50 shows 0 of 50 pieces and no set wording', async () => {
  const h = await open({ stale: ROW(), detail: ROW() });
  assert.match(hint(), /0 of 50 pieces delivered so far/); assert.doesNotMatch(hint(), /set/i); await close(h);
});
await t('a stale cached row (100/200) never leaks into the sheet: the fresh detail wins', async () => {
  const h = await open({ stale: ROW({ quantity_ordered: 100, physical_pieces: 200, delivered_qty: 40 }), detail: ROW() });
  assert.match(hint(), /0 of 50 pieces delivered so far/); assert.doesNotMatch(hint(), /200|100|set/); await close(h);
});
await t('detail that omits physical_pieces does not fall back to the stale list value', async () => {
  const { physical_pieces, ...noPhys } = ROW();
  const h = await open({ stale: ROW({ quantity_ordered: 100, physical_pieces: 200 }), detail: noPhys });
  assert.match(hint(), /0 of 50 pieces/); assert.doesNotMatch(hint(), /200|set/); await close(h);
});
await t('the sheet waits for the fresh detail before showing any quantity', async () => {
  globalThis.__axios.calls = []; let release; const gate = new Promise((r) => (release = r));
  globalThis.__axios.handler = async (m, url) => { if (/\/delivery\/\d+$/.test(url)) { await gate; return { data: ROW() }; } return { data: { ready_for_delivery: 50 } }; };
  const root = createRoot(document.getElementById('root') ?? document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(createElement(MarkDeliveredModal, { delivery: ROW({ quantity_ordered: 100, physical_pieces: 200 }), onClose() {}, onDone() {}, isMobile: false })));
  assert.equal(hint(), ''); release(); await flush(); assert.match(hint(), /0 of 50/); await act(async () => root.unmount());
});
const bodyText = () => document.body.textContent;
const STALE = ROW({ quantity_ordered: 100, physical_pieces: 200, delivered_qty: 40 });
await t('a failed detail fetch shows an error with Retry, not the delivery form', async () => {
  const h = await open({ pay: true, stale: STALE, detail: () => { throw ERR(500, 'Server error'); } });
  assert.match(bodyText(), /Could not load this delivery/); assert.ok(btn(/^Retry$/));
  assert.equal(document.getElementById('dlv-qty-hint'), null); assert.equal(document.querySelector('input[type=number]'), null);
  assert.equal(calls('get', /production-summary|\/orders\/\d+$/).length, 0); await close(h);
});
await t('a stale 100/200 list row never appears when the fresh detail request fails', async () => {
  const h = await open({ pay: true, stale: STALE, detail: () => { throw { message: 'Network Error' }; } });
  assert.doesNotMatch(bodyText(), /200|100|sets|40 of|pieces delivered/); await close(h);
});
await t('Retry after a failed fetch loads fresh data and shows the form', async () => {
  let k = 0; const h = await open({ pay: true, stale: STALE, detail: () => { if (k++ === 0) throw ERR(503, 'Unavailable'); return ROW(); } });
  assert.match(bodyText(), /Could not load/); await press(/^Retry$/); await flush();
  assert.match(hint(), /0 of 50 pieces delivered so far/); assert.doesNotMatch(bodyText(), /Could not load|200|sets/);
  assert.equal(calls('get', /\/delivery\/\d+$/).length, 2); await close(h);
});
await t('closing during an outstanding request starts nothing afterwards and logs no error', async () => {
  const errs = []; const orig = console.error; console.error = (...a) => errs.push(a);
  globalThis.__axios.calls = []; let release; const gate = new Promise((r) => (release = r));
  globalThis.__axios.handler = async () => { await gate; return { data: ROW() }; };
  document.body.innerHTML = '<div id="root"></div>'; const root = createRoot(document.getElementById('root'));
  await act(async () => root.render(createElement(MarkDeliveredModal, { delivery: STALE, onClose() {}, onDone() {}, isMobile: false })));
  await act(async () => root.unmount()); release(); await flush();
  console.error = orig;
  assert.equal(calls('get', /production-summary|\/orders\/\d+$/).length, 0); assert.equal(document.getElementById('dlv-qty-hint'), null); assert.deepEqual(errs, []);
});
await t('closing during a failing request leaves no error or form behind', async () => {
  globalThis.__axios.calls = []; let fail; const gate = new Promise((_, r) => (fail = r));
  globalThis.__axios.handler = async () => gate;
  document.body.innerHTML = '<div id="root"></div>'; const root = createRoot(document.getElementById('root'));
  await act(async () => root.render(createElement(MarkDeliveredModal, { delivery: STALE, onClose() {}, onDone() {}, isMobile: false })));
  await act(async () => root.unmount()); fail(ERR(500, 'x')); await flush();
  assert.doesNotMatch(document.body.textContent, /Could not load/);
});
await t('partial delivery sends the shipment quantity, never quantity_ordered, and reports the cumulative total', async () => {
  let done; const h = await open({ stale: ROW(), detail: ROW(), ready: 30, onDone: (u) => (done = u),
    patch: async (u, b) => ({ data: { message: 'Partial', delivery_status: 'preparing', delivered_qty: 30, packed_total: 30 } }) });
  await press(/Deliver 30 pieces/);
  const p = calls('patch', /delivered$/); assert.equal(p.length, 1); assert.equal(p[0].body.delivered_qty, 30);
  assert.ok(!('quantity_ordered' in p[0].body) && !('physical_pieces' in p[0].body)); assert.ok(p[0].body.idempotency_key);
  assert.equal(done.delivered_qty, 30); assert.equal(done.tracking_id, 9); assert.equal(calls('get', /\/delivery\/\d+$/).length, 1); await close(h);
});
await t('a closing delivery refetches the detail because its reply omits the cumulative fields', async () => {
  let done, closed = false;
  const h = await open({ stale: ROW(), ready: 50, onDone: (u) => (done = u), detail: () => (closed ? ROW({ delivery_status: 'delivered', delivered_qty: 50 }) : ROW()),
    patch: async () => { closed = true; return { data: { message: 'Delivered' } }; } });
  await press(/Confirm delivery/);
  assert.equal(calls('get', /\/delivery\/\d+$/).length, 2); assert.equal(done.delivered_qty, 50); assert.equal(done.delivery_status, 'delivered'); await close(h);
});
await t('504 retry reuses the same idempotency key and request body', async () => {
  let k = 0; const h = await open({ stale: ROW(), detail: ROW(), ready: 20, patch: async () => { if (k++ === 0) throw ERR(504, 'Gateway timeout'); return { data: { delivered_qty: 20, delivery_status: 'preparing', packed_total: 20 } }; } });
  await press(/Deliver 20 pieces/); assert.match(document.body.textContent, /cannot be recorded twice/);
  await press(/Deliver 20 pieces/);
  const p = calls('patch', /delivered$/); assert.equal(p.length, 2); assert.equal(p[0].body.idempotency_key, p[1].body.idempotency_key); assert.deepEqual(p[0].body, p[1].body); await close(h);
});
await t('a reply lost after the server saved it is found by the detail check, so no second shipment is sent', async () => {
  let saved = false; const h = await open({ stale: ROW(), detail: () => (saved ? ROW({ delivered_qty: 20 }) : ROW()), ready: 20,
    patch: async () => { saved = true; throw { message: 'Network Error' }; } });
  await press(/Deliver 20 pieces/); assert.equal(calls('patch', /delivered$/).length, 1); await close(h);
});
await t('409 key-reuse conflict starts a new key; 409 lock timeout keeps the same key', async () => {
  let k = 0; let h = await open({ stale: ROW(), detail: ROW(), ready: 20, patch: async () => { if (k++ === 0) throw ERR(409, 'This idempotency_key was already used for a different delivery request. Use a new key for a new delivery.'); return { data: { delivered_qty: 20 } }; } });
  await press(/Deliver 20 pieces/); await press(/Deliver 20 pieces/);
  let p = calls('patch', /delivered$/); assert.notEqual(p[0].body.idempotency_key, p[1].body.idempotency_key); await close(h);
  k = 0; h = await open({ stale: ROW(), detail: ROW(), ready: 20, patch: async () => { if (k++ === 0) throw ERR(409, 'This delivery is being updated. Try again in a moment.'); return { data: { delivered_qty: 20 } }; } });
  await press(/Deliver 20 pieces/); await press(/Deliver 20 pieces/);
  p = calls('patch', /delivered$/); assert.equal(p[0].body.idempotency_key, p[1].body.idempotency_key); assert.deepEqual(p[0].body, p[1].body); await close(h);
});
await t('422 refreshes the ready quantity and the corrected request gets a new key', async () => {
  let k = 0; const h = await open({ stale: ROW(), detail: ROW(), ready: 30, patch: async (u, b, s) => { if (k++ === 0) { s.ready = 10; throw ERR(422, 'Only 10 packed pieces can be delivered now', { remaining: 10 }); } return { data: { delivered_qty: 10 } }; } });
  await press(/Deliver 30 pieces/);
  assert.equal(calls('get', /production-summary/).length, 2); assert.equal(document.querySelector('input[type=number]').value, '10');
  await press(/Deliver 10 pieces/);
  const p = calls('patch', /delivered$/); assert.equal(p[1].body.delivered_qty, 10); assert.notEqual(p[0].body.idempotency_key, p[1].body.idempotency_key); await close(h);
});
await t('payment stays available after a partial delivery: the controls are enabled and the request is sent', async () => {
  const h = await open({ pay: true, stale: ROW(), detail: ROW(), ready: 20, patch: async () => ({ data: { delivered_qty: 20, delivery_status: 'for_delivery', packed_total: 20 } }) });
  assert.match(document.body.textContent, /Full balance to record/);
  assert.ok(!btn(/^BDO$/).disabled); await act(async () => Simulate.click(btn(/^BDO$/)));
  await act(async () => Simulate.change([...document.querySelectorAll('input[type=checkbox]')].pop(), { target: { checked: true } }));
  await press(/Deliver 20 pieces/);
  const pay = calls('post', /transactions$/); assert.equal(pay.length, 1); assert.equal(pay[0].body.payment_method, 'bank_transfer'); assert.equal(pay[0].body.payment_terms, 'full_payment'); assert.equal(pay[0].body.amount_paid, 1000); await close(h);
});

console.log(`\n${n} delivery flow checks passed (mocked axios, no real API)`);
process.exit(0);
