// `hem` is how far down the picture the body ends (long sleeves hang below it).
export interface MeshFront { url: string; hem: number }
// Worn front of a baked piece rendered from its own GLB, so sleeves and collar sit exactly where the model has them. Textures come from the same UV bake as 3D.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { modelUrl } from '../../../lib/modelUrl';
import { UvBaker } from './uvBake';
import { loadMapping } from './UvBakedGarmentMesh';
import { partMaterial } from './ScannedGarmentMesh';
import { clothMaterial } from './clothMaterial';
import { partColorOf, partHidden, renderArtLayer } from './panelFlat';
import type { PanelArt, UvBakedAsset } from './studioAssets';

let shared: THREE.WebGLRenderer | null = null; // one context: browsers drop old ones after about 16
let queue: Promise<unknown> = Promise.resolve(); // the two set pieces share it, so they take turns

const renderer = () => {
  if (!shared) {
    shared = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    shared.outputEncoding = THREE.sRGBEncoding;
  }
  return shared;
};

// Lowest point of the body near the middle, so a sleeve sliver at the side cannot stand in for the hem.
function torsoBottom(mesh: THREE.Mesh, cx: number, halfBand: number): number {
  const pos = mesh.geometry.attributes.position, v = new THREE.Vector3();
  let low = Infinity;
  for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); if (Math.abs(v.x - cx) < halfBand) low = Math.min(low, v.y); }
  return low;
}

async function draw(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>, art: PanelArt | null, height: number) {
  const [gltf, mapping] = await Promise.all([new GLTFLoader().loadAsync(modelUrl(asset.glb)), loadMapping(asset)]);
  const gl = renderer(), baker = new UvBaker(gl, mapping, { size: 1024 }), made: { dispose: () => void }[] = [baker];
  try {
    for (const view of ['front', 'back'] as const) {
      const blank = document.createElement('canvas'); blank.width = blank.height = 1;
      baker.setPanel(view, (await renderArtLayer(asset, art, view)) ?? blank);
    }
    const group = new THREE.Group(), { rotation, scale, position } = asset.transform;
    group.rotation.set(...(rotation as [number, number, number])); group.position.set(...(position as [number, number, number]));
    if (Array.isArray(scale)) group.scale.set(scale[0], scale[1], scale[2]); else group.scale.setScalar(scale);
    for (const p of asset.parts) {
      const geometry = (gltf.scene.getObjectByName(p.node) as THREE.Mesh | undefined)?.geometry;
      if (!geometry) continue;
      made.push(geometry);
      if (partHidden(asset, details, p.node)) continue;
      const map = baker.bake(p.node, partColorOf(asset, colors, p.node));
      const material = asset.cloth ? clothMaterial(map, 1024, p.span ?? 1, p.node === 'neck_band').material : partMaterial('#ffffff', {}, map);
      made.push(material);
      const mesh = new THREE.Mesh(geometry, material); mesh.name = p.node; group.add(mesh);
    }
    group.updateMatrixWorld(true);
    const torso = group.children.find(m => m.name === 'body'), scene = new THREE.Scene(), key = new THREE.DirectionalLight(0xffffff, 0.45);
    key.position.set(-1, 1.5, 3);
    scene.add(group, new THREE.HemisphereLight(0xffffff, 0x8c8c8c, 0.78), key);
    const box = new THREE.Box3().setFromObject(group), size = box.getSize(new THREE.Vector3());
    const cam = new THREE.OrthographicCamera(box.min.x, box.max.x, box.max.y, box.min.y, 0.01, 100);
    cam.position.z = box.max.z + 5;
    gl.setSize(Math.max(1, Math.round((height * size.x) / size.y)), height, false);
    gl.setClearColor(0x000000, 0);
    gl.render(scene, cam);
    const hem = torso ? (box.max.y - torsoBottom(torso as THREE.Mesh, (box.min.x + box.max.x) / 2, size.x * 0.2)) / size.y : 1;
    return { url: gl.domElement.toDataURL('image/png'), hem };
  } finally { made.forEach(m => m.dispose()); }
}

export function renderMeshFront(asset: UvBakedAsset, colors: Record<string, string>, details: Record<string, { show?: boolean }>, art: PanelArt | null, height: number): Promise<MeshFront> {
  const run = queue.then(() => draw(asset, colors, details, art, height));
  queue = run.catch(() => {});
  return run;
}
