// Read-only GLB inventory. Usage: node tools/glb-inventory.mjs <out.json> <label=dir> [label=dir ...]
// Per file: SHA-256, size, meshes, nodes, triangles, materials, UV sets, textures, connected pieces and bounds.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const [out, ...roots] = process.argv.slice(2);
if (!out || !roots.length) { console.log('usage: node tools/glb-inventory.mjs <out.json> <label=dir> ...'); process.exit(1); }
const deps = { 'draco3d.decoder': await draco3d.createDecoderModule() };
try { deps['meshopt.decoder'] = (await import('meshoptimizer')).MeshoptDecoder; } catch { /* meshopt files then report an error */ }
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies(deps);
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.glb$/i.test(e.name) ? [path.join(d, e.name)] : []));

// Connected pieces after welding positions that coincide; pieces under 1% of the triangles are ignored as debris.
function pieces(pos, idx, size) {
  const n = pos.getCount(), parent = Int32Array.from({ length: n }, (_, i) => i), weld = new Map(), v = [0, 0, 0];
  const find = a => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const step = 4000 / (size || 2);
  for (let i = 0; i < n; i++) {
    pos.getElement(i, v);
    const k = `${Math.round(v[0] * step)},${Math.round(v[1] * step)},${Math.round(v[2] * step)}`;
    if (weld.has(k)) parent[find(i)] = find(weld.get(k)); else weld.set(k, i);
  }
  const count = idx ? idx.getCount() : n, at = i => (idx ? idx.getScalar(i) : i), sizes = new Map();
  for (let i = 0; i < count; i += 3) { parent[find(at(i))] = find(at(i + 1)); parent[find(at(i + 1))] = find(at(i + 2)); }
  for (let i = 0; i < count; i += 3) { const r = find(at(i)); sizes.set(r, (sizes.get(r) ?? 0) + 1); }
  return [...sizes.values()].filter(s => s > (count / 3) * 0.01).length;
}

const rows = [];
for (const spec of roots) {
  const [label, dir] = spec.split('=');
  for (const file of walk(dir).sort()) {
    const bytes = fs.readFileSync(file);
    const row = { source: label, file: path.relative(dir, file).split(path.sep).join('/'), sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
    try {
      const doc = await io.readBinary(new Uint8Array(bytes)), root = doc.getRoot();
      const prims = root.listMeshes().flatMap(m => m.listPrimitives().map(p => ({ mesh: m.getName(), p })));
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const { p } of prims) { const a = p.getAttribute('POSITION'), mn = a.getMinNormalized([]), mx = a.getMaxNormalized([]); for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], mn[k]); hi[k] = Math.max(hi[k], mx[k]); } }
      const size = Math.max(...hi.map((h, k) => h - lo[k]));
      Object.assign(row, {
        generator: root.getAsset().generator ?? '',
        nodes: root.listNodes().length, meshes: root.listMeshes().length, primitives: prims.length,
        meshNames: [...new Set(prims.map(x => x.mesh))],
        triangles: Math.round(prims.reduce((s, { p }) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)),
        materials: root.listMaterials().map(m => m.getName() || '(unnamed)'),
        uv0: prims.every(({ p }) => p.getAttribute('TEXCOORD_0')), uv1: prims.some(({ p }) => p.getAttribute('TEXCOORD_1')),
        normals: prims.every(({ p }) => p.getAttribute('NORMAL')),
        textures: root.listTextures().map(t => ({ mime: t.getMimeType(), size: t.getSize(), bytes: t.getImage()?.length ?? 0 })),
        pieces: prims.reduce((s, { p }) => s + pieces(p.getAttribute('POSITION'), p.getIndices(), size), 0),
        extensions: root.listExtensionsUsed().map(e => e.extensionName),
        bounds: [lo.map(v => +v.toFixed(3)), hi.map(v => +v.toFixed(3))],
      });
    } catch (e) { row.error = String(e.message ?? e).slice(0, 200); }
    rows.push(row);
  }
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
const uniq = new Set(rows.map(r => r.sha256)).size;
console.log(`${rows.length} files, ${uniq} unique, ${rows.filter(r => r.error).length} unreadable`);
