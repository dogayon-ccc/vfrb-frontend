// Customer experience checks: list helpers, attention, entry options, page wiring. Run: node tools/customer-account3-checks.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url).pathname;
const rd = p => fs.readFileSync(path.join(root, p), 'utf8');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vfrb-a3-'));
const load = async (name) => {
  const out = path.join(tmp, `${name}.mjs`);
  await build({ entryPoints: [path.join(root, `src/utils/${name}.ts`)], bundle: true, format: 'esm', platform: 'node', outfile: out, logLevel: 'silent' });
  return import(out);
};
let pass = 0, fail = 0;
const t = (n, ok) => { ok ? pass++ : (fail++, console.log('FAIL', n)); };

const DL = await load('designList'), OA = await load('orderAttention'), DE = await load('designEntry'), ST = await load('serverTime');
const row = (id, o = {}) => ({ id, config: { garment: 'Polo Shirt', name: `D${id}` }, updated_at: '2026-11-20 10:00:00', ...o });

t('serverTime: a bare DB timestamp is UTC, an ISO zone is respected', ST.parseServerTime('2026-11-08 15:15:47').toISOString() === '2026-11-08T15:15:47.000Z' && ST.parseServerTime('2026-11-08T15:15:47+08:00').toISOString() === '2026-11-08T07:15:47.000Z');
t('serverTime: missing or invalid stamps sort as 0, never NaN', ST.stampOf(null) === 0 && ST.stampOf('nope') === 0 && ST.stampOf('2026-11-08 15:15:47') > 0);

t('ownership: copies and archived (ordered) rows are the customer\'s own; starters are not', DL.isOwnDesign(row(1, { is_copy: true })) && DL.isOwnDesign(row(2, { is_archived: true })) && !DL.isOwnDesign(row(3)) && DL.isStarter(row(3)) && !DL.isStarter(row(1, { is_copy: true })) && !DL.isStarter(row(2, { is_archived: true })));
t('ownership: a row without a garment is neither own nor starter', !DL.isOwnDesign({ id: 9, is_copy: true, config: {} }) && !DL.isStarter({ id: 9, config: null }));

const mixed = [row(1, { is_copy: true, updated_at: '2026-11-01 08:00:00' }), row(2, { is_archived: true, updated_at: '2026-11-25 08:00:00' }), row(3), row(4, { is_copy: true, updated_at: '2026-11-10 08:00:00' })];
const rec = DL.recentOwnDesigns(mixed, 5);
t('recent: starters are dropped and the newest own design comes first', rec.map(d => d.id).join() === '2,4,1');
t('recent: honours the limit of five', DL.recentOwnDesigns(Array.from({ length: 9 }, (_, i) => row(i + 1, { is_copy: true, updated_at: `2026-11-0${i + 1} 08:00:00` })), 5).length === 5);

const named = [row(1, { is_copy: true, config: { garment: 'Polo Shirt', name: 'Zeta' } }), row(2, { is_copy: true, config: { garment: 'Lab Coat', name: 'alpha' } }), row(3, { is_copy: true, config: { garment: 'Apron', name: 'Mid' } })];
t('sort: name A–Z is case-insensitive', DL.sortDesigns(named, 'name').map(d => d.id).join() === '2,3,1');
t('sort: garment orders by garment name', DL.sortDesigns(named, 'garment').map(d => d.id).join() === '3,2,1');
t('sort: recency ties keep the original order (stable)', DL.sortDesigns([row(1), row(2), row(3)], 'recent').map(d => d.id).join() === '1,2,3');
t('sort: input array is not mutated', (() => { const a = [row(2, { updated_at: '2026-01-01 00:00:00' }), row(1)]; DL.sortDesigns(a, 'recent'); return a[0].id === 2; })());
t('edited line: empty without a timestamp, uses the injected formatter otherwise', DL.editedLine({}, () => 'x') === '' && DL.editedLine({ updated_at: '2026-11-01 00:00:00' }, () => '3d ago') === 'edited 3d ago');
t('sort options expose exactly recent, name, garment', DL.DESIGN_SORTS.map(o => o.id).join() === 'recent,name,garment');

