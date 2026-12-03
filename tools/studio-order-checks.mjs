import { fileURLToPath as __f2p } from 'node:url';
// Design Studio order contract: one parent order for a set or a dress, multipart fields, previews, error handling, duplicate guard,
// and the uploaded-reference path left untouched. No network: a fake post stands in for POST /api/customer/orders.
// Optional: if the backend repo (vfrb-capstone) sits next to this one, every Studio garment name is compared with the server's lists.
// Run: node tools/studio-order-checks.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createServer } from 'vite';
const root = __f2p(new URL('../', import.meta.url));
const server = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const [S, R, G, U] = [
  await server.ssrLoadModule('/src/pages/client/order-wizard/studioSetOrder.ts'),
  await server.ssrLoadModule('/src/pages/client/order-wizard/setOrder.ts'),
  await server.ssrLoadModule('/src/pages/client/design-studio/garmentCatalog.ts'),
  await server.ssrLoadModule('/src/pages/client/design-studio/uniformSet.ts'),
];
await server.close();
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : (fail++, console.log('FAIL', name)); };
const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const form = (n, extra = {}) => ({ sizes: n ? { M: n } : {}, sizing_type: 'standard', color: 'Navy Blue', client_design_notes: 'Studio notes.', extra_notes: '', fabric_type: 'TC', delivery_method: 'vfrb_deliver', delivery_address: 'Calamba, Laguna', deadline: '2026-12-20', po_reference: 'PO-77', special_notes: 'Rush if possible', ...extra });
const cfg = (garment, extra = {}) => ({ garment, colors: { body: '#1B2A4A' }, previewPng: PNG, uniformSet: { id: 'forged-set-id', role: 'top' }, ...extra });
const piece = (slot, garment, n, extra = {}) => ({ slot, garment, cfg: cfg(garment), form: form(n, extra), previewPng: PNG });
const SET = [piece('top', 'Blazer', 100), piece('bottom', 'Pants', 100)];
const DRESS = [piece('full', 'Dress', 100)];
const entries = fd => [...fd.entries()];
const names = fd => entries(fd).map(([k]) => k);

// ── Set payload ───────────────────────────────────────────────────────────────────────────────────────────────
const setFd = await S.toFormData(S.buildStudioOrder(SET, 'Navy Blue'));
const setJson = JSON.parse(setFd.get('studio_set'));
t('set: studio_set carries exactly top and bottom, each with its garment and studio_config', JSON.stringify(Object.keys(setJson.pieces)) === '["top","bottom"]' && setJson.pieces.top.garment === 'Blazer' && setJson.pieces.bottom.garment === 'Pants' && typeof setJson.pieces.top.studio_config === 'object');
t('set: the render and the old uniformSet link never ride inside studio_config', !JSON.stringify(setJson).includes('previewPng') && !JSON.stringify(setJson).includes('uniformSet') && !JSON.stringify(setJson).includes('forged-set-id'));
t('set: size_matrix has separate top and bottom distributions', JSON.stringify(JSON.parse(setFd.get('size_matrix'))) === '{"top":{"M":100},"bottom":{"M":100}}');
t('set: quantity_ordered is the sets count (top total), not tops plus bottoms', setFd.get('quantity_ordered') === '100');
t('set: delivery method, date, PO, notes and fabric preference are kept', setFd.get('delivery_method') === 'vfrb_deliver' && setFd.get('delivery_address') === 'Calamba, Laguna' && setFd.get('preferred_date') === '2026-12-20' && setFd.get('po_reference') === 'PO-77' && setFd.get('special_notes') === 'Rush if possible' && setFd.get('fabric_type') === 'TC');
t('set: never sends a reference id, a reference file, or the old per-piece fields', !names(setFd).some(k => /reference_validation_id|design_ref_file|uniformSet|garment_type|sizing_type/.test(k)));
t('set: design notes name each piece', /Top: Studio notes\./.test(setFd.get('client_design_notes')) && /Bottom: Studio notes\./.test(setFd.get('client_design_notes')));

// ── Dress payload ─────────────────────────────────────────────────────────────────────────────────────────────
const dressFd = await S.toFormData(S.buildStudioOrder(DRESS, 'Navy Blue'));
t('dress: studio_set has one full garment and no forced pair', JSON.stringify(Object.keys(JSON.parse(dressFd.get('studio_set')).pieces)) === '["full"]' && JSON.parse(dressFd.get('studio_set')).pieces.full.garment === 'Dress');
t('dress: size_matrix has only full', dressFd.get('size_matrix') === '{"full":{"M":100}}');
t('dress: a one-piece order is not a set and a lone top is not orderable', S.orderKind(DRESS) === 'full' && S.orderKind(SET) === 'set' && S.orderKind([piece('top', 'Polo Shirt', 100)]) === 'incomplete' && S.orderKind([piece(null, 'Polo Shirt', 100)]) === 'incomplete');
t('dress: a dress next to a top is never sent as a pair (it is not orderable as one)', S.orderKind([piece('top', 'Blazer', 100), piece('full', 'Dress', 100)]) === 'incomplete' && S.checkStudioOrder([piece('top', 'Blazer', 100), piece('full', 'Dress', 100)]).length > 0);

