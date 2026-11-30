// Puts 2D artwork on a model's own surface: placed once against the whole garment, then clipped per part to faces that point
// toward that side, so a back print can never show on the inside of an open front.
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';

export const DECAL_DEPTH = 0.22, DECAL_LIFT = 0.03, OPENING_GAP = 0.15, MIN_FACING = 0.12;
export interface Placement { key: string; side: 'front' | 'back'; out: 1 | -1; position: [number, number, number]; rotation: [number, number, number]; scale: [number, number, number]; tex: any }

const GRID = [-0.45, -0.25, 0, 0.25, 0.45];

// The surface depth to project onto: the centre hit, unless the centre looks through an opening (a much nearer surface rings it).
export function surfaceDepth(probes: THREE.Mesh[], x: number, y: number, w: number, h: number, out: 1 | -1): number | null {
  const ray = new THREE.Raycaster();
  const hit = (px: number, py: number) => { ray.set(new THREE.Vector3(px, py, out * 5), new THREE.Vector3(0, 0, -out)); return ray.intersectObjects(probes, false)[0]?.point.z; };
  const centre = hit(x, y);
  let near: number | undefined = centre;
  for (const gx of GRID) for (const gy of GRID) { const z = hit(x + gx * w, y + gy * h); if (z !== undefined && (near === undefined || out * z > out * near)) near = z; }
  if (near === undefined) return null;
  return centre !== undefined && out * (near - centre) < OPENING_GAP ? centre : near;
}

// Overlay coordinates are relative to the 2D sketch's body: width follows the torso, height follows the whole garment.
export function placeArtwork(geometries: THREE.BufferGeometry[], decals: { front: any[]; back: any[] }, frame: { x0: number; x1: number; y0: number; y1: number }, torso: number): Placement[] {
  if (!geometries.length || !(decals.front.length + decals.back.length)) return [];
  const box = new THREE.Box3();
  for (const g of geometries) { g.computeBoundingBox(); box.union(g.boundingBox!); }
  const height = box.max.y - box.min.y, fw = frame.x1 - frame.x0, fh = frame.y1 - frame.y0, cx = (frame.x0 + frame.x1) / 2, k = (2 * torso) / fw;
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const probes = geometries.map(g => new THREE.Mesh(g, material));
  const placed = (['front', 'back'] as const).flatMap(side => decals[side].map((d, i): Placement | null => {
    const out = side === 'front' ? 1 : -1, x = out * (d.cx - cx) * k, y = box.max.y - ((d.cy - frame.y0) / fh) * height, w = d.w * k, h = d.h * k;
    const z = surfaceDepth(probes, x, y, w, h, out);
    return z === null ? null : { key: `${side}${i}`, side, out, tex: d.tex, position: [x, y, z + out * DECAL_LIFT], rotation: [0, out === 1 ? 0 : Math.PI, 0], scale: [w, h, DECAL_DEPTH] };
  }));
  material.dispose();
  return placed.filter((p): p is Placement => !!p);
}

// +1 when a mesh's normals point out of the garment, -1 when it was exported inside-out (cloth is drawn double-sided, so colour hides
// it). Decided by vote: rays from the front, back and both sides should each meet a surface whose normal faces the ray.
const orientations = new WeakMap<THREE.BufferGeometry, 1 | -1>();
export function orientationOf(geometry: THREE.BufferGeometry): 1 | -1 {
  const known = orientations.get(geometry); if (known) return known;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!, size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), nor = geometry.getAttribute('normal') as THREE.BufferAttribute;
  let vote = 0;
  for (const axis of ['z', 'x'] as const) for (const from of [1, -1]) for (const u of [-0.3, -0.12, 0.12, 0.3]) for (const v of [-0.3, -0.1, 0.1, 0.3]) {
    const origin = new THREE.Vector3(mid.x + u * size.x, mid.y + v * size.y, mid.z + u * size.z), dir = new THREE.Vector3();
    origin[axis] = mid[axis] + from * (size[axis] + 5); dir[axis] = -from;
    ray.set(origin, dir);
    const hit = ray.intersectObject(mesh, false)[0]; if (!hit?.face) continue;
    const { a, b, c } = hit.face, n = new THREE.Vector3();
    for (const i of [a, b, c]) n.add(new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)));
    vote += Math.sign(n[axis] * from);
  }
  (mesh.material as THREE.Material).dispose();
  const out = vote < 0 ? -1 : 1;
  orientations.set(geometry, out);
  return out;
}

// The part of one mesh that a placement covers, keeping only triangles that face the projection side. Null when nothing is covered.
export function facingDecal(geometry: THREE.BufferGeometry, p: Placement): THREE.BufferGeometry | null {
  const mesh = new THREE.Mesh(geometry);
  const full = new DecalGeometry(mesh, new THREE.Vector3(...p.position), new THREE.Euler(...p.rotation), new THREE.Vector3(...p.scale));
  const [pos, nor, uv] = ['position', 'normal', 'uv'].map(n => full.getAttribute(n) as THREE.BufferAttribute);
  const way = orientationOf(geometry), keep: number[] = [];
  for (let t = 0; t + 2 < (pos?.count ?? 0); t += 3) {
    const n = new THREE.Vector3(nor.getX(t) + nor.getX(t + 1) + nor.getX(t + 2), nor.getY(t) + nor.getY(t + 1) + nor.getY(t + 2), nor.getZ(t) + nor.getZ(t + 1) + nor.getZ(t + 2));
    // An inside-out mesh has its winding reversed too: swap two corners so the single-sided print still faces out.
    if (n.lengthSq() > 0 && way * p.out * n.normalize().z > MIN_FACING) keep.push(t, way === 1 ? t + 1 : t + 2, way === 1 ? t + 2 : t + 1);
  }
  if (!keep.length) { full.dispose(); return null; }
  const clipped = new THREE.BufferGeometry();
  for (const [name, attr, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2]] as const) {
    const a = new Float32Array(keep.length * size);
    const sign = name === 'normal' ? way : 1;
    keep.forEach((v, i) => { a[i * size] = sign * attr.getX(v); a[i * size + 1] = sign * attr.getY(v); if (size === 3) a[i * size + 2] = sign * attr.getZ(v); });
    clipped.setAttribute(name, new THREE.BufferAttribute(a, size));
  }
  full.dispose();
  return clipped;
}
