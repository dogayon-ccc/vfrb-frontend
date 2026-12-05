import { fileURLToPath as __f2p } from 'node:url';
// The four ways to start a project: the 3D model library matches the editor's own lookups, and the reference guide stays a guide.
// Run: node tools/start-paths-checks.mjs
import fs from 'node:fs';
import { createServer } from 'vite';
const root = __f2p(new URL('../', import.meta.url));
const server = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = f => server.ssrLoadModule(`/src/pages/client/design-studio/${f}.ts`);
const [M, G, K, A, T, S] = [await load('modelCatalog'), await load('garmentCatalog'), await load('garmentCapabilities'), await load('studioAssets'), await load('traceGuide'), await load('designSerialization')];
await server.close();
const src = f => fs.readFileSync(root + f, 'utf8');
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : (fail++, console.log('FAIL', name)); };

const lib = M.modelLibrary();
const manifest = JSON.parse(src('public/studio-assets/model-thumbs/manifest.json'));
t('library lists models, one card per garment, sleeve and file', lib.length > 0 && new Set(lib.map(c => c.id)).size === lib.length);
t('no card is called verified', !/verified/i.test(JSON.stringify([lib.map(c => [c.name, c.artwork]), M.KIND_LABEL])));
for (const c of lib) {
  const name = c.thumb.split('/').pop();
  t(`${c.id}: thumbnail exists and was drawn from this model file`, fs.existsSync(root + 'public' + c.thumb) && manifest[name] === c.url);
  for (const fit of c.fits.length ? c.fits : [null]) for (const category of c.categories) {
    const cfg = G.applyGarment({ colors: { body: '#123456' } }, c.family, { category, sleeve: c.sleeve, fit });
    const baked = A.uvBakedAssetFor(cfg.garment, cfg.sleeve, cfg.fit, false);
    const url = baked ? baked.glb : K.scannedEntryFor(cfg.garment, cfg.sleeve, cfg.fit)?.models?.[cfg.fit] ?? Object.values(K.scannedEntryFor(cfg.garment, cfg.sleeve, cfg.fit)?.models ?? {})[0];
    t(`${c.id} (${fit}, ${category}): opening the card lands on the same model, category and sleeve`, url === c.url && cfg.category === category && cfg.sleeve === c.sleeve && (!!baked || K.has3DFor(cfg)));
    const back = S.deserializeDesign(JSON.parse(JSON.stringify(S.serializeDesign(cfg, { overlays: [], frontOverlays: [], backOverlays: [] })))).cfg;
    t(`${c.id} (${fit}): save and reopen keeps garment, sleeve, fit and colour`, back.garment === cfg.garment && back.sleeve === cfg.sleeve && back.fit === cfg.fit && back.colors.body === '#123456');
  }
  t(`${c.id}: a one-surface scan is labelled approximate`, c.kind !== 'scan' || /approximate/.test(M.KIND_LABEL[c.kind]));
}

const png = 'data:image/png;base64,AAAA';
t('reference guide: rotation is clamped and defaults to 0', T.normalizeTrace({ src: png, rotate: 999 }).rotate === 180 && T.normalizeTrace({ src: png, rotate: -999 }).rotate === -180 && T.normalizeTrace({ src: png }).rotate === 0);
const D = 'src/pages/client/design-studio/';
t('reference guide: rotate control, both editors draw it, panel artwork code never reads it',
  /label="Rotate"/.test(src(D + 'TraceControls.tsx')) && /<TraceLayer/.test(src(D + 'CanvasViewport.tsx')) && /<TraceLayer trace=\{trace\}/.test(src(D + 'PanelWorkspace.tsx')) && !/trace/i.test(src(D + 'panelExport.ts') + src(D + 'panelArtOps.ts')));
const hub = src(D + 'StartHub.tsx');
t('start screen offers the four paths and a way back to earlier work', ['scratch', 'template', 'reference', 'model'].every(id => hub.includes(`'${id}'`)) && /<ContinueWork/.test(hub) && /Continue recent design[\s\S]*to="\/my-designs"/.test(src(D + 'ContinueWork.tsx')));
const reader = src(D + 'readReference.ts'), views = src(D + 'ReferenceViews.tsx'); // the upload moved out of StartHub when front and back views were added
t('reference upload goes through the upload guard before it is used', /<ReferenceViews/.test(hub) && /prepareUpload\(file, 'artwork'\)/.test(reader) && reader.indexOf('if (!prep.ok)') < reader.indexOf('fitForCanvas(prep.file') && views.indexOf('if (!r.ok)') < views.indexOf('setTrace((t'));
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
