// Checks for the baked-panel artwork contract and its wiring into the main Studio. Run: node tools/panel-art-checks.mjs
import fs from 'node:fs';
import ts from 'typescript';
import { panelSources } from './panel-sources.mjs';

const root = new URL('../', import.meta.url);
const text = p => fs.readFileSync(new URL(p, root), 'utf8').replace(/\r\n/g, '\n');
const load = p => import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(text(p), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64'));
const A = await load('src/pages/client/design-studio/studioAssets.ts');
let pass = 0, fail = 0;
const ok = (c, name) => { if (c) pass++; else { fail++; console.log('FAIL ' + name); } };
const obj = i => ({ type: 'Text', text: 't' + i, left: i, top: i });

ok(A.cleanPanelArt(null) === null && A.cleanPanelArt('x') === null && A.cleanPanelArt([]) === null, 'non-objects are dropped');
ok(A.cleanPanelArt({ front: [], back: [] }) === null, 'an empty bundle is dropped (old records keep their shape)');
const good = A.cleanPanelArt({ front: [obj(1)], back: [obj(2), obj(3)] });
ok(good && good.front.length === 1 && good.back.length === 2, 'a valid bundle round-trips');
ok(A.cleanPanelArt({ front: [obj(1)] })?.back.length === 0, 'a missing side becomes empty');
ok(A.cleanPanelArt({ front: [1, 'a'], back: [] }) === null, 'non-object entries drop the bundle');
ok(A.cleanPanelArt({ front: [[1]], back: [] }) === null, 'array entries drop the bundle');
ok(A.cleanPanelArt({ front: Array.from({ length: A.PANEL_ART_MAX_OBJECTS + 1 }, (_, i) => obj(i)), back: [] }) === null, 'more than the object cap is dropped');
ok(A.cleanPanelArt({ front: Array.from({ length: A.PANEL_ART_MAX_OBJECTS }, (_, i) => obj(i)), back: [] }) !== null, 'exactly the cap is kept');
ok(A.cleanPanelArt({ front: [{ src: 'x'.repeat(A.PANEL_ART_MAX_BYTES) }], back: [] }) === null, 'over the byte cap is dropped');
ok(A.panelArtBytes(null) === 0 && A.panelArtBytes(good) > 0, 'panelArtBytes measures the bundle');

const ser = text('src/pages/client/design-studio/designSerialization.ts');
ok(/baked \? cleanPanelArt\(\(cfg as any\)\.panelArt\) : null/.test(ser), 'serializeDesign writes panelArt only for a baked garment');
ok(/bakedAssetForDesign\(cfg as any, \{ front: frontOverlays, back: backOverlays \}\) \? cleanPanelArt\(sc\.panelArt\) : null/.test(ser), 'deserializeDesign reads panelArt only for a baked garment');
ok(/return \{ cfg, overlays, frontOverlays, backOverlays, panelArt \}/.test(ser), 'deserializeDesign returns panelArt');

const ds = text('src/pages/client/DesignStudio.tsx');
ok((ds.match(/restorePanelArt\(panelArt\)/g) ?? []).length === 3, 'all three restore sites (browser copy, account draft, set piece) reopen the panels with the saved art');
ok(/serializeDesign\(\{ \.\.\.cfg, panelArt: panelArtRef\.current \}/.test(ds), 'the one snapshot serializer carries the panel art');
ok(/\[cfg, locked, editTick, panelTick\]/.test(ds), 'autosave and the Unsaved check re-run when artwork changes');
ok(/panelApi\.current\?\.preview\('front'\) \?\? exportPNG\(\)/.test(ds), 'the draft thumbnail comes from the panels for a baked garment');
ok(/if \(bakedRef\.current\) \{\s+const f = await renderBakedFaces/.test(ds), 'the order preview is drawn from the design data for a baked garment');
ok(/captureExportFaces = useCallback\(\(\) => whileSwapping\(async \(\) => \{\s+if \(bakedRef\.current\)/.test(ds), 'PNG and PDF export use the baked renderer, not the hidden silhouette canvas');
ok(/const otherBaked = bakedAssetForDesign/.test(ds), 'a baked set piece that is not on the canvas keeps its colours and artwork in the order preview');
ok(/Print files are not available for this garment/.test(ds), 'print files are refused for an uncalibrated baked garment');
ok(/renderBakedFace\(asset/.test(text('src/pages/client/design-studio/SetView2D.tsx')), 'the set preview draws a baked piece from its design');
ok(!/(uvBakedAssetFor|bakedAssetForDesign)\(.*allowPending/.test(ds), 'the Studio does not bypass the rights gate');

const ws = panelSources();
ok(!/localStorage/.test(ws), 'the shared workspace never touches localStorage (hosts own persistence)');
ok(/PANEL_ART_MAX_OBJECTS/.test(ws), 'the workspace enforces the artwork count cap when adding');

// bboxOf (gap-fill box for the rectangular pocket parts)
const bboxSrc = text('src/pages/client/design-studio/pilotPanels.ts').match(/export function bboxOf[\s\S]*?\n}\n/)[0].replace('export function bboxOf(d: string): Frame | null', 'function bboxOf(d)').replace(/let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;/, 'let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;');
const bboxOf = new Function(`${bboxSrc}; return bboxOf;`)();
const bb = bboxOf('M -0.2 0.1 L 0.3 0.1 L 0.3 0.5 L -0.2 0.5 Z');
ok(bb && bb.x0 === -0.2 && bb.x1 === 0.3 && bb.y0 === 0.1 && bb.y1 === 0.5, 'bboxOf reads an M/L/Z path');
ok(bboxOf('') === null && bboxOf('M 1') === null, 'bboxOf rejects empty or odd coordinate lists');
ok(bboxOf('M 1e-3 2 L 3 4 Z') !== null, 'bboxOf reads exponent numbers');

// pocketBackings: against the real Pilot 01 front panels, the body colour must back every pocket row band across the body's own width.
const PP = await import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(text('src/pages/client/design-studio/pilotPanels.ts').replace(/^import .*$/m, 'const cleanAssetRef = () => null;'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText).toString('base64'));
const frontSvg = fs.readFileSync(new URL('public/studio-assets/scrub-top-pilot01/panels_front.svg', root), 'utf8');
const realPanels = PP.parsePanelSvg(frontSvg);
const backs = PP.pocketBackings(realPanels, new Set(['chest_pocket', 'lower_pockets']));
const bodyBox = bboxOf(realPanels.find(p => p.part === 'body').d);
ok(backs.length === 2, 'one backing band per pocket part on the real front panels');
ok(backs.every(b => b.x0 === bodyBox.x0 && b.x1 === bodyBox.x1 && b.y0 >= bodyBox.y0 && b.y1 <= bodyBox.y1), 'backing bands span the body width and stay inside the body box');
ok(PP.pocketBackings(realPanels.filter(p => p.part !== 'body'), new Set(['chest_pocket'])).length === 0, 'no body panel, no backing');
ok(PP.pocketBackings(realPanels.filter(p => p.part !== 'chest_pocket' && p.part !== 'lower_pockets'), new Set(['chest_pocket', 'lower_pockets'])).length === 0, 'a hidden pocket gets no backing');

// The Studio must not leak dead tools or a second view switch for a baked garment.
ok(/rail=\{locked \|\| baked \? null : \{ history:/.test(ds), 'the silhouette tool rail (brush, bucket, eraser) is not offered for a baked garment');
ok(/whileSwapping, exportPNG, cfg\]\);/.test(ds), 'the order preview re-reads current colours (cfg is a dependency of exportFrontBack)');
ok(/bakedRef\.current \? partColourRow\(/.test(ds), 'the PDF spec sheet lists every part colour of a baked garment');
ok(/viewMode=\{baked \? \(bakedMode === 'pattern' \? '2d' : bakedMode\) : viewMode\}/.test(ds) && /setViewMode=\{baked \? \(\(m: any\) => setBakedMode\(m === '2d' \? 'pattern' : m\)\) : setViewMode\}/.test(ds), 'the top-bar 2D/Split/3D switch drives the panel workspace for a baked garment');
ok(/mode=\{bakedMode\} onMode=\{setBakedMode\}/.test(ds) && /mode: modeProp/.test(ws) && /modeProp \?\? modeLocal/.test(ws), 'the workspace view is controlled by the Studio when embedded and local when standalone');
// The silhouette stage keeps ONE tree position (Fabric binds to its <canvas> once); moving it left every later garment blank (the Jogger).
ok(/<div className=\{`ds-stage-host\$\{stageAway \? ' ds-away' : ''\}`\}/.test(ds) && !/!baked \? stage :/.test(ds), 'the silhouette stage is always rendered in the same place (never remounted when a garment becomes baked or not)');
ok(/\{baked \? \(\s*<div className=\{`ds-panelws/.test(ds) && /\) : null\}\s*<div className=\{`ds-stage-host/.test(ds), 'the workspace is a conditional sibling placed before the stage, so toggling it does not shift the stage');
ok(/stageAway = !!baked && !showSet, wsAway = showSet/.test(ds), 'Preview the set swaps the stage (set view) back in and parks the workspace');
const cssText = text('src/pages/client/design-studio/pilotStudio.css');
ok(/\.ds-away \{ position: fixed !important;[^}]*opacity: 0;[^}]*pointer-events: none;/.test(cssText) && /body\[data-baked-studio\] #ds-navigator-slot/.test(cssText), 'a parked stage is full-size, invisible and inert; its Navigator slot is hidden');
ok(/toggleAttribute\('data-baked-studio', !!baked && !showSet\)/.test(ds), 'the Navigator slot is hidden only while the workspace is on screen');
ok(/if \(baked && viewMode !== '2d'\) setViewMode\('2d'\)/.test(ds), 'the hidden silhouette canvas never enters its own immersive 3D mode');
ok(/drawer=\{baked \? null :/.test(ds), 'the silhouette tool drawer is not offered for a baked garment');
ok(/ps-layers/.test(ws) && /Layers, \$\{side\}/.test(ws), 'the workspace lists layers with show/hide and delete');

// cleanOutline (display-only tidy-up) against both real Pilot 01 panel files.
for (const side of ['front', 'back']) {
  const panels = PP.parsePanelSvg(fs.readFileSync(new URL(`public/studio-assets/scrub-top-pilot01/panels_${side}.svg`, root), 'utf8'));
  for (const p of panels) {
    const clean = PP.cleanOutline(p.d, p.part), a = bboxOf(p.d), b = bboxOf(clean);
    const rings = clean.split('M').length - 1;
    ok(rings >= 1 && rings <= 2 && /^[MLZ0-9eE.,\s-]+$/.test(clean), `${p.id}: at most two clean M/L/Z outlines (had ${p.d.split('M').length - 1})`);
    ok(['x0', 'x1', 'y0', 'y1'].every(k => Math.abs(a[k] - b[k]) < 0.1), `${p.id}: the cleaned outline keeps the traced extent`);
  }
}
ok(PP.cleanOutline('', 'body') === '', 'an empty outline is returned unchanged');

const cleanBodyD = PP.cleanOutline(realPanels.find(p => p.part === 'body').d, 'body');
const env = PP.envelopeOf(cleanBodyD), envBox = bboxOf(env), cleanBox = bboxOf(cleanBodyD);
ok(env.split('M').length === 2 && ['x0', 'x1', 'y0', 'y1'].every(k => Math.abs(envBox[k] - cleanBox[k]) < 0.01), 'the body envelope is one outline with the body extent');
ok(PP.envelopeOf('') === '', 'no body, no envelope');

console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
