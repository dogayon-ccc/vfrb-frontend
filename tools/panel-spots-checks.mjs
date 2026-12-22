// Placement spots on the baked panels, checked against the real authored SVGs. Run: node tools/panel-spots-checks.mjs
import fs from 'node:fs';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const out = await build({ entryPoints: [new URL('src/pages/client/design-studio/panelSpots.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' });
const S = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const P = await import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [new URL('src/pages/client/design-studio/pilotPanels.ts', root).pathname.replace(/^\/([A-Z]:)/, '$1')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' })).outputFiles[0].text).toString('base64'));

const all = fs.readFileSync(new URL('src/pages/client/design-studio/studioAssets.ts', root), 'utf8'), asset = all.slice(all.indexOf("id: 'vfrb.scrub-top.pilot01'")); // frames of the scrub top, not the first asset in the file
const num = (side, k) => Number(new RegExp(`${side}: \\{ x0: ([-\\d.]+), x1: ([-\\d.]+), y0: ([-\\d.]+), y1: ([-\\d.]+) \\}`).exec(asset).slice(1)[k]);
const frames = Object.fromEntries(['front', 'back'].map(s => [s, { x0: num(s, 0), x1: num(s, 1), y0: num(s, 2), y1: num(s, 3) }]));
const dir = new URL('public/studio-assets/scrub-top-pilot01/', root);
const panels = [...P.parsePanelSvg(fs.readFileSync(new URL('panels_front.svg', dir), 'utf8')), ...P.parsePanelSvg(fs.readFileSync(new URL('panels_back.svg', dir), 'utf8'))];

let pass = 0, fail = 0;
const ok = (c, n) => { c ? pass++ : (fail++, console.log('FAIL', n)); };
const W = 1024, H = P.canvasSize(frames.front, W).height;
const front = S.panelSpots(panels, 'front', frames.front, W), back = S.panelSpots(panels, 'back', frames.back, W);
const by = (list, id) => list.find(s => s.id === id);

ok(front.length >= 6 && back.length >= 5, 'both sides get spots from the real panels');
ok(by(front, 'chest-wearer-left').cx > by(front, 'chest').cx && by(front, 'chest-wearer-right').cx < by(front, 'chest').cx, 'front: wearer-left chest is on the viewer right');
const bodyMid = by(front, 'chest').cx;
ok(by(front, 'sleeve-wearer-left').cx > bodyMid && by(front, 'sleeve-wearer-right').cx < bodyMid, 'front: the left sleeve panel sits on the viewer right (mirrored bake canvas)');
const backMid = by(back, 'back-centre').cx;
ok(by(back, 'sleeve-wearer-left').cx < backMid && by(back, 'sleeve-wearer-right').cx > backMid, 'back: the left sleeve panel sits on the viewer left');
for (const [side, list, h] of [['front', front, H], ['back', back, P.canvasSize(frames.back, W).height]]) {
  ok(list.every(s => s.cx - s.maxW / 2 >= -1 && s.cx + s.maxW / 2 <= W + 1 && s.cy - s.maxH / 2 >= -1 && s.cy + s.maxH / 2 <= h + 1), side + ': every spot box stays on the canvas');
  ok(list.every(s => s.maxW > 0 && s.maxH > 0), side + ': every spot has a positive size');
}
ok(by(front, 'chest').cy < by(front, 'lower-front').cy && by(back, 'upper-back').cy < by(back, 'lower-back').cy, 'spots run top to bottom');
ok(S.panelSpots(panels.filter(p => p.part !== 'sleeve_l'), 'front', frames.front, W).every(s => s.id !== 'sleeve-wearer-left'), 'a spot is offered only when its panel is drawn');
ok(S.panelSpots([], 'front', frames.front, W).length === 0, 'no body panel means no spots');
ok(S.spotScale(100, 50, { maxW: 200, maxH: 200 }) === 1 && S.spotScale(400, 50, { maxW: 200, maxH: 200 }) === 0.5, 'artwork is shrunk to fit, never enlarged');

// Bottoms: spots come from the leg and waistband panels of the real Meshy-derived assets.

// Laid-apart tops (asymmetric frames): every spot lands on the canvas and inside the piece it names.
const TOPS = ['polo', 'polo-male', 'polo-female', 'blouse', 'collarless-blazer', 'scrub-top-women', 'scrub-top-men', 'scrub-top-women-3q', 'blazer-long', 'blazer-3q', 'collarless-blazer-long', 'lab-coat-long'];
for (const n of TOPS) {
  const id = `vfrb.${n}-meshy.pilot01`, seg = all.slice(all.indexOf(`id: '${id}'`)), fr = side => { const m = new RegExp(`${side}: \\{ x0: ([-\\d.]+), x1: ([-\\d.]+), y0: ([-\\d.]+), y1: ([-\\d.]+) \\}`).exec(seg).slice(1).map(Number); return { x0: m[0], x1: m[1], y0: m[2], y1: m[3] }; };
  const d = new URL(`public/studio-assets/${n}-meshy-pilot01/`, root);
  for (const side of ['front', 'back']) {
    const ps = P.parsePanelSvg(fs.readFileSync(new URL(`panels_${side}.svg`, d), 'utf8')), list = S.panelSpots(ps, side, fr(side), W), h = P.canvasSize(fr(side), W).height;
    ok(list.length > 0 && list.every(s => s.cx - s.maxW / 2 >= -1 && s.cx + s.maxW / 2 <= W + 1 && s.cy - s.maxH / 2 >= -1 && s.cy + s.maxH / 2 <= h + 1), `${id} ${side}: spots stay on the canvas`);
    const body = ps.filter(p => p.part === 'body'), b = body.length ? P.bboxOf(body.map(p => p.d).join(' ')) : null, f = fr(side), k = W / (f.x1 - f.x0);
    if (side === 'front') { const sw = S.panelSpots(ps, side, fr(side), W, true), mid = by(sw, 'chest').cx; ok(by(sw, 'sleeve-wearer-left').cx > mid && by(sw, 'sleeve-wearer-right').cx < mid, `${id}: swapped labels put the wearer's left sleeve on the viewer right`); }
    if (b) for (const s of list.filter(s => ['chest', 'lower-front', 'upper-back', 'back-centre', 'lower-back'].includes(s.id)))
      ok(s.cy >= (f.y1 + b.y0) * k - 1 && s.cy <= (f.y1 + b.y1) * k + 1, `${id} ${side}: ${s.id} sits within the body piece's height`);
  }
}
for (const [id, dirName] of [['vfrb.pants-meshy.pilot01', 'pants-meshy-pilot01'], ['vfrb.shorts-meshy.pilot01', 'shorts-meshy-pilot01']]) {
  const seg = all.slice(all.indexOf(`id: '${id}'`)), fr = side => { const m = new RegExp(`${side}: \\{ x0: ([-\\d.]+), x1: ([-\\d.]+), y0: ([-\\d.]+), y1: ([-\\d.]+) \\}`).exec(seg).slice(1).map(Number); return { x0: m[0], x1: m[1], y0: m[2], y1: m[3] }; };
  const d = new URL(`public/studio-assets/${dirName}/`, root), ps = [...P.parsePanelSvg(fs.readFileSync(new URL('panels_front.svg', d), 'utf8')), ...P.parsePanelSvg(fs.readFileSync(new URL('panels_back.svg', d), 'utf8'))];
  for (const side of ['front', 'back']) {
    const list = S.panelSpots(ps, side, fr(side), W), h = P.canvasSize(fr(side), W).height;
    ok(['waistband', 'leg-l', 'leg-r'].every(k => by(list, k)), `${id} ${side}: waistband and both legs get spots`);
    ok(list.every(s => s.cx - s.maxW / 2 >= -1 && s.cx + s.maxW / 2 <= W + 1 && s.cy - s.maxH / 2 >= -1 && s.cy + s.maxH / 2 <= h + 1 && s.maxW > 0 && s.maxH > 0), `${id} ${side}: spot boxes stay on the canvas`);
    if (side === 'front') { const sw = S.panelSpots(ps, side, fr(side), W, true); ok(by(sw, 'leg-l').cx > by(sw, 'leg-r').cx, `${id}: swapped labels put the wearer's left leg on the viewer right`); }
    ok(by(list, 'waistband').cy < by(list, 'leg-l').cy && by(list, 'waistband').cy < by(list, 'leg-r').cy, `${id} ${side}: waistband is above the legs`);
  }
}
ok(P.partLabel({ lrSwap: true }, 'sleeve_l') === 'Right sleeve' && P.partLabel({ lrSwap: true }, 'leg_r') === 'Left leg' && P.partLabel({}, 'sleeve_l') === 'Left sleeve' && P.partLabel({ lrSwap: true }, 'body') === 'Body', 'partLabel swaps only left/right parts, only when lrSwap');

// Piece captions: one per major piece, wearer-side names, anchored inside the frame; the V-neck scrubs caption their neck piece.
const bundle = async f => import('data:text/javascript;base64,' + Buffer.from((await build({ entryPoints: [new URL('src/pages/client/design-studio/' + f, root).pathname.replace(/^\/([A-Z]:)/, '$1')], bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent' })).outputFiles[0].text).toString('base64'));
const C = await bundle('panelCaptions.ts'), X = await bundle('exportChecks.ts');
{
  const dir = 'public/studio-assets/scrub-top-women-meshy-pilot01', all = fs.readFileSync(new URL('src/pages/client/design-studio/studioAssets.ts', root), 'utf8'), seg = all.slice(all.indexOf("id: 'vfrb.scrub-top-women-meshy.pilot01'"));
  const m = /front: \{ x0: ([-\d.]+), x1: ([-\d.]+), y0: ([-\d.]+), y1: ([-\d.]+) \}/.exec(seg).slice(1).map(Number), f = { x0: m[0], x1: m[1], y0: m[2], y1: m[3] };
  const ps = P.parsePanelSvg(fs.readFileSync(new URL(dir + '/panels_front.svg', root), 'utf8')), caps = C.pieceCaptions(ps, f, 'front', { lrSwap: true });
  ok(caps.every(c => c.fx > 0 && c.fx < 1 && c.fy > 0 && c.fy <= 1.001), 'captions sit inside the frame');
  ok(['Front', 'Left sleeve', 'Right sleeve'].every(t => caps.some(c => c.text === t)), 'captions name the body and both sleeves');
  ok(caps.find(c => c.text === 'Left sleeve').fx > caps.find(c => c.text === 'Right sleeve').fx, 'the wearer\'s left sleeve caption sits on the viewer right');
  ok(ps.some(p => p.part === 'neck_inside') && !ps.some(p => p.part === 'collar'), 'the V-neck scrub has an inside-neck piece and no collar');
}
{
  const asset = { parts: [{ node: 'body' }, { node: 'sleeve_l' }, { node: 'chest_pocket', detail: 'pocket' }], lrSwap: true };
  ok(X.exportChecks(asset, {}, { front: [], back: [] }, false).some(c => c.level === 'warn' && /plain colour/.test(c.text)), 'export check: no artwork is flagged');
  const c = X.exportChecks(asset, { pocket: { show: false } }, { front: [{}, {}], back: [{}] }, true);
  ok(c.some(x => /front and back: 3 layers/.test(x.text)) && c.some(x => /chest pocket/.test(x.text)) && c.some(x => /reversed/.test(x.text)), 'export check: artwork count, hidden parts and mirror are stated');
}
console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
