// 2D editor logic: snapping, cursor-anchored zoom, bar placement, equal sheets, lock, multi-select reads. Run: node tools/studio2d-checks.mjs
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import { createServer } from 'vite';
const server = await createServer({ configFile: false, root: fileURLToPath(new URL('../', import.meta.url)), logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true } });
const load = f => server.ssrLoadModule(`/src/pages/client/design-studio/${f}`);
const G = await load('panelGeometry.ts'), C = await load('panelCommon.ts'), A = await load('panelArtOps.ts');
await server.close();
let pass = 0, fail = 0;
const t = (name, ok) => { ok ? pass++ : fail++; console.log(`${ok ? 'ok ' : 'FAIL'} ${name}`); };
const read = f => fs.readFileSync(new URL(`../src/pages/client/design-studio/${f}`, import.meta.url), 'utf8');
const box = (l, t2, r, b) => ({ l, t: t2, r, b });

{ const s = G.snapBox(box(380, 100, 640, 200), { x: [512], y: [] }, 6);
  t('snap: the centre of a box lands on a line within tolerance', s.dx === 2 && s.dy === 0 && s.guides.x[0] === 512);
  const e = G.snapBox(box(100, 0, 200, 50), { x: [203, 700], y: [] }, 6);
  t('snap: an edge snaps too, to the nearest line only', e.dx === 3 && e.guides.x.join() === '203');
  t('snap: nothing outside the tolerance moves', (n => n.dx === 0 && n.dy === 0 && !n.guides.x.length)(G.snapBox(box(0, 0, 100, 100), { x: [300], y: [400] }, 6)));
  const xy = G.snapBox(box(0, 0, 100, 100), { x: [52], y: [48] }, 6);
  t('snap: x and y snap independently', xy.dx === 2 && xy.dy === -2 && xy.guides.x[0] === 52 && xy.guides.y[0] === 48); }
{ const off = { x: 30, y: -20 }, at = { x: 100, y: 40 }, k = 2, n = G.zoomAbout(off, k, at);
  t('zoom: the sheet point under the cursor stays put', (p => Math.abs((at.x - n.x) / k - (at.x - off.x)) < 1e-9 && Math.abs((at.y - n.y) / k - (at.y - off.y)) < 1e-9 && p)(1));
  t('zoom: no anchor behaves like the old middle-of-view zoom', (n0 => n0.x === 60 && n0.y === -40)(G.zoomAbout(off, 2, { x: 0, y: 0 })));
  t('zoom: never returns -0', Object.is(G.zoomAbout({ x: 0, y: 0 }, 2, { x: 0, y: 0 }).x, 0)); }
{ const sheet = { w: 800, h: 700 }, bar = { w: 236, h: 52 };
  const mid = G.barPlacement(box(300, 300, 500, 400), 1, sheet, bar);
  t('bar: sits centred above the selection', mid.left === 400 - 118 && mid.top === 300 - 52 - 10);
  t('bar: flips below near the top edge', G.barPlacement(box(300, 10, 500, 60), 1, sheet, bar).top === 70);
  const edge = G.barPlacement(box(0, 300, 20, 340), 1, sheet, bar), right = G.barPlacement(box(780, 300, 800, 340), 1, sheet, bar);
  t('bar: stays inside the sheet on both sides', edge.left === 0 && right.left === 800 - 236);
  t('bar: a selection that fills the sheet still gets an on-sheet bar', (b => b.top >= 0 && b.top + 52 <= 700)(G.barPlacement(box(0, 0, 800, 700), 1, sheet, bar)));
  t('bar: follows the sheet scale', G.barPlacement(box(100, 200, 200, 260), 2, sheet, bar).left === 300 - 118); }
t('equal sheets use the smaller host', JSON.stringify(G.equalHost([{ w: 448, h: 800 }, { w: 519, h: 700 }])) === '{"w":448,"h":700}' && JSON.stringify(G.equalHost([{ w: 0, h: 0 }])) === '{"w":1,"h":1}');
{ const b = box(100, 100, 300, 200), c = G.centrePct(b, 1000, 500);
  t('centre %: reads the centre of a box as a percentage of the panel', c.x === 20 && c.y === 30);
  const s = G.shiftForCentre(b, 1000, 500, { x: 25 });
  t('centre %: moving to 25% across shifts only x, by the exact distance', s.x === 50 && s.y === 0);
  t('centre %: typing the value just read is a no-op', (z => z.x === 0 && z.y === 0)(G.shiftForCentre(b, 1000, 500, c))); }
{ const l = C.lockProps(true), u = C.lockProps(false);
  t('lock: locked pieces cannot be picked, hit or resized; unlocked can', l.selectable === false && l.evented === false && l.hasControls === false && u.selectable && u.evented && u.hasControls); }