const o = (id, status, extra = {}) => ({ order_id: id, status, ...extra });
t('reply: only an active order with a pending proposal is awaiting the customer', OA.awaitingReply(o(1, 'pending', { proposal_status: 'pending' })) && !OA.awaitingReply(o(2, 'cancelled', { proposal_status: 'pending' })) && !OA.awaitingReply(o(3, 'completed', { proposal_status: 'pending' })) && !OA.awaitingReply(o(4, 'pending', { proposal_status: 'accepted' })) && !OA.awaitingReply(null));
t('attention: nothing to act on returns no items (the strip stays hidden)', OA.attentionItems([o(1, 'sewing'), o(2, 'completed')]).length === 0 && OA.attentionItems().length === 0);
const two = OA.attentionItems([o(1, 'pending', { proposal_status: 'pending' }), o(2, 'confirmed', { proposal_status: 'pending' })]), one = OA.attentionItems([o(1, 'pending', { proposal_status: 'pending' })]);
t('attention: counts, plural wording, and the filtered orders link', two[0].count === 2 && /orders waiting/.test(two[0].label) && one[0].count === 1 && /^order waiting/.test(one[0].label) && one[0].to === '/orders?status=reply');
const sp = OA.splitActive([{ pieces: [o(1, 'completed')] }, { pieces: [o(2, 'cancelled'), o(3, 'sewing')] }, { pieces: [o(4, 'pending')] }]);
t('split: a set with any active piece stays in progress; order is preserved', sp.active.length === 2 && sp.past.length === 1 && sp.past[0].pieces[0].order_id === 1);

t('entry: with no starter rows the template option is hidden', DE.entryOptions(false).map(e => e.id).join() === 'studio,reference' && DE.entryOptions(true).map(e => e.id).join() === 'studio,template,reference');
t('entry: routes point at pages that exist (template list, order wizard upload)', DE.ENTRY_OPTIONS.find(e => e.id === 'template').to === '/my-designs?tab=inspo' && DE.ENTRY_OPTIONS.find(e => e.id === 'reference').to === '/order/create');
t('entry: no option promises 3D editing or build-from-blank', !DE.ENTRY_OPTIONS.some(e => /3d|blank|scratch/i.test(`${e.title} ${e.body}`)));
{ const seen = []; const store = { studio_config: '{"a":1}', studio_lock: 'x' };
  globalThis.sessionStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } };
  DE.startBlankStudio(to => seen.push(to));
  t('entry: starting from the picker clears the stale design handoff and opens the Studio', seen.join() === '/design-studio' && !('studio_config' in store) && !('studio_lock' in store));
  delete globalThis.sessionStorage; }