// ── Matrices and rules mirrored from the server ──────────────────────────────────────────────────────────────
const mixed = [piece('top', 'Blazer', 0, { sizes: { S: 40, M: 60 } }), piece('bottom', 'Pants', 0, { sizes: { M: 70, XL: 30 } })];
t('matrices: each piece keeps its own sizes, only sizes with pieces', JSON.stringify(S.sizeMatrix(mixed)) === '{"top":{"S":40,"M":60},"bottom":{"M":70,"XL":30}}');
t('rules: 99 pieces is refused before sending', S.checkStudioOrder([piece('top', 'Blazer', 99), piece('bottom', 'Pants', 99)]).some(m => /minimum 100/.test(m)));
t('rules: tops and bottoms must match', S.checkStudioOrder([piece('top', 'Blazer', 100), piece('bottom', 'Pants', 120)]).some(m => /100 tops and 120 bottoms/.test(m)));
t('rules: custom measurements are refused for a Studio order, not silently dropped', S.checkStudioOrder([piece('full', 'Dress', 100, { sizing_type: 'custom' })]).some(m => /custom measurements/i.test(m)));
t('rules: an incomplete design is refused with the plain-language reason', S.checkStudioOrder([piece('top', 'Polo Shirt', 100)])[0] === S.INCOMPLETE_COPY);
t('rules: a valid set and a valid dress have no problems', S.checkStudioOrder(SET).length === 0 && S.checkStudioOrder(DRESS).length === 0);
const huge = [piece('full', 'Dress', 100)]; huge[0].cfg = cfg('Dress', { blob: 'x'.repeat(S.STUDIO_SET_MAX + 10) });
t('rules: a design over the server limit is refused before sending', S.checkStudioOrder(huge).some(m => /too large/.test(m)));

// ── Previews ─────────────────────────────────────────────────────────────────────────────────────────────────
const prev = entries(setFd).filter(([k]) => k.startsWith('piece_previews'));
t('previews: top and bottom PNGs map to piece_previews[top] and piece_previews[bottom]', prev.map(([k]) => k).join() === 'piece_previews[top],piece_previews[bottom]' && prev.every(([, v]) => v.type === 'image/png' && v.size > 0));
t('previews: a dress sends piece_previews[full] only', names(dressFd).filter(k => k.startsWith('piece_previews')).join() === 'piece_previews[full]');
const noPrev = await S.toFormData(S.buildStudioOrder([{ ...SET[0], previewPng: 'data:image/jpeg;base64,xx' }, { ...SET[1], previewPng: null }]));
t('previews: a non-PNG or missing render is left out, never faked', !names(noPrev).some(k => k.startsWith('piece_previews')));
const snapFd = await S.toFormData(S.buildStudioOrder(SET, '', PNG));
t('previews: the optional 3D snapshot goes as design_3d_snapshot_file', snapFd.get('design_3d_snapshot_file')?.type === 'image/png');

