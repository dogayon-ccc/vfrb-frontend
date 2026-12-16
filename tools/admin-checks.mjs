// Run: node --experimental-strip-types tools/admin-checks.mjs
// Admin QC entry rules, idempotency key handling, exact-balance payment rules, stage order (pure logic + source guards).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parsePieceList, checkQcEntry, qcErrorText, tagFor } from '../src/utils/qcEntry.ts';
import { keepKeyAfterError, isDuplicateSave } from '../src/utils/submitKey.ts';
import { outstandingBalance, canRecordPayment, PAYMENT_BANKS } from '../src/utils/paymentBalance.ts';
import { STAGES } from '../src/utils/jobAccess.ts';
import { GUIDES, guideFor, guideKey } from '../src/components/admin/guides.ts';
import { buildReceipt, sizeLines, receiptNo } from '../src/utils/deliveryReceipt.ts';
import { deliveryProgress, physicalTotal, freshDelivery } from '../src/utils/deliveryQty.ts';
import { intentKey, keepDeliveryKey, deliveryLanded } from '../src/utils/deliveryKey.ts';
import { pageSlice } from '../src/utils/pageSlice.ts';
import { fmtQty, fmtDay, fmtTerms } from '../src/utils/format.ts';
import { mergeCompany } from '../src/utils/companyProfile.ts';

let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const NO_GRP = { component: '', size_label: '' };
const fail = (no, extra = {}) => ({ piece_no: String(no), defect_code: 'stitching', notes: '', component: '', size_label: '', ...extra });
const run = (o = {}) => checkQcEntry({ passedText: '', required: 100, fails: [], grp: NO_GRP, byNo: new Map(), checksFailed: false, ...o });
const has = (r, re) => r.problems.some((p) => re.test(p));