t('lock: isLocked reads only a real true', C.isLocked({ locked: true }) && !C.isLocked({ locked: 'yes' }) && !C.isLocked({}) && !C.isLocked(null) && C.PANEL_PROPS.includes('locked'));
{ const o = { type: 'text', text: 'Hi', fill: '#fff', fontFamily: 'x', getScaledWidth: () => 100, getScaledHeight: () => 20, angle: 0, opacity: 1, locked: true, getBoundingRect: () => ({ left: 412, top: 400, width: 200, height: 100 }) };
  const r = A.readArt(o, 1024, 800);
  t('readArt: reports lock, box and centre percent against the panel size', r.locked === true && r.cx === 50 && r.cy === 56 && r.box.l === 412 && r.count === 1);
  const g = A.readArt({ type: 'activeselection', getObjects: () => [{}, {}, {}], getScaledWidth: () => 1, getScaledHeight: () => 1, getBoundingRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) }, 1024);
  t('readArt: an active selection reads as multi with its count', g.kind === 'multi' && g.count === 3);
  t('readArt: tolerates objects with no bounding box', A.readArt({ type: 'rect', getScaledWidth: () => 1, getScaledHeight: () => 1 }, 1024).box === null); }
{ const a = {}, b = {}; t('layer keys are stable and unique', A.layerKey(a) === A.layerKey(a) && A.layerKey(a) !== A.layerKey(b));
  t('layer kinds', A.layerKind({ text: 'x' }) === 'text' && A.layerKind({ type: 'Image' }) === 'image' && A.layerKind({ type: 'rect' }) === 'shape'); }

const ws = read('PanelWorkspace.tsx'), acts = read('usePanelArtActions.ts'), cv = read('usePanelCanvases.ts'), pan = read('usePanelPan.ts'), snap = read('panelSnap.ts');
t('saved art carries the lock flag (toObject with PANEL_PROPS, both for history and autosave)', /c\?\.toObject\(PANEL_PROPS\)/.test(ws));
t('restored art is re-styled so a saved lock is honoured', /styleControls\(o\); o\.setCoords\(\)/.test(read('PanelWorkspace.tsx') + cv) && /lockProps\(isLocked\(o\)\)/.test(read('panelCommon.ts')));
t('canvases allow Shift multi-select', /selection: true, selectionKey: 'shiftKey'/.test(cv));
t('snap measures fresh corners, not the previous drag event', /o\.setCoords\(\);[^\n]*\n\s*const s = snapBox/.test(snap));
t('delete, order and copy act on every selected piece, not only the first', /getActiveObjects\(\)/.test(acts) && !/c\.remove\(o\); c\.discardActiveObject/.test(acts));
t('panning still never edits artwork', !/setColors|setArtTick|\.set\(\{/.test(pan));
t('selection bar and layer actions hand focus back to the panel', /panelEls\.current\[side\]\?\.focus/.test(ws));
t('pair view shares one sheet size', /equalHost\(SIDES\.map/.test(ws));
const blocks = read('panelBlocks.tsx');
t('layer hide and lock buttons name their state in the label, not also in aria-pressed (it would read "Show x, pressed")', !/aria-label=\{o\.visible \? [^}]*\}\s+aria-pressed/.test(blocks) && !/aria-label=\{locked \? [^}]*\}\s+aria-pressed/.test(blocks));
// Merge guard: run after resolving a conflict in PanelWorkspace.tsx. Fails on leftover markers or a dropped integration point.
const dir = new URL('../src/pages/client/design-studio/', import.meta.url);
const marked = fs.readdirSync(dir).filter(f => /\.(tsx?|css)$/.test(f) && /^(<<<<<<<|=======|>>>>>>>)( |$)/m.test(fs.readFileSync(new URL(f, dir), 'utf8')));
t('no conflict markers left in any design-studio file' + (marked.length ? ': ' + marked.join(', ') : ''), marked.length === 0);
for (const [what, re] of [
  ['useSideBySide drives pair, and pair still requires the pattern view', /useSideBySide\(\)[^;]*pair = sbs\.pair && view === 'pattern'/],
  ['PanelSelectionBar is rendered', /<PanelSelectionBar /],
  ['busy state reaches usePanelCanvases as setBusy', /setBusy, syncSelection/],
  ['side-by-side switch is passed to the canvas bar', /onPair=\{sbs\.setPair\}/],
  ['layers receive the lock, move and copy handlers', [/lockLayer: stay\(lockLayer\)/, /moveLayer,/, /copyLayer:/]],
  ['the inspector receives lock, arrange and centre handlers', /onLock=\{toggleLock\} onArrange=\{arrange\} setCentre=\{setCentre\}/],
  ['sheets share one size when paired', /equalHost\(SIDES\.map/],
  ['toolbar actions (image, text, shapes) hand focus back to the panel so Delete and the arrow keys work straight after adding', [/onImage=\{stay\(/, /onText=\{stay\(/, /onShape=\{stay\(/]],
]) t('PanelWorkspace keeps: ' + what, [].concat(re).every(r => r.test(ws)));
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
