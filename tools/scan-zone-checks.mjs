import { fileURLToPath as __f2p } from 'node:url';
// Sleeve/collar zones traced on fused scans: data integrity plus known points on each garment. Run: node tools/scan-zone-checks.mjs
import { createServer } from 'vite';
const server = await createServer({ configFile: false, root: __f2p(new URL('../', import.meta.url)), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = f => server.ssrLoadModule(`/src/pages/client/design-studio/${f}.ts`);
const [Z, K] = [await load('scanZones'), await load('garmentCapabilities')];
await server.close();
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : (fail++, console.log('FAIL', name)); };
const frame = { xc: 0, zc: -0.1 };
for (const [id, z] of Object.entries(Z.SCAN_ZONES)) {
  const entry = K.SCANNED_GARMENTS.find(e => e.id === id), rule = Z.scanZoneOf(z);
  const want = ['body', ...(z.sleeve ? ['sleeve'] : []), ...(z.collar ? ['collar'] : [])];
  t(`${id}: served, one welded part`, entry?.parts.length === 1);
  t(`${id}: declares exactly the traced zones`, entry?.capabilities.zones.join() === want.join());
  t(`${id}: stays approximate, never verified`, /approximate/.test(entry?.capabilities.regionAccuracy));
  t(`${id}: torso centre is body, front and back`, rule(0, 0, 0.1, frame) === 'body' && rule(0, 0, -0.3, frame) === 'body');
  if (z.sleeve) {
    t(`${id}: seam rows run top to bottom, left of right`, z.sleeve.every((r, i) => r[1] < 0 && r[2] > 0 && (!i || r[0] < z.sleeve[i - 1][0])));
    const [y, l, r] = z.sleeve[Math.floor(z.sleeve.length / 2)];
    t(`${id}: outside the seam is sleeve on both sides, front and back`, [0.1, -0.3].every(d => rule(l - 0.03, y, d, frame) === 'sleeve' && rule(r + 0.03, y, d, frame) === 'sleeve'));
    t(`${id}: inside the seam is not sleeve`, rule(l + 0.03, y, 0.1, frame) !== 'sleeve' && rule(r - 0.03, y, 0.1, frame) !== 'sleeve');
    t(`${id}: below the sleeve hem the flared body stays body`, rule(0.7, z.sleeve.at(-1)[0] - 0.05, 0.1, frame) === 'body');
  }
  if (z.collar) {
    const [y, half] = z.collar.back;
    t(`${id}: back neck band is collar, below and beside it is not`, rule(0, y + 0.01, -0.3, frame) === 'collar' && rule(0, y - 0.1, -0.3, frame) === 'body' && rule(half + 0.05, y + 0.01, -0.3, frame) !== 'collar');
    t(`${id}: front outline contains collar points`, z.collar.front.every(p => {
      const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
      for (let i = 1; i < 40; i++) for (let j = 1; j < 40; j++) {
        const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * i / 40, yy = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * j / 40;
        if (Z.inOutline(p, x, yy) && rule(x, yy, 0.2, frame) === 'collar') return true;
      }
      return false;
    }));
  }
}
t('seamAt interpolates between rows and stops at both ends', (() => { const rows = [[1, -0.4, 0.4], [0, -0.2, 0.2]]; return Z.seamAt(rows, 0.5).join() === `${-0.30000000000000004},${0.30000000000000004}` || Math.abs(Z.seamAt(rows, 0.5)[1] - 0.3) < 1e-9 && Z.seamAt(rows, 1.1) === null && Z.seamAt(rows, -0.1) === null; })());
console.log(`${pass} / ${pass + fail}`);
process.exit(fail ? 1 : 0);