// ---- QC tagging rule: all-or-none per submission
t('no tags on any piece is valid and sends no tags', () => {
  const r = run({ passedText: '1-3', fails: [fail(4)] });
  assert.deepEqual(r.problems, []); assert.equal(r.rows, 4);
  assert.ok(r.pieces.every((p) => !('component' in p) && !('size_label' in p)));
});
t('component + size on every piece is valid', () => {
  const r = run({ passedText: '1-2', fails: [fail(3, { component: 'Top', size_label: 'M' })], grp: { component: 'Top', size_label: 'M' } });
  assert.deepEqual(r.problems, []);
  assert.ok(r.pieces.every((p) => p.component === 'Top' && p.size_label === 'M'));
});
t('a failed piece with component but no size is blocked', () => {
  const r = run({ passedText: '1', fails: [fail(2, { component: 'Top' })], grp: { component: 'Top', size_label: 'M' } });
  assert.ok(has(r, /choose a size for Top/));
});
t('a failed piece with size but no component is blocked', () => {
  const r = run({ fails: [fail(2, { size_label: 'M' })] });
  assert.ok(has(r, /choose a component for size M/));
});
t('a rework piece tagged in history plus an untagged new piece: blocked, never stripped', () => {
  const byNo = new Map([[2, { piece_no: 2, component: 'Top', size_label: 'M', current_result: 'fail' }]]);
  const r = run({ passedText: '1', fails: [fail(2)], byNo, grp: NO_GRP });
  assert.equal(r.halfTagged, true); assert.ok(has(r, /every piece in this entry, or on none/));
  assert.equal(r.pieces.find((p) => p.piece_no === 2).component, 'Top');
});
t('some pieces tagged, others untagged: blocked', () => {
  const byNo = new Map([[5, { piece_no: 5, component: 'Pants', size_label: 'L', current_result: 'fail' }]]);
  const r = run({ passedText: '5, 6', byNo });
  assert.equal(r.halfTagged, true);
});
t('passed pieces with only a component chosen: blocked', () => {
  assert.ok(has(run({ passedText: '1', grp: { component: 'Top', size_label: '' } }), /both component and size for the passed pieces/));
  assert.ok(has(run({ passedText: '1', grp: { component: '', size_label: 'M' } }), /both component and size for the passed pieces/));
});
t('failed pieces inherit the passed pieces tag by default', () => {
  const r = run({ passedText: '1-2', fails: [fail(3)], grp: { component: 'Top', size_label: 'M' } });
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.pieces.find((p) => p.piece_no === 3), { piece_no: 3, result: 'fail', defect_code: 'stitching', notes: null, component: 'Top', size_label: 'M' });
});
t('a failed piece own tag overrides the default when complete', () => {
  const r = run({ passedText: '1', fails: [fail(2, { component: 'Pants', size_label: 'L' })], grp: { component: 'Top', size_label: 'M' } });
  assert.deepEqual(r.problems, []);
  assert.equal(r.pieces.find((p) => p.piece_no === 2).component, 'Pants');
});
t('history tag on a rework piece is kept and cannot be changed', () => {
  const byNo = new Map([[2, { piece_no: 2, component: 'Top', size_label: 'S', current_result: 'fail' }]]);
  assert.deepEqual(tagFor(byNo.get(2), 'Pants', 'L'), { component: 'Top', size_label: 'S' });
  const r = run({ passedText: '2', byNo, grp: { component: 'Top', size_label: 'S' } });
  assert.deepEqual(r.problems, []); assert.equal(r.pieces[0].size_label, 'S');
});
t('a piece that already passed is locked', () => {
  const byNo = new Map([[7, { piece_no: 7, current_result: 'pass' }]]);
  assert.ok(has(run({ passedText: '7', byNo }), /Piece 7 already passed and is final/));
  assert.ok(has(run({ fails: [fail(7)], byNo }), /Piece 7 already passed and is final/));
});
t('a failed batch check needs a failed piece', () => assert.ok(has(run({ passedText: '1-5', checksFailed: true }), /needs at least one failed piece/)));
t('a piece cannot be both passed and failed; duplicate failed rows are caught', () => {
  assert.ok(has(run({ passedText: '3', fails: [fail(3)] }), /both passed and failed/));
  assert.ok(has(run({ fails: [fail(3), fail(3)] }), /listed twice/));
});
t('a bad piece list is reported even when no rows are valid yet', () => {
  const r = run({ passedText: '1-abc' });
  assert.equal(r.rows, 0); assert.ok(has(r, /not a piece number/));
});
t('realistic size: 500 pieces in one entry; 501 is refused', () => {
  const big = run({ passedText: '1-500', required: 500 });
  assert.equal(big.rows, 500); assert.deepEqual(big.problems, []);
  assert.match(parsePieceList('1-501', 0).error, /at most 500/);
  assert.match(parsePieceList('1-101', 100).error, /above the 100 pieces/);
});
t('every submitted piece is a physical piece row (no sampling)', () => {
  const r = run({ passedText: '1-95', fails: [1, 2, 3, 4, 5].map((i) => fail(95 + i)), required: 100 });
  assert.equal(r.pieces.length, 100);
});

// ---- 403 / 422 text
t('403 shows the server message; fallback names the QC station', () => {
  assert.equal(qcErrorText({ response: { status: 403, data: { message: 'Sewing staff cannot post QC.' } } }, 'x'), 'Sewing staff cannot post QC.');
  assert.match(qcErrorText({ response: { status: 403, data: {} } }, 'x'), /QC station/);
});
t('422 shows the server field messages, not a generic line', () => {
  const e = { response: { status: 422, data: { message: 'The given data was invalid.', errors: { 'pieces.0.size_label': ['Size is required when component is set.'], 'pieces.1.component': ['Component is required when size is set.'] } } } };
  const s = qcErrorText(e, 'Failed to submit QC result.');
  assert.match(s, /Size is required/); assert.match(s, /Component is required/);
  assert.equal(qcErrorText({ response: { status: 500, data: {} } }, 'Failed to submit QC result.'), 'Failed to submit QC result.');
});

