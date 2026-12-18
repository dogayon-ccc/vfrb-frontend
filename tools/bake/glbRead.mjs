// Reads a binary glTF (Draco or plain) into plain arrays. Tooling only: nothing here is bundled into the app.
import fs from 'node:fs';
import draco3d from 'draco3d';

export function splitGlb(buf) {
  if (buf.toString('latin1', 0, 4) !== 'glTF') throw new Error('not a binary glTF file');
  const jl = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bo = 20 + jl + 8;
  return { json, bin: buf.subarray(bo, bo + buf.readUInt32LE(20 + jl)) };
}

const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function readAccessor(json, bin, idx) {
  const a = json.accessors[idx], bv = json.bufferViews[a.bufferView], T = COMP[a.componentType], n = NCOMP[a.type];
  const stride = bv.byteStride || T.BYTES_PER_ELEMENT * n, off = (bv.byteOffset || 0) + (a.byteOffset || 0);
  const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset);
  const get = { 5126: 'getFloat32', 5125: 'getUint32', 5123: 'getUint16', 5121: 'getUint8', 5122: 'getInt16', 5120: 'getInt8' }[a.componentType];
  for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) out[i * n + c] = dv[get](off + i * stride + c * T.BYTES_PER_ELEMENT, true);
  return out;
}

// Returns [{ name, material, position, normal, uv, index, matrix }] for every mesh node (world matrix: product of parent chain).
export async function readGarmentGlb(file) {
  const { json, bin } = splitGlb(fs.readFileSync(file));
  const dec = (json.extensionsUsed || []).includes('KHR_draco_mesh_compression') ? await draco3d.createDecoderModule({}) : null;
  const parents = new Map(); (json.nodes || []).forEach((n, i) => (n.children || []).forEach(c => parents.set(c, i)));
  const local = n => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
  };
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const world = i => { let m = local(json.nodes[i]); for (let p = parents.get(i); p !== undefined; p = parents.get(p)) m = mul(local(json.nodes[p]), m); return m; };
  const parts = [];
  for (let ni = 0; ni < json.nodes.length; ni++) {
    const node = json.nodes[ni]; if (node.mesh === undefined) continue;
    for (const prim of json.meshes[node.mesh].primitives) {
      const ext = prim.extensions?.KHR_draco_mesh_compression; let position, normal, uv, index;
      if (ext) {
        const bv = json.bufferViews[ext.bufferView], data = new Int8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength);
        const d = new dec.Decoder(), mesh = new dec.Mesh(); d.DecodeArrayToMesh(data, data.byteLength, mesh);
        const get = (key, n) => { const at = d.GetAttributeByUniqueId(mesh, ext.attributes[key]), arr = new dec.DracoFloat32Array(); d.GetAttributeFloatForAllPoints(mesh, at, arr); const o = new Float32Array(mesh.num_points() * n); for (let i = 0; i < o.length; i++) o[i] = arr.GetValue(i); dec.destroy(arr); return o; };
        position = get('POSITION', 3); normal = ext.attributes.NORMAL !== undefined ? get('NORMAL', 3) : null; uv = ext.attributes.TEXCOORD_0 !== undefined ? get('TEXCOORD_0', 2) : null;
        const nf = mesh.num_faces(), ia = new dec.DracoInt32Array(); index = new Uint32Array(nf * 3);
        for (let f = 0; f < nf; f++) { d.GetFaceFromMesh(mesh, f, ia); for (let k = 0; k < 3; k++) index[f * 3 + k] = ia.GetValue(k); }
        dec.destroy(ia); dec.destroy(mesh); dec.destroy(d);
      } else {
        position = readAccessor(json, bin, prim.attributes.POSITION);
        normal = prim.attributes.NORMAL !== undefined ? readAccessor(json, bin, prim.attributes.NORMAL) : null;
        uv = prim.attributes.TEXCOORD_0 !== undefined ? readAccessor(json, bin, prim.attributes.TEXCOORD_0) : null;
        index = prim.indices !== undefined ? Uint32Array.from(readAccessor(json, bin, prim.indices)) : Uint32Array.from({ length: position.length / 3 }, (_, i) => i);
      }
      parts.push({ name: node.name, material: prim.material !== undefined ? json.materials[prim.material].name : null, position, normal, uv, index, matrix: world(ni) });
    }
  }
  return { json, parts };
}

// Mean (x, z) of the part's vertices at each height: the centre line of a hollow ring.
export function axisTable(p, bins = 96) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < p.position.length / 3; i++) { lo = Math.min(lo, p.position[i * 3 + 1]); hi = Math.max(hi, p.position[i * 3 + 1]); }
  const sx = new Float64Array(bins), sz = new Float64Array(bins), n = new Float64Array(bins), at = y => Math.min(bins - 1, Math.max(0, Math.floor(((y - lo) / (hi - lo || 1)) * bins)));
  for (let i = 0; i < p.position.length / 3; i++) { const b = at(p.position[i * 3 + 1]); sx[b] += p.position[i * 3]; sz[b] += p.position[i * 3 + 2]; n[b]++; }
  return y => { const b = at(y); return [sx[b] / (n[b] || 1), sz[b] / (n[b] || 1)]; };
}

// Density-independent centre line for a slanted sleeve: per height the mid-range of x and z (5th..95th percentile), smoothed over neighbouring heights. Opt-in; axisTable stays the default so existing bakes keep their hashes.
export function axisTableRobust(p, bins = 48, win = 3) {
  let lo = Infinity, hi = -Infinity; const N = p.position.length / 3;
  for (let i = 0; i < N; i++) { lo = Math.min(lo, p.position[i * 3 + 1]); hi = Math.max(hi, p.position[i * 3 + 1]); }
  const at = y => Math.min(bins - 1, Math.max(0, Math.floor(((y - lo) / (hi - lo || 1)) * bins))), bx = Array.from({ length: bins }, () => []), bz = Array.from({ length: bins }, () => []);
  for (let i = 0; i < N; i++) { const b = at(p.position[i * 3 + 1]); bx[b].push(p.position[i * 3]); bz[b].push(p.position[i * 3 + 2]); }
  const mid = a => { if (!a.length) return NaN; a.sort((u, v) => u - v); return (a[Math.floor(a.length * 0.05)] + a[Math.min(a.length - 1, Math.floor(a.length * 0.95))]) / 2; };
  const rx = bx.map(mid), rz = bz.map(mid), fill = r => r.map((v, i) => { if (!Number.isNaN(v)) return v; let l = i, h = i; while (l >= 0 && Number.isNaN(r[l])) l--; while (h < bins && Number.isNaN(r[h])) h++; return l < 0 ? r[h] : h >= bins ? r[l] : (r[l] + r[h]) / 2; });
  const sm = r => { const f = fill(r); return f.map((_, i) => { let t = 0, n = 0; for (let k = Math.max(0, i - win); k <= Math.min(bins - 1, i + win); k++) { t += f[k]; n++; } return t / n; }); };
  const sx = sm(rx), sz = sm(rz);
  return y => { const b = at(y); return [sx[b], sz[b]]; };
}
