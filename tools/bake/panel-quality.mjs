// Reports flat-panel outline quality for every baked asset under public/studio-assets: extra subpaths (hanging remnants) and sharp spikes per panel.
//   node tools/bake/panel-quality.mjs [--max-spikes N]   exits 1 when an asset exceeds the limit
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../public/studio-assets');
const loops = d => d.split('M').slice(1).map(s => s.split(/[LZ]/).map(t => t.trim()).filter(Boolean).map(t => t.split(',').map(Number)));
const spikes = l => { let n = 0; for (let i = 0; i < l.length; i++) { const a = l[(i + l.length - 1) % l.length], b = l[i], c = l[(i + 1) % l.length], u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - b[0], c[1] - b[1]], lu = Math.hypot(...u), lv = Math.hypot(...v); if (lu < 1e-4 || lv < 1e-4 || lu > 0.04 || lv > 0.04) continue; if ((u[0] * v[0] + u[1] * v[1]) / (lu * lv) < -0.2) n++; } return n; };

export function quality(svg) {
  let frag = 0, spk = 0;
  for (const [, , d] of svg.matchAll(/data-panel="([^"]+)" d="([^"]+)"/g)) { const ls = loops(d); frag += ls.length - 1; spk += ls.reduce((t, l) => t + spikes(l), 0); }
  return { frag, spikes: spk };
}

if (process.argv[1]?.endsWith('panel-quality.mjs')) {
  const max = +(process.argv[process.argv.indexOf('--max-spikes') + 1] || 99);
  let bad = 0;
  for (const dir of fs.readdirSync(ROOT).sort()) {
    const f = path.join(ROOT, dir, 'panels_front.svg'), b = path.join(ROOT, dir, 'panels_back.svg');
    if (!fs.existsSync(f)) continue;
    const q = [f, b].filter(fs.existsSync).map(p => quality(fs.readFileSync(p, 'utf8')));
    const frag = q.reduce((t, x) => t + x.frag, 0), spk = q.reduce((t, x) => t + x.spikes, 0);
    if (spk > max) bad++;
    console.log(`${dir.padEnd(44)} fragments ${frag}  spikes ${spk}${spk > max ? '  <-- over limit' : ''}`);
  }
  process.exit(bad ? 1 : 0);
}