// ---- Daily Output Log idempotency
t('the key is kept when the server may have saved the entry', () => {
  for (const status of [500, 502, 503, 504, 408, 429]) assert.equal(keepKeyAfterError({ response: { status } }), true, String(status));
  assert.equal(keepKeyAfterError({ message: 'Network Error' }), true);
});
t('the key is dropped on a definite refusal', () => {
  for (const status of [400, 401, 403, 404, 409, 422]) assert.equal(keepKeyAfterError({ response: { status } }), false, String(status));
});
t('only 409 with duplicate:true is "Already saved"', () => {
  assert.equal(isDuplicateSave({ response: { status: 409, data: { duplicate: true } } }), true);
  assert.equal(isDuplicateSave({ response: { status: 409, data: { message: 'Locked' } } }), false);
  assert.equal(isDuplicateSave({ response: { status: 422, data: { duplicate: true } } }), false);
  assert.equal(isDuplicateSave({}), false);
});
t('Output Log source reuses one key per logical attempt', () => {
  const s = src('src/pages/admin/DailyOutputLog.tsx');
  assert.match(s, /attemptKey\.current \?\?= newKey\(\)/);
  assert.match(s, /if \(!keepKeyAfterError\(e\)\) attemptKey\.current = null/);
  assert.match(s, /if \(isDuplicateSave\(e\)\)/);
  assert.doesNotMatch(s, /if \(e\.response\) attemptKey\.current = null/);
});

// ---- Payment: exact full balance, BDO / Metrobank only, receipt checked
t('banks are exactly BDO and Metrobank', () => assert.deepEqual([...PAYMENT_BANKS], ['BDO', 'Metrobank']));
t('balance states: loading, no total, due, settled', () => {
  assert.equal(outstandingBalance(null).state, 'loading');
  assert.equal(outstandingBalance({ agreed_total: null, transactions: [] }).state, 'no_total');
  assert.equal(outstandingBalance({ agreed_total: 0 }).state, 'no_total');
  const due = outstandingBalance({ agreed_total: 50000, transactions: [] });
  assert.deepEqual([due.state, due.balance, due.amount], ['due', 50000, '50000.00']);
  const done = outstandingBalance({ agreed_total: 50000, transactions: [{ amount_total: 50000, amount_paid: 50000 }] });
  assert.deepEqual([done.state, done.balance, done.amount], ['settled', 0, '']);
});
t('balance uses the transaction total and survives float noise', () => {
  assert.equal(outstandingBalance({ agreed_total: 999, transactions: [{ amount_total: 1000.3, amount_paid: 0.1 }] }).balance, 1000.2);
  assert.equal(outstandingBalance({ agreed_total: 0.3, transactions: [{ amount_total: 0.3, amount_paid: 0.1 }] }).balance, 0.2);
});
t('payment needs a due balance, an approved bank, and a checked receipt', () => {
  const due = outstandingBalance({ agreed_total: 100 });
  assert.equal(canRecordPayment(due, 'BDO', true), true);
  assert.equal(canRecordPayment(due, 'Metrobank', true), true);
  assert.equal(canRecordPayment(due, 'BDO', false), false);
  for (const b of ['', 'GCash', 'Cash', 'Maya', 'bdo']) assert.equal(canRecordPayment(due, b, true), false, b);
  assert.equal(canRecordPayment(outstandingBalance({ agreed_total: 100, transactions: [{ amount_total: 100, amount_paid: 100 }] }), 'BDO', true), false);
  assert.equal(canRecordPayment(outstandingBalance(null), 'BDO', true), false);
});
t('delivery sheet and sales modal never take a typed amount or offer other methods', () => {
  const d = src('src/pages/admin/DeliveryTracking.tsx'); const sale = src('src/pages/admin/SalesTransactions.tsx');
  assert.doesNotMatch(d, /amountPaid|setAmountPaid/);
  assert.match(d, /amount_paid: bal\.balance/); assert.match(d, /payment_method: 'bank_transfer'/);
  assert.match(sale, /amount_paid: balance, payment_method: 'bank_transfer'/); assert.match(sale, /readOnly aria-readonly/);
  for (const s of [d, sale]) { assert.doesNotMatch(s, /<option[^>]*>\s*(Cash|GCash)/i); assert.match(s, /bank receipt/); }
});