const dash = rd('src/pages/client/Dashboard.tsx'), md = rd('src/pages/client/MyDesigns.tsx'), ord = rd('src/pages/client/Orders.tsx'), css = rd('src/styles/customer-entry.css'), comp = rd('src/components/customer/DesignEntryOptions.tsx');
t('dashboard: still exactly four data requests (no extra poll for the strip)', (dash.match(/axios\.get\(|fetchAllPages\(/g) ?? []).length === 4);
t('dashboard: recent designs come from own designs only, five at most, and the empty state is explained', /recentOwnDesigns\(g\.value\.data, 5\)/.test(dash) && /designs\.slice\(0, draft \? 4 : 5\)/.test(dash) && /Designs you save in the Studio appear here/.test(dash));
t('dashboard: attention strip is derived from loaded orders and hidden while loading or on error', /!loading && !error && attention\.length > 0 && <AttentionStrip/.test(dash) && /attentionItems\(orders\)/.test(dash));
t('my designs: sort select is labelled and every option comes from DESIGN_SORTS', /htmlFor="md-sort"/.test(md) && /id="md-sort"/.test(md) && /DESIGN_SORTS\.map/.test(md));
t('my designs: the first tile discloses the entry options with aria-expanded/aria-controls and Escape closes them', /aria-expanded=\{entryOpen\}/.test(md) && /aria-controls="md-entry"/.test(md) && /key === 'Escape'/.test(md) && /id="md-entry"/.test(md));
t('my designs: ownership filtering unchanged (past = archived non-copy, copies = is_copy) and starters use isStarter', /x\.is_archived && !x\.is_copy/.test(md) && /rows\.filter\(x => x\.is_copy/.test(md) && /rows\.filter\(isStarter\)/.test(md));
t('my designs: delete still goes through ConfirmDialog and the ownership guard', md.includes('<ConfirmDialog open={!!askDelete}') && md.includes('if (!d || !canDeleteCopy(d, orders))'));
t('my designs: one gallery is sorted across copies, in-order and past cards (draft stays pinned)', /const gallery = sortDesigns\(\[/.test(md) && /gallery\.map\(/.test(md));
t('my designs: search result count is announced politely', /role="status">\{nShown\}/.test(md));
t('orders: needs-reply is a filter chip only when something is waiting, and set grouping is untouched', /counts\[REPLY\] \? \[\{ id: REPLY/.test(ord) && /x\.pieces\.some\(hit\)/.test(ord));
t('orders: sections only when both active and finished orders exist and nothing is filtered', /const sectioned = blank && active\.length > 0 && past\.length > 0/.test(ord));
t('orders: page source still carries no payment, quotation or invoice wording', !/payment|proposal|invoice/i.test(ord));
t('css: card grid never goes below 250px from 620px up', /@media\(min-width:620px\)\{\.cx-page \.cx-dgrid\{grid-template-columns:repeat\(auto-fill,minmax\(min\(100%,250px\),1fr\)\)\}\}/.test(css));
t('css: no raw hex colours and no looping animation in the new stylesheet', !/#[0-9a-f]{3,8}\b/i.test(css) && !/infinite/.test(css));
t('css: entry options keep a 44px target and honour reduced motion', /\.de-opt\{[^}]*min-height:88px/.test(css) && /\.de-close\{min-height:44px;min-width:44px/.test(css) && /prefers-reduced-motion:reduce\)\{\.de-opt\{transition:none/.test(css));
t('entry component: uses router links for routes and a button only for the Studio handoff', /<Link to=\{o\.to\}/.test(comp) && /<button type="button" className="de-opt"/.test(comp));

const lay = rd('src/layouts/CustomerLayout.tsx'), shell = rd('src/styles/customer-shell.css'), msg = rd('src/pages/client/Messages.tsx'), kit = rd('src/components/customer/kit.tsx'), prof = rd('src/pages/client/settings/ProfileSection.tsx');
t('a11y: brand and account links are named by their visible text (label in name), with the purpose as a title', /className="cx-brand" title="Back to dashboard"/.test(lay) && /className="cx-user" title="Account settings"/.test(lay) && !/className="cx-(brand|user)"[^>]*aria-label/.test(lay));
t('a11y: the account link keeps a name on narrow screens where only initials show', /<span className="cx-user-n">\{name\}<\/span><span className="sr-only">, account settings<\/span>/.test(lay));
t('a11y: order rows and dashboard tiles take their name from visible text, art stays out of it', !/aria-label=\{`(Open|View) order/.test(dash + ord) && (dash.match(/className="dz-art" aria-hidden="true"/g) ?? []).length === 2);
t('a11y: the image-only stage button of a design card is out of the tab order and the tree', /className="mx-stage"[^>]*aria-hidden="true" tabIndex=\{-1\}/.test(md));
t('a11y: the auto-hidden Design Studio button leaves the tab order once hidden', /\.cm-studio-fab\[data-hidden=true\]\{[^}]*visibility:hidden/.test(shell));
t('a11y: mobile thread view still has one h1', /mobileView === 'thread' && <h1 className="sr-only">Messages<\/h1>/.test(msg));
t('a11y: failures use an alert region, confirmations a polite status, and errors stay up longer', /<div role="alert">\{bubble\('error'\)\}<\/div>/.test(kit) && /<div role="status" aria-live="polite">/.test(kit) && /t\.type === 'error' \? 7000 : 3200/.test(kit));
t('a11y: password fields declare current-password and new-password for managers and AT', (prof.match(/auto="(current|new)-password"/g) ?? []).length === 3 && /autoComplete=\{auto\}/.test(prof));

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