// ── Failure copy ──────────────────────────────────────────────────────────────────────────────────────────────
const err = (status, data) => ({ response: { status, data } });
const f422 = S.explainFailure(err(422, { message: 'x', errors: { studio_set: ['This top and bottom are not an approved VFRB set yet. Choose another pairing or contact VFRB.'] } }));
t('422: the invalid-pair message reaches the customer and points back to the design step', f422.kind === 'invalid' && /not an approved VFRB set/.test(f422.message) && f422.step === 0);
t('422: a size_matrix problem points to the sizes step, a date problem to delivery', S.explainFailure(err(422, { errors: { size_matrix: ['bad'] } })).step === 1 && S.explainFailure(err(422, { errors: { preferred_date: ['bad'] } })).step === 2);
const f409 = S.explainFailure(err(409, { message: 'dup', order_id: 41 }));
t('409: a duplicate names the existing order and says no second order was made', f409.kind === 'duplicate' && f409.orderId === 41 && /order #41/.test(f409.message) && /No second order/.test(f409.message));
t('409: a lock without an order id asks the customer to wait and check My Orders', S.explainFailure(err(409, { message: 'busy' })).kind === 'busy' && /My Orders/.test(S.explainFailure(err(409, {})).message));
t('401: says nothing was submitted and to sign in again', S.explainFailure(err(401, {})).kind === 'auth' && /Nothing was submitted/.test(S.explainFailure(err(401, {})).message));
t('5xx and no response never claim the order was placed', ['server', 'network'].every((k, i) => { const f = S.explainFailure(i ? {} : err(500, {})); return f.kind === k && /not confirmed/.test(f.message) && !/was placed|submitted as order/.test(f.message); }));
t('413 and 429 have their own wording', S.explainFailure(err(413, {})).kind === 'too_large' && S.explainFailure(err(429, {})).kind === 'rate');

// ── Submitting: one request, one parent order, success only on a server answer ───────────────────────────────
const fakeServer = () => {
  const s = { calls: 0, orders: [], seen: new Set() };
  s.post = async fd => {
    s.calls++;
    const key = fd.get('studio_set') + '|' + fd.get('size_matrix');
    if (s.seen.has(key)) { const e = new Error('409'); e.response = { status: 409, data: { message: 'dup', order_id: s.orders[0].order_id } }; throw e; }
    s.seen.add(key); const order = { order_id: 100 + s.orders.length, garment_type: JSON.parse(fd.get('studio_set')).pieces.top ? 'Blazer + Pants' : 'Dress' }; s.orders.push(order);
    return { data: { order } };
  };
  return s;
};
{
  const srv = fakeServer();
  const r = await S.submitStudioOrder(srv.post, SET, { colour: 'Navy Blue' });
  t('submit: a set makes exactly ONE request and one parent order (the old two-order loop is gone)', r.ok && srv.calls === 1 && srv.orders.length === 1);
  const again = await S.submitStudioOrder(srv.post, SET, { colour: 'Navy Blue' });
  t('submit: submitting the same set again creates no second order and returns the existing order id', !again.ok && again.failure.kind === 'duplicate' && again.failure.orderId === r.order.order_id && srv.orders.length === 1);
  const d = await S.submitStudioOrder(fakeServer().post, DRESS);
  t('submit: a dress is one request on its own', d.ok && /Dress/.test(d.order.garment_type));
}
{
  let hits = 0;
  const slow = S.onceAtATime(async () => { hits++; await new Promise(r => setTimeout(r, 20)); return hits; });
  const [a, b, c] = await Promise.all([slow(), slow(), slow()]);
  t('guard: three rapid clicks run the request once and all get its answer', hits === 1 && a === 1 && b === 1 && c === 1);
  await slow(); t('guard: after it finishes a new submit may run', hits === 2);
}
{
  const blocked = await S.submitStudioOrder(async () => { throw new Error('must not be called'); }, [piece('top', 'Blazer', 99), piece('bottom', 'Pants', 99)]);
  t('submit: client-side problems never reach the network', !blocked.ok && blocked.failure.kind === 'invalid');
  const noId = await S.submitStudioOrder(async () => ({ data: {} }), SET);
  t('submit: a 200 without an order id is NOT shown as success', !noId.ok && noId.failure.kind === 'unconfirmed');
  const e401 = await S.submitStudioOrder(async () => { throw err(401, {}); }, SET);
  const e500 = await S.submitStudioOrder(async () => { throw err(500, {}); }, SET);
  const e0 = await S.submitStudioOrder(async () => { throw new Error('offline'); }, SET);
  t('submit: 401, 500 and a dropped connection come back as failures', [e401, e500, e0].every(x => !x.ok) && e401.failure.kind === 'auth' && e500.failure.kind === 'server' && e0.failure.kind === 'network');
}

// ── Uploaded-reference path is untouched ─────────────────────────────────────────────────────────────────────
{
  const matrix = { top: { M: 100 }, bottom: { M: 100 } };
  const f = R.setOrderFields({ validation_id: 9, verdict: 'accepted', reason: 'complete_set', top: 'Blazer', bottom: 'Pants' }, matrix, { deadline: '', delivery_method: 'vfrb_deliver', delivery_address: 'Calamba', po_reference: '', special_notes: '' });
  t('reference path: still sends the server-written reference_validation_id and size_matrix, never studio_set', f.reference_validation_id === 9 && 'size_matrix' in f && !('studio_set' in f));
  t('reference path: a reference is still required to continue', R.canContinue(null, true) === false && R.canContinue({ validation_id: null, verdict: 'accepted', top: 'Blazer', bottom: 'Pants' }, true) === false);
}

// ── Wizard wiring (source) ────────────────────────────────────────────────────────────────────────────────────
{
  const w = fs.readFileSync(root + 'src/pages/client/OrderWizard.tsx', 'utf8');
  t('wizard: the per-piece loop, the placed-pieces memory and the two-order button are gone', !/postOrder|readPlaced|writePlaced|Submit \$\{forms\.length\} orders|one linked order per piece/.test(w));
  t('wizard: submit goes through the guarded single request', /onceAtATime\(/.test(w) && /submitStudioOrder\(/.test(w));
  t('wizard: success is shown only after the server returns the order', /if \(r\.ok === false\)/.test(w) && /setCreated\(\[r\.order\]\)/.test(w));
  t('wizard: an incomplete design blocks Next with the plain-language reason', /disabled=\{busy \|\| incomplete/.test(w) && /INCOMPLETE_COPY/.test(w));
  t('wizard: the reference upload wizard is still the other branch', /<SetUploadOrder \/>/.test(w));
  const ws = fs.readFileSync(root + 'src/pages/client/order-wizard/WizardSteps.tsx', 'utf8');
  t('wizard: custom measurements are hidden for Studio orders and kept elsewhere', /allowCustom = true/.test(ws) && /allowCustom=\{false\}/.test(w));
}

{
  const f = new File(['x'], 'ref.png', { type: 'image/png' });
  const fd = await S.toFormData(S.buildStudioOrder(SET, '', null, f));
  t('reference photo attached in the Studio keeps riding design_ref_file, and is never a validation id', fd.get('design_ref_file')?.name === 'ref.png' && !names(fd).includes('reference_validation_id'));
}

// ── Set queue from the Studio still gives top first, each with its own render ────────────────────────────────
{
  const snap = { garment: 'Blazer', name: 'Staff', previewPng: PNG, colors: { body: '#111111' }, uniformSet: { id: 'abc12345', active: 'top', pieces: { top: null, bottom: { garment: 'Pants', colors: { body: '#222222' }, previewPng: PNG } } } };
  const q = U.orderQueue(snap);
  t('studio queue: top first then bottom, each keeps its garment and render', q?.length === 2 && q[0].uniformSet.role === 'top' && q[1].uniformSet.role === 'bottom' && q[0].garment === 'Blazer' && q[1].garment === 'Pants' && !!q[0].previewPng && !!q[1].previewPng);
  const built = S.buildStudioOrder(q.map(c => ({ slot: c.uniformSet.role, garment: c.garment, cfg: c, form: form(100), previewPng: c.previewPng })));
  t('studio queue: the queue builds one order with both previews', Object.keys(built.previews).join() === 'top,bottom' && JSON.parse(built.fields.studio_set).pieces.bottom.studio_config.colors.body === '#222222');
}

// ── Garment names against the server's lists (only if the backend repo is beside this one) ────────────────────
{
  const be = [process.env.VFRB_BACKEND_DIR, '../vfrb-capstone', '../../vfrb-capstone', '../../../vfrb-capstone']  .filter(Boolean).map(p => path.resolve(root, p)).find(p => fs.existsSync(path.join(p, 'app/Support/StudioGarments.php')));
  if (!be) console.log('SKIP server garment names: set VFRB_BACKEND_DIR to a vfrb-capstone checkout that has app/Support/StudioGarments.php');
  else {
    const list = (file, name) => { const m = fs.readFileSync(path.join(be, file), 'utf8').match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`)); return m ? [...m[1].matchAll(/'([^']+)'|"([^"]+)"/g)].map(x => x[1] ?? x[2]) : []; };
    const V = 'app/Services/ReferenceValidator.php', SG = 'app/Support/StudioGarments.php';
    const role = {};
    for (const [n, r] of [[list(V, 'TOPS'), 'top'], [list(SG, 'STUDIO_TOPS'), 'top'], [list(V, 'BOTTOMS'), 'bottom'], [list(SG, 'STUDIO_BOTTOMS'), 'bottom'], [list(V, 'ONE_PIECE'), 'full'], [list(SG, 'STUDIO_FULL'), 'full']]) n.forEach(x => { role[x] = r; });
    t('server names: the backend lists were read', Object.keys(role).length > 25);
    const wrong = [], unknown = [];
    for (const c of G.CATALOG) for (const fam of c.families) {
      const name = fam.id, mine = G.pieceOf(name) ?? (G.isCompleteOutfit(name) ? 'full' : null);
      if (!mine) continue;
      if (!role[name]) unknown.push(name); else if (role[name] !== mine) wrong.push(`${name}: studio ${mine}, server ${role[name]}`);
    }
    t(`server names: every Studio garment has the same role on the server (unknown to server: ${[...new Set(unknown)].join(', ') || 'none'}; role mismatch: ${wrong.join('; ') || 'none'})`, wrong.length === 0 && unknown.length === 0);
  }
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
