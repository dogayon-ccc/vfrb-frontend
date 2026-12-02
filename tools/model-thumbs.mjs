import { fileURLToPath as __f2p } from 'node:url';
// Thumbnails for the 3D model library, drawn from each model's real triangles (front view, flat neutral fabric, no WebGL).
// Run: node tools/model-thumbs.mjs <folder that holds the served /models files>. Writes public/studio-assets/model-thumbs/*.webp.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { createServer } from 'vite';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';

const root = __f2p(new URL('../', import.meta.url)), served = process.argv[2];
const server = await createServer({ configFile: false, root, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const { modelLibrary } = await server.ssrLoadModule('/src/pages/client/design-studio/modelCatalog.ts');
await server.close();
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
const fileFor = url => {
  const rel = decodeURIComponent(url.split('?')[0]).replace(/^\//, '');
  const tries = [path.join(root, 'public', rel), served && path.join(served, rel.replace(/^models\//, ''))];
  return tries.find(f => f && fs.existsSync(f));
};
const W = 640, OUT = path.join(root, 'public/studio-assets/model-thumbs'), manifest = {};
fs.mkdirSync(OUT, { recursive: true });
for (const card of modelLibrary()) {
  const file = fileFor(card.url);
  if (!file) { console.log('MISSING', card.url); process.exitCode = 1; continue; }
  const doc = await io.read(file), tris = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const m = node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'), idx = p.getIndices(), n = idx ? idx.getCount() : pos.getCount(), v = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        pos.getElement(idx ? idx.getScalar(i) : i, v);
        const [x, y, z] = v;
        tris.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
      }
    }
  }
  const lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (let i = 0; i < tris.length; i += 3) for (let a = 0; a < 2; a++) { lo[a] = Math.min(lo[a], tris[i + a]); hi[a] = Math.max(hi[a], tris[i + a]); }
  const s = (W - 40) / Math.max(hi[0] - lo[0], hi[1] - lo[1]), cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2;
  const rgba = Buffer.alloc(W * W * 4), depth = new Float64Array(W * W).fill(-Infinity);
  for (let t = 0; t < tris.length; t += 9) {
    const P = [0, 3, 6].map(o => [(tris[t + o] - cx) * s + W / 2, W / 2 - (tris[t + o + 1] - cy) * s, tris[t + o + 2] * s]);
    const [a, b, c] = P, area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (!area) continue;
    const u = [b[0] - a[0], a[1] - b[1], b[2] - a[2]], w = [c[0] - a[0], a[1] - c[1], c[2] - a[2]];
    const nx = u[1] * w[2] - u[2] * w[1], ny = u[2] * w[0] - u[0] * w[2], nz = u[0] * w[1] - u[1] * w[0];
    const light = 0.35 + 0.65 * Math.abs((nx * 0.3 + ny * 0.4 + nz * 0.866) / (Math.hypot(nx, ny, nz) || 1));
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); y <= Math.min(W - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); y++)
      for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); x <= Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); x++) {
        const px = x + 0.5, py = y + 0.5;
        const l0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area, l1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area, l2 = 1 - l0 - l1;
        if (l0 < 0 || l1 < 0 || l2 < 0) continue;
        const z = l0 * a[2] + l1 * b[2] + l2 * c[2], k = y * W + x;
        if (z <= depth[k]) continue;
        depth[k] = z;
        rgba.set([206 * light, 212 * light, 224 * light, 255].map(Math.round), k * 4);
      }
  }
  const name = path.basename(card.thumb);
  await sharp(rgba, { raw: { width: W, height: W, channels: 4 } }).resize(320, 320).webp({ quality: 82, alphaQuality: 90 }).toFile(path.join(OUT, name));
  manifest[name] = card.url;
  console.log(name, tris.length / 9);
}
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
