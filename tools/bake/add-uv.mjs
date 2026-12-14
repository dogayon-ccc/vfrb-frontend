// Gives an untextured geometry-only GLB (Meshy mesh export: POSITION + indices only) normals and a planar front/back UV layout, so the baker can map flat panels onto it.
// The mesh shape is not touched: vertices are only duplicated per triangle, so every triangle owns its UV. Front-facing triangles land in the left half of the atlas, back-facing ones in the right.
//   node tools/bake/add-uv.mjs <in.glb> <out.glb>
import fs from 'node:fs';
import { splitGlb } from './glbRead.mjs';

export function addUv(buf) {
  const { json, bin } = splitGlb(buf), a = json.accessors, bv = json.bufferViews, prim = json.meshes[0].primitives[0];
  if (prim.attributes.NORMAL !== undefined || prim.attributes.TEXCOORD_0 !== undefined) throw new Error('already has normals or UVs');
  const pa = a[prim.attributes.POSITION], ia = a[prim.indices];
  const P = new Float32Array(bin.buffer.slice(bin.byteOffset + (bv[pa.bufferView].byteOffset || 0), bin.byteOffset + (bv[pa.bufferView].byteOffset || 0) + pa.count * 12));
  const I = ia.componentType === 5125 ? new Uint32Array(bin.buffer.slice(bin.byteOffset + (bv[ia.bufferView].byteOffset || 0), bin.byteOffset + (bv[ia.bufferView].byteOffset || 0) + ia.count * 4)) : Uint16Array.from(new Uint16Array(bin.buffer.slice(bin.byteOffset + (bv[ia.bufferView].byteOffset || 0), bin.byteOffset + (bv[ia.bufferView].byteOffset || 0) + ia.count * 2)));
  const nT = I.length / 3, key = i => `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
  const smooth = new Map(), fn = new Float32Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const [i0, i1, i2] = [I[t * 3], I[t * 3 + 1], I[t * 3 + 2]], e1 = [0, 1, 2].map(k => P[i1 * 3 + k] - P[i0 * 3 + k]), e2 = [0, 1, 2].map(k => P[i2 * 3 + k] - P[i0 * 3 + k]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    fn.set(n, t * 3); for (const i of [i0, i1, i2]) { const s = smooth.get(key(i)) ?? [0, 0, 0]; for (let k = 0; k < 3; k++) s[k] += n[k]; smooth.set(key(i), s); }
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
  // A vertex is shared by every triangle that sees it from the same side, so the file stays small; only the front/back boundary duplicates vertices.
  const ids = new Map(), pl = [], nl = [], ul = [], idx = new Uint32Array(nT * 3);
  for (let t = 0; t < nT; t++) {
    const front = fn[t * 3 + 2] >= 0;
    for (let c = 0; c < 3; c++) {
      const i = I[t * 3 + c], k = key(i) + (front ? 'f' : 'b');
      let id = ids.get(k);
      if (id === undefined) {
        id = pl.length / 3; ids.set(k, id); const s = smooth.get(key(i)), l = Math.hypot(...s) || 1;
        pl.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nl.push(s[0] / l, s[1] / l, s[2] / l);
        const u = ((front ? P[i * 3] : -P[i * 3]) - (front ? x0 : -x1)) / (x1 - x0);
        ul.push((front ? 0 : 0.5) + u * 0.5, (P[i * 3 + 1] - y0) / (y1 - y0));
      }
      idx[t * 3 + c] = id;
    }
  }
  const pos = Float32Array.from(pl), nor = Float32Array.from(nl), uv = Float32Array.from(ul), nV = pos.length / 3;
  const chunks = [pos, nor, uv, idx].map(x => Buffer.from(x.buffer)), views = [], accs = [];
  let off = 0; chunks.forEach((b, k) => { views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target: k === 3 ? 34963 : 34962 }); off += b.length; });
  const mn = [x0, y0, Infinity], mx = [x1, y1, -Infinity]; for (let i = 2; i < pos.length; i += 3) { mn[2] = Math.min(mn[2], pos[i]); mx[2] = Math.max(mx[2], pos[i]); }
  accs.push({ bufferView: 0, componentType: 5126, count: nV, type: 'VEC3', min: mn, max: mx }, { bufferView: 1, componentType: 5126, count: nV, type: 'VEC3' }, { bufferView: 2, componentType: 5126, count: nV, type: 'VEC2' }, { bufferView: 3, componentType: 5125, count: nT * 3, type: 'SCALAR' });
  const out = { asset: { version: '2.0', generator: 'vfrb add-uv.mjs (planar UV, geometry unchanged)' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: json.nodes[0].name || 'mesh_node' }], meshes: [{ name: 'mesh', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }], accessors: accs, bufferViews: views, buffers: [{ byteLength: off }] };
  let js = Buffer.from(JSON.stringify(out)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 0x20)]);
  const body = Buffer.concat(chunks), pad = Buffer.alloc((4 - body.length % 4) % 4), bl = body.length + pad.length, total = 12 + 8 + js.length + 8 + bl;
  const h = Buffer.alloc(12); h.write('glTF', 0, 'latin1'); h.writeUInt32LE(2, 4); h.writeUInt32LE(total, 8);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.write('JSON', 4, 'latin1'); const bh = Buffer.alloc(8); bh.writeUInt32LE(bl, 0); bh.write('BIN\0', 4, 'latin1');
  return Buffer.concat([h, jh, js, bh, body, pad]);
}

if (process.argv[1]?.endsWith('add-uv.mjs')) {
  const [i, o] = process.argv.slice(2); if (!i || !o) { console.error('usage: node tools/bake/add-uv.mjs <in.glb> <out.glb>'); process.exit(2); }
  fs.writeFileSync(o, addUv(fs.readFileSync(i))); console.log(`wrote ${o}`);
}