t('tutorials state 100% inspection, bank-only full payment, receipt check, role limit', () => {
  const h = src('src/components/admin/guides.ts');
  assert.match(h, /no sampling/); assert.match(h, /Only QC staff or a manager can save QC/);
  assert.match(h, /BDO or Metrobank/); assert.match(h, /no down payment, partial payment, cash, GCash or e-wallet/);
  assert.match(h, /bank receipt/);
});
t('help is a "?" button, closed by default, and not a page banner', () => {
  const how = src('src/components/admin/HowTo.tsx');
  assert.match(how, /useState\(false\)/); assert.match(how, /aria-expanded=\{open\}/); assert.match(how, /Escape/);
  assert.doesNotMatch(how, /localStorage/);
  for (const f of ['src/pages/admin/DailyOutputLog.tsx', 'src/pages/admin/SalesTransactions.tsx']) assert.doesNotMatch(src(f), /<HowTo/);
  assert.match(src('src/components/admin/AdminUI.tsx'), /titleAddon=\{<PageGuide \/>\}/);
  assert.doesNotMatch(src('src/layouts/AdminLayout.tsx'), /HowTo|guideFor/);
  for (const f of ['Dashboard', 'SetReview']) assert.match(src(`src/pages/admin/${f}.tsx`), /titleAddon=\{<PageGuide \/>\}/);
  assert.match(src('src/pages/admin/OrderDetail.tsx'), /<PageGuide \/>/);
  assert.match(src('src/pages/admin/UserManagement.tsx'), /<PageGuide k="users" \/>/);
});
t('every admin route in the sidebar and quick-add has a guide', () => {
  const nav = src('src/layouts/adminNav.ts');
  const routes = [...nav.matchAll(/to:\s*'(\/admin[^']*)'/g)].map((m) => m[1]);
  assert.ok(routes.length >= 20, `found ${routes.length} routes`);
  for (const r of routes) assert.ok(guideFor(r), `no guide for ${r}`);
  assert.equal(guideKey('/admin/orders/1573'), 'order-detail'); assert.equal(guideKey('/admin/production/9'), 'production-detail');
  assert.equal(guideKey('/admin/designs/showcase-queue'), 'showcase'); assert.equal(guideKey('/admin'), 'dashboard');
  for (const k of Object.keys(GUIDES)) assert.ok(GUIDES[k].steps.length >= 2 && GUIDES[k].title, k);
});
t('confirming a pending order is blocked until a promised date exists', () => {
  const o = src('src/pages/admin/OrderDetail.tsx');
  assert.match(o, /const noDate = !order\.promised_date/); assert.match(o, /disabled=\{busy \|\| noDate\}/);
});

t('Orders and Delivery can be searched by the client PO reference', () => {
  assert.match(src('src/pages/admin/Orders.tsx'), /o\.po_reference\?\.toLowerCase\(\)\.includes\(q\)/);
  assert.match(src('src/pages/admin/DeliveryTracking.tsx'), /d\.po_reference\?\.toLowerCase\(\)\.includes\(q\)/);
});

