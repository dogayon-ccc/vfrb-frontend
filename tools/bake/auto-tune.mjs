// Intake helper for a new short-sleeve Meshy top/dress GLB: tries a grid of armhole cuts with the real baker and ranks them by flat-panel cleanliness.
// Deterministic geometry only; it prints candidates, a person still looks at the winner (and decides collar/vneck options) before registering anything.
//   node tools/bake/auto-tune.mjs <source.glb> [--tag name] [--top 5]
import { bake, meshyTop } from './bake-asset.mjs';

const area = pts => Math.abs(pts.reduce((t, [x, y], i) => { const [x2, y2] = pts[(i + 1) % pts.length]; return t + x * y2 - x2 * y; }, 0)) / 2;
const loops = d => d.split('M').slice(1).map(s => s.split(/[LZ]/).map(t => t.trim()).filter(Boolean).map(t => t.split(',').map(Number)));

export function scorePanels(svg) {
  const paths = [...svg.matchAll(/data-panel="([^"]+)" d="([^"]+)"/g)].map(m => ({ name: m[1], loops: loops(m[2]) }));
  const total = paths.reduce((t, p) => t + p.loops.reduce((a, l) => a + area(l), 0), 0) || 1;
  const sleeves = paths.filter(p => /sleeve/.test(p.name));
  const body = paths.find(p => /^body/.test(p.name));
  const share = sleeves.reduce((t, p) => t + p.loops.reduce((a, l) => a + area(l), 0), 0) / total;
  const frag = sleeves.reduce((t, p) => t + p.loops.length - 1, 0) + (body ? body.loops.length - 1 : 0); // extra subpaths = hanging remnants
  const tiny = sleeves.filter(p => p.loops.reduce((a, l) => a + area(l), 0) / total < 0.01).length;
  return { frag, share: +share.toFixed(3), tiny, sleeves: sleeves.length, ok: frag === 0 && tiny === 0 && sleeves.length >= 2 && share > 0.04 && share < 0.3 };
}

if (process.argv[1]?.endsWith('auto-tune.mjs')) {
  const [glb, ...rest] = process.argv.slice(2), top = +(rest[rest.indexOf('--top') + 1] || 5);
  if (!glb) { console.error('usage: node tools/bake/auto-tune.mjs <source.glb> [--top N]'); process.exit(2); }
  const out = [];
  for (const ax of [0.15, 0.2, 0.25, 0.3, 0.35]) for (const ay of [-0.4, -0.1, 0.02, 0.2, 0.35]) for (const k of [0, 0.2, 0.35]) {
    try {
      const r = await bake('tune', glb, meshyTop('tune', { ax, ay, k }));
      const sc = scorePanels(r.files['panels_front.svg'].toString());
      out.push({ ax, ay, k, ...sc });
    } catch (e) { out.push({ ax, ay, k, ok: false, err: String(e.message).slice(0, 50) }); }
  }
  const good = out.filter(x => x.ok).sort((a, b) => a.frag - b.frag || Math.abs(a.share - 0.14) - Math.abs(b.share - 0.14));
  console.log(`${good.length}/${out.length} candidates are clean (one piece each, sleeves 4-30% of the area)`);
  good.slice(0, top).forEach(x => console.log(JSON.stringify(x)));
  if (!good.length) console.log('none clean: arms likely hang against the torso; this GLB needs an A-pose source');
}
