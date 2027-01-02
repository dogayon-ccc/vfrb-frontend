// Blank Builder: a new design starts clean, and reference suggestions only ever lead to real catalog selections. Run: node tools/blank-builder-checks.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../', import.meta.url));
const store = new Map();
globalThis.sessionStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const server = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = f => server.ssrLoadModule(f);
const D = '/src/pages/client/design-studio/';
const [E, H, G, M, R] = [await load('/src/utils/designEntry.ts'), await load('/src/utils/studioHandoff.ts'), await load(D + 'garmentCatalog.ts'), await load(D + 'referenceMatch.ts'), await load(D + 'ReferencePicker.tsx')];
await server.close();
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

const keys = ['studio_config', 'studio_preview', 'studio_from_draft', 'studio_design_ref', 'studio_lock', 'ds_trace', 'vfrb_studio_category'];
keys.forEach(k => store.set(k, 'old'));
globalThis.FileReader = class { readAsDataURL() {} };
H.setDesignRef(new File([new Uint8Array(4)], 'old.png', { type: 'image/png' }));
store.set('studio_design_ref', JSON.stringify({ name: 'old.png', type: 'image/png', data: 'data:image/png;base64,AAAA' }));
store.set('unrelated', 'keep');
let went = '';
E.startBlankStudio(to => { went = to; });
t('new design opens the Studio', went === '/design-studio');
t('nothing from the earlier design is carried over', keys.every(k => !store.has(k)));
t('the earlier reference photo for VFRB cannot reach the new design', H.peekDesignRef() === null);
t('unrelated storage is untouched', store.get('unrelated') === 'keep');

let n = 0, bad = [];
for (const piece of M.PIECE_QUESTION) for (const sleeve of M.SLEEVE_QUESTION) for (const neck of M.NECK_QUESTION) for (const cat of G.CATALOG) {
  for (const m of M.closestMatches({ piece: piece[0], sleeve: sleeve[0], neck: neck[0] }, M.catalogNames([cat]))) {
    n++;
    const fam = G.FAMILY_BY_NAME[m.garment];
    if (!fam || !R.categoriesOf(m.garment).includes(cat.id) || !m.why.length) bad.push(`${m.garment}/${cat.id}`);
    const cfg = G.applyGarment({ colors: {} }, m.garment, { category: cat.id, sleeve: fam.styles.includes(sleeve[0]) ? sleeve[0] : fam.styles[0] ?? null });
    if (cfg.garment !== m.garment || cfg.category !== cat.id || (fam.styles.length && !fam.styles.includes(cfg.sleeve))) bad.push(`select ${m.garment}/${cat.id}`);
  }
}
t(`all ${n} suggestions are real garments in the chosen category, with reasons and a supported sleeve`, n > 0 && !bad.length);
const hub = fs.readFileSync(root + 'src/pages/client/design-studio/ContinueWork.tsx', 'utf8');
t('continue panel has loading, error with retry, empty and draft-replacement text', ['Checking for', 'could not be loaded', 'No unfinished draft', 'replaces it', 'Try again'].every(s => hub.includes(s)));
// Windows ignores letter case, so ./ReferenceX can open referenceX.ts instead of ReferenceX.tsx. Resolve every relative import both ways.
const EXT = ['', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']; // Vite's order
const files = fs.readdirSync(root + 'src', { recursive: true }).map(f => path.posix.join('src', String(f).replaceAll('\\', '/'))).filter(f => fs.statSync(root + f).isFile());
const exact = new Set(files), folded = new Map(files.map(f => [f.toLowerCase(), []]));
files.forEach(f => folded.get(f.toLowerCase()).push(f));
let seen = 0; const clashes = [];
for (const from of files.filter(f => /\.[jt]sx?$/.test(f))) {
  for (const [, spec] of fs.readFileSync(root + from, 'utf8').matchAll(/(?:from\s*|import\s*\(\s*|^\s*import\s+)['"](\.{1,2}\/[^'"?]+)['"]/gm)) {
    const base = path.posix.join(path.posix.dirname(from), spec);
    const onWindows = EXT.map(e => folded.get((base + e).toLowerCase())).find(Boolean);
    const onLinux = EXT.map(e => base + e).find(f => exact.has(f));
    if (!onWindows) continue;
    seen++;
    if (onWindows.length > 1 || onWindows[0] !== onLinux) clashes.push(`${from} -> ${spec} (Windows: ${onWindows.join(' | ')})`);
  }
}
clashes.forEach(c => console.log('  ' + c));
t(`all ${seen} relative imports in src open the same file on Windows and Linux`, seen > 100 && !clashes.length);
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
