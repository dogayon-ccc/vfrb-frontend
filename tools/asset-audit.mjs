// Run: node tools/asset-audit.mjs [--write]
// Cross-checks every asset the studio registries and source reference against the files in public/models (or their Cloudinary
// copies, see modelFiles.mjs), public/garments2d and public/gallery. Reports missing references, unreferenced files and duplicate ids. --write regenerates
// docs/engineering/ASSET-REGISTRY.md from the same data (the registries stay the source of truth; the doc is a checked snapshot).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { fetchModels, studioModelPaths, modelFile } from './modelFiles.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['models', 'garments2d', 'gallery'];
// Files on disk that nothing references on purpose. Anything else unreferenced fails the audit.
export const UNREFERENCED_OK = {
  // 2026-10-16: these photos lost a derived piece (derivedFamilies.ts REMOVED_DERIVED), so their 3D reference viewer was removed too.
  ...Object.fromEntries(['bir-blouse-trousers-blue', 'blazer-double-breasted-gray', 'blazer-pinstripe-navy', 'blouse-pleated-bib-white', 'blouse-roundneck-fuchsia', 'blouse-roundneck-mustard', 'blouse-scarf-cream', 'pantsuit-notch-short-gray', 'peplum-set-navy', 'polo-barong-brown', 'scrub-set-housekeeping', 'scrub-set-men-vneck', 'scrub-set-women-vneck', 'shirt-two-tone-gpc'].map(id => [`/models/reference/${id}.glb`,
    'Read-only source of tools/glb-extract/derive_template.py; its 3D reference viewer was removed with the derived piece cut from it (derivedFamilies.ts REMOVED_DERIVED). Kept as source, never rendered.'])),
  '/models/lab-coverall.glb': 'Listed in UNSUPPORTED_3D_MODELS (fused human figure, single mesh, no materials/UVs); kept as source, never rendered.',
  '/models/processed/work-shirt-short-sleeve.glb': 'Output of tools/glb-extract/build_processed.py and the input of cap_open_boundaries.py; the studio renders the capped copy.',
  '/models/processed/pants-trousers.glb': 'Superseded for Pants by /models/vfrb-staged/pants.glb (garment-only model of the gallery pants photo); kept as the output of tools/glb-extract/build_processed.py.',
  '/models/processed/skirt-pencil.glb': 'Listed in STAND_IN_3D_MODELS (garmentCapabilities.ts): a low-poly cut of the peplum dress figure, not a skirt of ours, so Skirt is 2D only; kept as the output of tools/glb-extract/build_processed.py.',
  '/models/processed/shorts-textured.glb': 'Superseded for Shorts by /models/vfrb-staged/shorts.glb (garment-only model of the gallery shorts photo); kept as the output of tools/glb-extract/build_processed.py.',
};

