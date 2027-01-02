import { fileURLToPath as __f2p } from 'node:url';
// Every model the Studio can ask for must be a real, inventoried file; URL mapping must not leave spaces; nothing is marked verified.
// Run: node tools/model-registry-checks.mjs [inventory.json]
import fs from 'node:fs';
import { createServer } from 'vite';
const root = __f2p(new URL('../', import.meta.url));
const inv = JSON.parse(fs.readFileSync(process.argv[2] ?? root + 'docs/STUDIO_GLB_INVENTORY.json', 'utf8'));
const served = JSON.parse(fs.readFileSync(root + 'tools/glb-extract/served-sha256.json', 'utf8')).models;
process.env.VITE_MODEL_BASE_URL = 'https://models.example.test/v2';
const server = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, define: { 'import.meta.env.VITE_MODEL_BASE_URL': JSON.stringify(process.env.VITE_MODEL_BASE_URL) } });
const { modelLibrary } = await server.ssrLoadModule('/src/pages/client/design-studio/modelCatalog.ts');
const { modelUrl } = await server.ssrLoadModule('/src/lib/modelUrl.ts');
await server.close();
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const rel = u => decodeURIComponent(u.split('?')[0]).replace(/^\//, '');
const known = u => inv.some(r => !r.error && (r.file === rel(u) || 'studio-assets/' + r.file === rel(u) || 'models/' + r.file === rel(u))) || decodeURI(u) in served;
const cards = modelLibrary();
ok(cards.length > 0, `library has ${cards.length} cards`);
const missing = cards.filter(c => !known(c.url));
ok(missing.length === 0, `every card URL is an inventoried or served file${missing.length ? ': ' + missing.map(c => c.url).join(', ') : ''}`);
const spaced = cards.filter(c => c.url.startsWith('/models/') && /\s|%20/.test(modelUrl(c.url)));
ok(spaced.length === 0, 'mapped hosting URLs contain no spaces');
ok(modelUrl('/models/Polo Shirt male.glb') === 'https://models.example.test/v2/Polo-Shirt-male.glb', 'space-to-hyphen mapping');
ok(modelUrl('/models/Polo%20Shirt%20male.glb') === 'https://models.example.test/v2/Polo-Shirt-male.glb', 'encoded-space mapping');
ok(modelUrl('/studio-assets/x.glb') === '/studio-assets/x.glb', 'non-/models paths pass through');
ok(cards.every(c => !/verified/i.test(String(c.status ?? '')) || /preview/i.test(String(c.status))), 'no card claims VERIFIED 3D EDITABLE');
process.exit(fail ? 1 : 0);
