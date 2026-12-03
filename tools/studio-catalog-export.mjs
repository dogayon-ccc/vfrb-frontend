// Prints the Studio's real catalog as JSON for tools/glb_readiness.py, so no garment list is copied anywhere else. Run: node tools/studio-catalog-export.mjs
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ configFile: false, root, logLevel: 'silent', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = f => server.ssrLoadModule(`/src/pages/client/design-studio/${f}.ts`);
const [G, M, P, D, F, C] = [await load('garmentCatalog'), await load('modelCatalog'), await load('garmentPaths'), await load('designGallery'), await load('derivedFamilies'), await load('customGarment')];
await server.close();
const cards = M.modelLibrary();
const names = [...new Set(G.CATALOG.flatMap(c => c.families.map(f => f.id)))];
const families = names.map(id => {
  const f = G.FAMILY_BY_NAME[id], zones = new Set();
  for (const sleeve of f.styles.length ? f.styles : [null]) for (const face of ['front', 'back']) {
    const p = P.getGarmentPaths(id, sleeve ?? 'Short', face);
    for (const k of ['body', 'sleeveL', 'sleeveR', 'collar', 'pocket', 'waistband']) if (p?.[k]) zones.add(k);
  }
  const derived = F.DERIVED_FAMILIES.find(d => d.name === id);
  return {
    id, name: f.displayName, categories: G.CATALOG.filter(c => c.families.some(x => x.id === id)).map(c => c.id),
    sleeves: f.styles, fits: f.fits, has2D: !!f.has2D, custom: C.CUSTOM_GARMENTS.includes(id), derivedPiece: derived?.id ?? null, zones: [...zones],
    models: cards.filter(c => c.family === id).map(c => ({ url: decodeURI(c.url), kind: c.kind, sleeve: c.sleeve, fits: c.fits, zones: c.zones, limitations: c.limitations })),
  };
});
const photos = D.ENTRIES.map(e => ({ id: e.id, label: e.name, garment: e.garmentFamily, sleeve: e.sleeve, gender: e.gender, collar: e.collar, shot: e.source, image: `public${e.image}` }));
process.stdout.write(JSON.stringify({ families, photos }));
