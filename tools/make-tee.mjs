// Builds VFRB's own T-shirt assets into public/studio-assets/tee-<cut>/. Run: node tools/make-tee.mjs (add --check to verify without writing).
import fs from 'node:fs';
import { buildCut } from './tee/build.mjs';

const check = process.argv.includes('--check');
const out = new URL('../public/studio-assets/', import.meta.url);
let stale = 0;
const info = {};
for (const cut of ['mens', 'womens', 'long']) {
  const a = buildCut(cut), dir = new URL(`tee-${cut}/`, out);
  const files = { 'tee.glb': a.glb, 'mapping_manifest.json': Buffer.from(a.manifest), 'panels_front.svg': Buffer.from(a.svg.front), 'panels_back.svg': Buffer.from(a.svg.back) };
  for (const [name, bytes] of Object.entries(files)) {
    const path = new URL(name, dir);
    if (check) { const have = fs.existsSync(path) ? fs.readFileSync(path) : null; if (!have || !(name.endsWith('.svg') ? Buffer.from(have.filter(b => b !== 13)) : have).equals(bytes)) { stale++; console.log(`STALE tee-${cut}/${name}`); } }
    else { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path, bytes); }
  }
  info[cut] = { hashes: a.hashes, frames: a.frames, spans: a.spans, box: a.box, triangles: a.triangles, kb: Math.round(a.glb.length / 1024), manifestKb: Math.round(a.manifest.length / 1024) };
}
console.log(JSON.stringify(info));
if (check) { console.log(stale ? `${stale} file(s) differ` : 'T-shirt assets match the generator'); process.exit(stale ? 1 : 0); }
