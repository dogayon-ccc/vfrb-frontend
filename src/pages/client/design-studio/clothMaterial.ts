// Cloth shading for garments whose GLB carries fold, wrinkle and stitch data (_flat, _ao, _wr, _edge): weave relief, soft creases and hem stitching.
import * as THREE from 'three';
import { lookPixels, normalizeLook, TILE, DEFAULT_LOOK } from './fabricLooks';
import type { PreviewLook } from './previewLook';

const TILE_UNITS = 0.062; // model units covered by one weave tile at knit size 1
const textures = new Map<string, THREE.CanvasTexture>();

// Height tile to normal map. Ribbing (neck band) is its own relief; the standard look uses a fine jersey knit.
function weaveNormal(id: string): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = c.height = TILE;
  const px = id === 'rib' ? null : lookPixels(id === DEFAULT_LOOK ? 'jersey' : id);
  const height = (x: number, y: number) => { const i = (x + TILE) % TILE, j = (y + TILE) % TILE; return px ? px[(j * TILE + i) * 4] / 255 : 0.5 + 0.5 * Math.cos((2 * Math.PI * i) / 12) * 0.35; };
  const raw = new Float32Array(TILE * TILE), blur = (x: number, y: number) => raw[((y + TILE) % TILE) * TILE + ((x + TILE) % TILE)];
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) raw[y * TILE + x] = (height(x, y) * 2 + height(x - 1, y) + height(x + 1, y) + height(x, y - 1) + height(x, y + 1)) / 6;
  const g = c.getContext('2d')!, img = g.createImageData(TILE, TILE), gain = px ? 5 : 9;
  for (let y = 0; y < TILE; y++) for (let x = 0; x < TILE; x++) {
    const dx = (blur(x + 1, y) - blur(x - 1, y)) * gain, dy = (blur(x, y + 1) - blur(x, y - 1)) * gain, len = Math.hypot(dx, dy, 1);
    img.data.set([(-dx / len * 0.5 + 0.5) * 255, (dy / len * 0.5 + 0.5) * 255, (1 / len * 0.5 + 0.5) * 255, 255], (y * TILE + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return c;
}

// three r150 gives every map on a material the `map` uv transform, so the weave is tiled inside a canvas that matches the baked map.
function tiledWeave(id: string, size: number, span: number, knit: number): THREE.CanvasTexture {
  const tiles = Math.max(1, Math.round(span / (TILE_UNITS * knit))), key = `${id}:${size}:${tiles}`;
  let t = textures.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d')!, k = size / tiles / TILE;
    g.scale(k, k); g.fillStyle = g.createPattern(weaveNormal(id), 'repeat')!; g.fillRect(0, 0, size / k, size / k);
    t = new THREE.CanvasTexture(c); t.flipY = false;
    textures.set(key, t);
    if (textures.size > 24) { const old = textures.keys().next().value as string; textures.get(old)!.dispose(); textures.delete(old); }
  }
  return t;
}

const VERT_PARS = 'attribute vec2 _flat;\nattribute float _ao;\nattribute float _wr;\nattribute vec2 _edge;\nvarying vec2 vFlat;\nvarying float vAoC;\nvarying float vWr;\nvarying vec2 vEdge;\n';
const FRAG_PARS = `varying vec2 vFlat; varying float vAoC; varying float vWr; varying vec2 vEdge;
uniform float uWrinkle; uniform float uFold;
float crease(vec2 p){ return 0.6*sin(dot(p,vec2(31.0,57.0)) + 2.3*sin(p.x*11.0+p.y*6.0)) + 0.4*sin(dot(p,vec2(-47.0,29.0)) + 1.8*sin(p.y*13.0-p.x*5.0)); }
`;
const COLOUR = `#include <color_fragment>
float wr = crease(vFlat);
diffuseColor.rgb *= mix(1.0, vAoC, uFold);
diffuseColor.rgb *= 1.0 - uFold * uWrinkle * vWr * 0.07 * (0.5 - 0.5 * wr);
float aa = max(fwidth(vEdge.x), 0.0004);
float rows = max(1.0 - smoothstep(0.0014, 0.0014 + aa, abs(vEdge.x - 0.026)), 1.0 - smoothstep(0.0014, 0.0014 + aa, abs(vEdge.x - 0.040)));
float dash = step(fract(vEdge.y / 0.0125), 0.7);
float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
vec3 thread = lum > 0.3 ? diffuseColor.rgb * 0.62 : diffuseColor.rgb * 1.5 + 0.035;
diffuseColor.rgb = mix(diffuseColor.rgb, thread, rows * dash * 0.85);`;
// Screen-space bump from the analytic crease height, so creases stay smooth at any zoom.
const BUMP = `#include <normal_fragment_maps>
{ float h = crease(vFlat) * vWr * uWrinkle * 0.0042; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`;

export interface Cloth { material: THREE.MeshPhysicalMaterial; apply: (look: string | undefined, view: PreviewLook) => void }

export function clothMaterial(map: THREE.Texture, size: number, span: number, rib: boolean): Cloth {
  const uniforms = { uWrinkle: { value: 0.5 }, uFold: { value: 1 } };
  const material = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map, roughness: 0.9, metalness: 0, specularIntensity: 0.18, sheen: 0.45, sheenRoughness: 0.55, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide });
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = VERT_PARS + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = _flat; vAoC = _ao; vWr = _wr; vEdge = _edge;');
    sh.fragmentShader = FRAG_PARS + sh.fragmentShader.replace('#include <color_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP)
      // The sheen takes the painted colour; a white sheen veils dark cloth.
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_SHEEN\nmaterial.sheenColor *= diffuseColor.rgb;\n#endif');
  };
  material.customProgramCacheKey = () => 'vfrb-cloth-v1';
  return {
    material,
    apply: (look, view) => {
      const id = rib ? 'rib' : normalizeLook(look), had = !!material.normalMap;
      material.normalMap = tiledWeave(id, size, span, view.knit);
      material.normalScale.set(view.weave * (rib ? 1.1 : 0.9), view.weave * (rib ? 1.1 : 0.9));
      material.roughness = id === 'poplin' ? 0.74 : id === 'scrub' ? 0.7 : 0.9;
      uniforms.uWrinkle.value = view.wrinkles; uniforms.uFold.value = view.folds ? 1 : 0;
      if (!had) material.needsUpdate = true;
    },
  };
}
