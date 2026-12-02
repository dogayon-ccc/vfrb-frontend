import { fileURLToPath as __f2p } from 'node:url';
// 3D artwork placement on real geometry: openings, front/back isolation and multi-part garments. Run: node tools/surface-decal-checks.mjs
import { createServer } from 'vite';
const server = await createServer({ configFile: false, root: __f2p(new URL('../', import.meta.url)), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true }, ssr: { noExternal: ['three'] } });
const S = await server.ssrLoadModule('/src/pages/client/design-studio/surfaceDecals.ts');
const THREE = await server.ssrLoadModule('three');
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'ok ' : 'FAIL'} ${name}`); };
const wall = (w, h, x, y, z, facing) => { const g = new THREE.PlaneGeometry(w, h, 24, 24); if (facing < 0) g.rotateY(Math.PI); g.translate(x, y, z); return g; };
const frame = { x0: 0, x1: 100, y0: 0, y1: 200 }, mark = { cx: 50, cy: 100, w: 20, h: 20, tex: null };
// A jacket: two front halves with a gap, a back panel (outer face backwards, inner face forwards).
const frontL = wall(0.9, 2, -0.55, 0, 0.2, 1), frontR = wall(0.9, 2, 0.55, 0, 0.2, 1), backOuter = wall(2, 2, 0, 0, -0.2, -1), backInner = wall(2, 2, 0, 0, -0.19, 1);
const jacket = [frontL, frontR, backOuter, backInner];
const [front] = S.placeArtwork(jacket, { front: [mark], back: [] }, frame, 0.9), [back] = S.placeArtwork(jacket, { front: [], back: [mark] }, frame, 0.9);
t('open front: the front print sits at the outer front surface, not inside the back', Math.abs(front.position[2] - (0.2 + S.DECAL_LIFT)) < 1e-6);
t('back print sits on the outer back', Math.abs(back.position[2] - (-0.2 - S.DECAL_LIFT)) < 1e-6);
t('back print never covers the inner face seen through the opening', S.facingDecal(backInner, back) === null && S.facingDecal(backOuter, back) !== null);
t('front print never covers the back panel', S.facingDecal(backOuter, front) === null && S.facingDecal(backInner, front) === null);
const wide = { ...mark, w: 40 }, [straddle] = S.placeArtwork(jacket, { front: [wide], back: [] }, frame, 0.9);
t('a wide print lands on both front halves', !!S.facingDecal(frontL, straddle) && !!S.facingDecal(frontR, straddle));
// A skirt made of two stacked meshes: height is measured over the whole garment, not each part.
const band = wall(1, 0.2, 0, 0.9, 0.1, 1), cloth = wall(1, 1.8, 0, -0.1, 0.1, 1);
const [low] = S.placeArtwork([band, cloth], { front: [{ ...mark, cy: 150 }], back: [] }, frame, 0.5);
t('multi-part: one position from the union box', Math.abs(low.position[1] - -0.5) < 1e-6 && !!S.facingDecal(cloth, low) && S.facingDecal(band, low) === null);
t('artwork beside the garment is dropped, not floated', S.placeArtwork([cloth], { front: [{ ...mark, cx: 500 }], back: [] }, frame, 0.5).length === 0);
t('no artwork, no work', S.placeArtwork(jacket, { front: [], back: [] }, frame, 0.9).length === 0);
// A tube exported inside-out (winding and normals reversed) still takes both prints, facing outwards.
const tube = new THREE.CylinderGeometry(0.4, 0.4, 2, 48, 24, true);
const inside = tube.clone(), ix = inside.index.array;
for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]];
const nn = inside.attributes.normal.array; for (let i = 0; i < nn.length; i++) nn[i] = -nn[i];
t('orientation is read from the geometry', S.orientationOf(tube) === 1 && S.orientationOf(inside) === -1);
const [on] = S.placeArtwork([inside], { front: [mark], back: [] }, frame, 0.5), art = S.facingDecal(inside, on);
const outward = g => { const p = g.attributes.position, a = new THREE.Vector3().fromBufferAttribute(p, 0), b = new THREE.Vector3().fromBufferAttribute(p, 1), c = new THREE.Vector3().fromBufferAttribute(p, 2); return b.sub(a).cross(c.sub(a)).z > 0 && g.attributes.normal.getZ(0) > 0; };
t('inside-out mesh: the front print exists and faces the viewer', !!art && outward(art));
await server.close();
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