// ---- Delivery receipt, order picker, messages
const DELIV = { tracking_id: 52, order_id: 7, quantity_ordered: 100, delivered_qty: 0, garment_type: 'Scrub Set', color: 'Royal Blue', po_reference: 'WHA0153', customer_name: 'Test School', delivery_address: ' Bayanan, Muntinlupa ', actual_delivery_date: '2026-12-10' };
t('receipt number is the zero-padded tracking id; date prefers the actual delivery date', () => {
  assert.equal(receiptNo(52), '00052');
  const r = buildReceipt(DELIV);
  assert.equal(r.no, '00052'); assert.equal(r.po, 'WHA0153'); assert.equal(r.address, 'Bayanan, Muntinlupa');
  assert.equal(r.date.toISOString().slice(0, 10), '2026-12-10');
  assert.equal(buildReceipt({ ...DELIV, actual_delivery_date: null, expected_delivery_date: '2026-12-20' }).date.toISOString().slice(0, 10), '2026-12-20');
  const today = new Date('2026-12-11T00:00:00Z');
  assert.equal(buildReceipt({ ...DELIV, actual_delivery_date: null }, null, today).date, today);
});
t('quantity is what was delivered, else what is ordered; partial is flagged', () => {
  assert.equal(buildReceipt(DELIV).qty, 100); assert.equal(buildReceipt(DELIV).partial, null);
  const p = buildReceipt({ ...DELIV, delivered_qty: 40 });
  assert.equal(p.qty, 40); assert.deepEqual(p.partial, { delivered: 40, ordered: 100 });
  assert.equal(buildReceipt({ ...DELIV, delivered_qty: 100 }).partial, null);
});
t('size lines appear only when the saved breakdown adds up to this delivery', () => {
  const bd = { Top: { M: 20, XS: 10, S: 20 }, Pants: { XS: 10, S: 20, M: 20 } };
  const lines = sizeLines(bd, 100);
  assert.deepEqual(lines[0].cells.map((c) => c.size), ['XS', 'S', 'M']);
  assert.equal(sizeLines(bd, 40), null); assert.equal(sizeLines(null, 100), null); assert.equal(sizeLines({}, 0), null);
  assert.equal(buildReceipt({ ...DELIV, delivered_qty: 40 }, bd).sizes, null);
  assert.ok(buildReceipt(DELIV, bd).sizes);
});
t('receipt sheet carries no prices and prints two labelled copies', () => {
  const s = src('src/components/admin/DeliveryReceipt.tsx');
  assert.doesNotMatch(s, /amount|price|total|balance/i);
  assert.match(s, /'Customer copy', 'VFRB copy'/); assert.match(s, /window\.print\(\)/);
  assert.match(src('src/styles/admin.css'), /body\.dr-printing>\*:not\(\.dr-portal\)\{display:none!important\}/);
  assert.match(src('src/styles/admin.css'), /\.dr-portal,\.dr-portal \*\{visibility:visible!important\}/);
  assert.match(src('src/styles/admin.css'), /html,body\{height:auto!important;overflow:visible!important\}/);
  assert.match(src('src/pages/admin/DeliveryTracking.tsx'), /type: 'receipt'/);
});
t('invoice uses the order picker; messages hide cancelled orders until asked', () => {
  const inv = src('src/pages/admin/Invoice.tsx');
  assert.match(inv, /<OrderPicker/); assert.doesNotMatch(inv, /type="number"/);
  const pick = src('src/components/admin/OrderPicker.tsx');
  assert.match(pick, /role="combobox"/); assert.match(pick, /role="listbox"/); assert.match(pick, /status !== 'cancelled'/);
  const m = src('src/pages/admin/Messages.tsx');
  assert.match(m, /useState\(false\);\n  const \[showCancelled|const \[showCancelled, setShowCancelled\] = useState\(false\)/);
  assert.match(m, /showCancelled \|\| t\.status !== 'cancelled'/);
});

// ---- Pagination and page help
t('pageSlice returns from-to of total and clamps the page', () => {
  const items = Array.from({ length: 70 }, (_, i) => i + 1);
  const p1 = pageSlice(items, 1); assert.deepEqual([p1.rows.length, p1.from, p1.to, p1.total, p1.pages], [25, 1, 25, 70, 3]);
  const p3 = pageSlice(items, 3); assert.deepEqual([p3.rows.length, p3.from, p3.to], [20, 51, 70]);
  assert.equal(pageSlice(items, 9).page, 3); assert.equal(pageSlice(items, 0).page, 1); assert.equal(pageSlice(items, NaN).page, 1);
  const none = pageSlice([], 4); assert.deepEqual([none.rows.length, none.from, none.to, none.pages, none.page], [0, 0, 0, 1, 1]);
});
t('long admin lists share one pager; page help sits in each page header', () => {
  for (const f of ['Orders', 'ProductionList', 'DeliveryTracking', 'SalesTransactions', 'Materials']) {
    const s = src(`src/pages/admin/${f}.tsx`);
    assert.match(s, /<ListPager paged=\{paged\}/, f); assert.match(s, /usePaged\(filtered/, f); assert.doesNotMatch(s, /filtered\.map\(/, f);
  }
  assert.doesNotMatch(src('src/pages/admin/PhysicalCount.tsx'), /Variance over 5% is flagged for manager review\. Reconciling/);
  assert.match(src('src/components/ui/PageHeader.tsx'), /\{titleAddon\}/);
  assert.match(src('src/styles/admin.css'), /\.vc-card \.vc-table\{margin-top:auto/);
});

// ---- Screenshot review fixes
t('quantities, dates and supplier terms are shown readably', () => {
  assert.equal(fmtQty('10.0000'), '10'); assert.equal(fmtQty('1500.5'), '1,500.5'); assert.equal(fmtQty(null), ''); assert.equal(fmtQty('abc'), 'abc');
  assert.equal(fmtDay('2026-11-16'), 'Nov 16, 2026'); assert.equal(fmtDay(null, 'ASAP'), 'ASAP'); assert.equal(fmtDay('nope'), '—');
  assert.equal(fmtTerms('net_30'), 'Net 30'); assert.equal(fmtTerms('cash'), 'Cash'); assert.equal(fmtTerms('Net 30'), 'Net 30'); assert.equal(fmtTerms(''), '');
});
t('company settings win when filled in; blanks keep the defaults', () => {
  const d = { name: 'VFRB Enterprise', tagline: 'Custom Uniforms', address: 'Old address' };
  assert.deepEqual(mergeCompany(d, null), { name: 'VFRB Enterprise', tagline: 'Custom Uniforms', address: 'Old address', phone: '', email: '' });
  const m = mergeCompany(d, { company_name: ' VFRB ', address: '31 San Guillermo St.', contact_number: '0917', contact_email: '', logo_url: null });
  assert.deepEqual([m.name, m.address, m.phone, m.email], ['VFRB', '31 San Guillermo St.', '0917', '']);
});
t('guide panel is portaled, pages are named like the sidebar, and screenshot defects stay fixed', () => {
  const how = src('src/components/admin/HowTo.tsx');
  assert.match(how, /createPortal\(/); assert.match(how, /document\.body/);
  assert.doesNotMatch(src('src/styles/admin.css'), /\.adm-help-panel\{position:absolute/);
  assert.doesNotMatch(src('src/components/admin/guides.ts'), /\['\d\. /);
  assert.match(src('src/layouts/adminNav.ts'), /label:'QC History'/); assert.match(src('src/pages/admin/SetReview.tsx'), /<PageHeader title="Set Review"/);
  assert.match(src('src/pages/admin/Messages.tsx'), /data\.find\(\(t\) => t\.status !== 'cancelled'\)/);
  assert.match(src('src/pages/admin/DeliveryTracking.tsx'), /hasAddr && <th/);
  assert.doesNotMatch(src('src/pages/admin/Materials.tsx'), /<Banner/);
  assert.match(src('src/components/ui/Badge.tsx'), /whiteSpace: 'nowrap'/);
  for (const f of ['Invoice', 'ActivityLog']) assert.match(src(`src/pages/admin/${f}.tsx`), /<PageHeader title="/);
  assert.match(src('src/pages/admin/Invoice.tsx'), /useCompany\(\)/); assert.match(src('src/components/admin/DeliveryReceipt.tsx'), /useCompany\(\)/);
});

t('inventory and QC history use the shared pager, and admin tables no longer scroll inside a box', () => {
  const inv = src('src/pages/admin/Inventory.tsx');
  assert.match(inv, /<ListPager paged=\{pagedStock\}/); assert.match(inv, /<ListPager paged=\{pagedLogs\}/);
  assert.match(inv, /const stockRows = counting \? filtered : pagedStock\.rows/); assert.doesNotMatch(inv, /logs\.slice\(0,30\)/);
  const qc = src('src/pages/admin/QCChecklist.tsx');
  assert.match(qc, /<Pagination always page=\{page\}/); assert.doesNotMatch(qc, /Load more/); assert.match(qc, /setRows\(r\.data\.data\)/);
  const css = src('src/styles/admin.css');
  assert.match(css, /\.adm-shell \.ui-table-scroll\{max-height:var\(--ui-table-max,none\)\}/); assert.match(css, /\.adm-sheet-foot\{[^}]*box-shadow/);
});

// ---- Stage order
t('stage order is Pattern, Cutting, Segregation, Sewing, QC, Pressing, Packing', () => {
  const want = ['pattern', 'cutting', 'segregation', 'sewing', 'qc', 'pressing', 'packing'];
  assert.deepEqual(STAGES, want);
  const listIn = (file, re) => [...src(file).match(re)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.deepEqual(listIn('src/pages/admin/OrderDetail.tsx', /const STAGES = \[([^\]]*)\]/), want);
  assert.deepEqual(listIn('src/pages/admin/ProductionList.tsx', /const ALL_STAGES = \[([^\]]*)\]/), want);
  assert.deepEqual(listIn('src/components/customer/kit.tsx', /IN_PRODUCTION = \['in_production', ([^\]]*)\]/), want);
  const tabs = src('src/pages/admin/Orders.tsx');
  assert.ok(tabs.indexOf("cutting:'Cutting'") < tabs.indexOf("segregation:'Segregation'"));
  const site = src('src/components/site/content.ts');
  assert.ok(site.indexOf("['Cutting'") < site.indexOf("['Segregation'"));
});


// ---- Delivery quantity (billed sets vs physical pieces) and idempotency keys
t('physical pieces drive progress; set wording only when sets differ from pieces', () => {
  assert.equal(physicalTotal({ quantity_ordered: 100, physical_pieces: 200 }), 200);
  assert.equal(deliveryProgress({ quantity_ordered: 100, physical_pieces: 200, delivered_qty: 0 }).setsDiffer, true);
  const single = deliveryProgress({ quantity_ordered: 50, physical_pieces: 50, delivered_qty: 0 }, 20);
  assert.equal(single.total, 50); assert.equal(single.setsDiffer, false); assert.equal(single.isPartial, true);
  assert.equal(physicalTotal({ quantity_ordered: 50 }), 50);
});
t('freshDelivery drops quantity fields the detail omits instead of keeping stale list values', () => {
  const r = freshDelivery({ tracking_id: 9, quantity_ordered: 100, physical_pieces: 200, delivered_qty: 40 }, { tracking_id: 9, quantity_ordered: 50 });
  assert.equal(r.physical_pieces, undefined); assert.equal(r.delivered_qty, 0); assert.equal(physicalTotal(r), 50);
});
t('same body keeps one idempotency key; a changed body gets a new one', () => {
  const a = intentKey(null, { delivered_qty: 5, notes: '' }); const b = intentKey(a.store, { notes: '', delivered_qty: 5 }); const c = intentKey(b.store, { delivered_qty: 6, notes: '' });
  assert.equal(a.key, b.key); assert.notEqual(a.key, c.key);
});
t('key is kept for no reply, 5xx and the lock-timeout 409, dropped for key-reuse 409 and 422', () => {
  assert.equal(keepDeliveryKey({}), true); assert.equal(keepDeliveryKey({ response: { status: 504 } }), true);
  assert.equal(keepDeliveryKey({ response: { status: 409, data: { message: 'This delivery is being updated. Try again in a moment.' } } }), true);
  assert.equal(keepDeliveryKey({ response: { status: 409, data: { message: 'This idempotency_key was already used for a different delivery request.' } } }), false);
  assert.equal(keepDeliveryKey({ response: { status: 422 } }), false);
});
t('deliveryLanded recognises a shipment the server already holds', () => {
  assert.equal(deliveryLanded('delivered', { delivered_qty: 0 }, 20, { delivered_qty: 20, delivery_status: 'in_transit' }), true);
  assert.equal(deliveryLanded('delivered', { delivered_qty: 0 }, 20, { delivered_qty: 0, delivery_status: 'in_transit' }), false);
});
t('delivery PATCH bodies carry no billed quantity and payment is not hidden by partial delivery', () => {
  const d = src('src/pages/admin/DeliveryTracking.tsx');
  assert.doesNotMatch(d, /quantity_ordered\s*:/); assert.doesNotMatch(d, /payNow\s*=[^\n]*isPartial/);
});
console.log(`\n${n} admin checks passed`);