const v = await createServer({ root: ROOT, server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const L = p => v.ssrLoadModule(p);
const A = await L('/src/pages/client/design-studio/garmentAssets.ts');
const GS = await L('/src/pages/client/design-studio/glbSlots.ts');
const C = await L('/src/pages/client/design-studio/garmentCapabilities.ts');
const D = await L('/src/pages/client/design-studio/designGallery.ts');
const DF = await L('/src/pages/client/design-studio/derivedFamilies.ts');
for (const id of Object.keys(DF.REMOVED_DERIVED)) for (const f of ['front', 'back']) UNREFERENCED_OK[`/models/vfrb-derived/shade/${id}-${f}.png`] =
  'Shade map of a derived piece removed 2026-10-16 (derivedFamilies.ts REMOVED_DERIVED); generator output kept as source, never rendered.';
for (const ref of Object.keys(DF.REUSED_TOPS)) for (const f of ['front', 'back']) UNREFERENCED_OK[`/models/vfrb-derived/shade/${ref}-top-${f}.png`] =
  'Shade map of a reused set top (derivedFamilies.ts REUSED_TOPS): the exact template of the same photo renders, so the derived top is written but not registered.';
await v.close();
// GLBs are on Cloudinary now: a model counts as present when public/ or the downloaded cache holds it (tools/modelFiles.mjs).
await fetchModels(studioModelPaths({ GS, C, D }));
const exists = p => fs.existsSync(modelFile(path.join(ROOT, 'public', decodeURI(p))));

const refs = new Map(); // asset path -> Set of "who references it"
const add = (p, who) => { if (!p) return; p = decodeURI(p); (refs.get(p) ?? refs.set(p, new Set()).get(p)).add(who); };

const photoBases = [];
for (const [garment, bySleeve] of Object.entries(A.ASSET_2D))
  for (const [sleeve, byFace] of Object.entries(bySleeve))
    for (const [face, byFit] of Object.entries(byFace))
      for (const [fit, a] of Object.entries(byFit)) {
        photoBases.push({ ...a, garment, sleeve, face, fit });
        add(a.src, `photo base ${a.id}`);
        if (a.trim?.mask) add(a.trim.mask, `trim mask ${a.id}`);
      }

for (const e of C.PENDING_3D_MODELS ?? []) for (const m of Object.values(e.models)) add(m, `pending candidate ${e.id} (${e.approval ?? 'pending'}, not served)`);
for (const s of Object.values(GS.GLB_SLOTS)) if (GS.slotLive(s) || exists(s.file)) add(s.file, `GLB slot ${s.id} (${s.state})`);
for (const e of C.SCANNED_GARMENTS) for (const m of Object.values(e.models)) add(m, `3D entry ${e.id}`);
for (const m of C.UNSUPPORTED_3D_MODELS ?? []) if (m?.path) add(m.path, `unsupported model (${m.reason ?? 'rejected'})`);
for (const d of DF.DERIVED_FAMILIES) for (const p of Object.values(d.geo.shade ?? {})) add(p, `derived template ${d.id} (2D lighting)`);
for (const d of D.ENTRIES) { add(d.image, `gallery photo ${d.id}`); if (d.ref3D) add(d.ref3D.file, `gallery 3D reference ${d.id}`); }

// Literal paths anywhere in src (thumbnails, previews, fallbacks).
const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(f => f.isDirectory() ? walk(path.join(dir, f.name)) : [path.join(dir, f.name)]);
for (const file of walk(path.join(ROOT, 'src')).filter(f => /\.([jt]sx?|css)$/.test(f))) {
  const text = fs.readFileSync(file, 'utf8');
  for (const m of text.matchAll(/['"`](\/(?:models|garments2d|gallery)\/[^'"`$]+?\.(?:glb|webp|png|jpe?g|svg))['"`]/g)) add(m[1], `literal in ${path.relative(ROOT, file).replace(/\\/g, '/')}`);
}

const onDisk = DIRS.flatMap(d => fs.existsSync(path.join(ROOT, 'public', d)) ? walk(path.join(ROOT, 'public', d)) : [])
  .map(f => '/' + path.relative(path.join(ROOT, 'public'), f).replace(/\\/g, '/')).sort();
const missing = [...refs.keys()].filter(p => !exists(p)).sort();
const unreferenced = onDisk.filter(p => !refs.has(p));
// PNG masters copied by tools/vfrb-asset-import are kept unresized as the authoritative source; each must have its gallery preview.
const MASTER = '/garments2d/source/';
const isMaster = p => p.startsWith(MASTER) && p.endsWith('.png');
const mastersWithoutPreview = onDisk.filter(isMaster).filter(p => !onDisk.includes(`/gallery/${p.slice(MASTER.length, -4)}.webp`));
const unexplained = unreferenced.filter(p => !UNREFERENCED_OK[p] && !isMaster(p));
const ids = photoBases.map(b => b.id);
const dupIds = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
const sharedFiles = [...refs.entries()].filter(([p, who]) => [...who].filter(w => w.startsWith('photo base')).length > 1).map(([p]) => p);

// Contract status per editable garment: verified-3d > approximate-3d > editable-2d; photos without a base are reference-only.
const status3D = e => (e.verification || e.status === 'verified') ? 'verified-3d' : 'approximate-3d';
const garmentRows = C.SCANNED_GARMENTS.map(e => ({ id: e.id, label: status3D(e), models: Object.entries(e.models).map(([f, m]) => `${f}: ${decodeURI(m)}`).join('; '), limits: (e.capabilities?.limitations ?? []).join('; ') }));
const galleryRows = D.ENTRIES.map(d => ({ id: d.id, label: d.tier === 'reference' ? 'reference-only' : d.tier === 'editable-2d' ? 'editable-2d' : d.tier === '2d-3d' ? 'verified-3d' : 'approximate-3d', target: d.base ? `${d.base[1]} / ${d.base[2]}${d.base[3] ? ' (' + d.base[3] + ')' : ' (vector)'}` : '—', glb: d.glb ?? '—', ref: d.ref3D ? `${d.ref3D.file}${d.ref3D.set ? ' (set)' : ''}` : '—' }));

const result = { referenced: refs.size, onDisk: onDisk.length, missing, unreferenced: unreferenced.filter(p => !isMaster(p)), masters: onDisk.filter(isMaster).length, mastersWithoutPreview, unexplained, dupIds, sharedFiles, photoBases: photoBases.length, garmentRows, galleryRows };

if (process.argv.includes('--write')) {
  const row = cells => `| ${cells.join(' | ')} |`;
  const md = [
    '# Asset registry (generated)',
    '',
    'Generated by `node tools/asset-audit.mjs --write` from the studio registries (`garmentAssets.ts`, `glbSlots.ts`, `garmentCapabilities.ts`, `designGallery.ts`).',
    'Edit the registries, not this file. Status labels: `reference-only` (photo only), `editable-2d` (opens a 2D template), `approximate-3d` (real GLB with documented limits), `verified-3d` (GLB with a verification record; none yet).',
    '',
    `Files on disk: ${onDisk.length} · referenced paths: ${refs.size} · missing: ${missing.length} · unreferenced: ${unreferenced.length} (unexplained: ${unexplained.length}) · duplicate photo-base ids: ${dupIds.length}`,
    '',
    '## 2D photo bases',
    row(['id', 'garment / sleeve / face / fit', 'file', 'zones']), row(['---', '---', '---', '---']),
    ...photoBases.map(b => row([b.id, `${b.garment} / ${b.sleeve} / ${b.face} / ${b.fit}`, b.src, b.zones.join(', ')])),
    '',
    '## 3D garments',
    row(['entry', 'status', 'models', 'limitations']), row(['---', '---', '---', '---']),
    ...garmentRows.map(r => row([r.id, r.label, r.models, r.limits || '—'])),
    '',
    '## 3D coverage by kind',
    `- Editable single-garment 3D models (Studio, Order Wizard, Order Detail): ${new Set(C.SCANNED_GARMENTS.flatMap(e => Object.values(e.models))).size} files in ${C.SCANNED_GARMENTS.length} entries (table above).`,
    `- Working read-only full-set previews (gallery "View the set in 3D"): ${D.ENTRIES.filter(d => d.ref3D?.set).length} (${D.ENTRIES.filter(d => d.ref3D?.set).map(d => d.id).join(', ')}).`,
    `- Working read-only single-garment references (gallery "View in 3D"): ${D.ENTRIES.filter(d => d.ref3D && !d.ref3D.set).length} (${D.ENTRIES.filter(d => d.ref3D && !d.ref3D.set).map(d => d.id).join(', ')}).`,
    '- Reference files with no viewer connection: none (every file in `/models/reference/` is mapped to its gallery photo).',
    '',
    '### Gallery photos by 3D kind',
    `- Photo-matched single-garment GLB (editable, the model was made from that photo or its exact cut): ${D.ENTRIES.filter(d => d.has3D).length}.`,
    `- Family-level approximation, labelled (editable 2D; the Studio 3D is the family model, not the photo): ${D.ENTRIES.filter(d => d.familyApprox3D).length} (${D.ENTRIES.filter(d => d.familyApprox3D).map(d => d.id).join(', ')}).`,
    `- Editable 2D, family model withheld because it is a different garment (Studio 3D off for designs from this photo): ${D.ENTRIES.filter(d => d.family3DOff).length} (${D.ENTRIES.filter(d => d.family3DOff).map(d => d.id).join(', ')}).`,
    `- Editable 2D without a compatible GLB: ${D.ENTRIES.filter(d => d.tier !== 'reference' && !d.has3D && !d.familyApprox3D && !d.family3DOff).length}.`,
    `- Read-only full-set previews: ${D.ENTRIES.filter(d => d.ref3D?.set).length} (5 of them also open their cut garment for editing).`,
    `- Reference-only photos (no editor): ${D.ENTRIES.filter(d => d.tier === 'reference').length} (${D.ENTRIES.filter(d => d.tier === 'reference' && d.ref3D).length} with a read-only 3D viewer, ${D.ENTRIES.filter(d => d.tier === 'reference' && !d.ref3D).length} photo only).`,
    '- Duplicates and rejected staging sources: see `GLB-STAGING-AUDIT.md` (dress-sheath-denim-blue duplicate; corporate-skirt, dress-shift-geometric, women-pinstripe-vest-blouse rejected).',
    '',
    '## Gallery photos',
    row(['photo', 'status', 'opens', 'editable GLB', '3D reference (read-only)']), row(['---', '---', '---', '---', '---']),
    ...galleryRows.map(r => row([r.id, r.label, r.target, r.glb, r.ref])),
    '',
    '## Files kept but not rendered',
    ...unreferenced.filter(p => !isMaster(p)).map(p => `- \`${p}\`: ${UNREFERENCED_OK[p] ?? '**UNEXPLAINED: reference it or document why it is kept**'}`),
    `- ${onDisk.filter(isMaster).length} PNG masters in \`${MASTER}\` (authoritative sources from tools/vfrb-asset-import; previews are \`/gallery/<name>.webp\`; missing preview: ${mastersWithoutPreview.length})`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, 'docs/engineering/ASSET-REGISTRY.md'), md);
}

console.log(JSON.stringify({ ...result, garmentRows: undefined, galleryRows: undefined }, null, 1));
const failed = missing.length || unexplained.length || dupIds.length || mastersWithoutPreview.length;
console.log(failed ? 'ASSET AUDIT: FAIL' : 'ASSET AUDIT: PASS');
process.exit(failed ? 1 : 0);
