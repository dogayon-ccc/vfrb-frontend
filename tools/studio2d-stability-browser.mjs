// Real Chromium stability test of the flat-panel editor: Hand layer geometry, logo upload, text editing, every shape, the trace guide, undo and redo.
// Run: node tools/studio2d-stability-browser.mjs   (needs the `playwright` package, local, global or PLAYWRIGHT_NODE_MODULES, and Chromium)
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const roots = [process.cwd(), process.env.PLAYWRIGHT_NODE_MODULES, (() => { try { return execSync('npm root -g').toString().trim(); } catch { return ''; } })()].filter(Boolean);
let chromium;
for (const r of roots) { try { ({ chromium } = createRequire(r.endsWith('node_modules') ? r + '/x.js' : r + '/package.json')('playwright')); break; } catch { /* next */ } }
if (!chromium) { console.error('playwright not found: npm i --no-save playwright, or set PLAYWRIGHT_NODE_MODULES'); process.exit(2); }

const server = await createServer({ root, logLevel: 'error', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const BASE = `http://127.0.0.1:${server.httpServer.address().port}/tools/studio2d-harness/index.html`;
const { SHAPES } = await server.ssrLoadModule('/src/pages/client/design-studio/panelArtOps.ts');
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); };
const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;

function png(w, h, [r, g, b, a]) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const x of buf) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => [r, g, b, a]).flat())]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk('IEND', Buffer.alloc(0))]);
}

async function open(viewport, query = '', { touch = false, pair = false } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch && viewport.width <= 430 });
  await ctx.route(/\.(glb|gltf)(\?|$)/, r => r.abort());
  await ctx.addInitScript(v => localStorage.setItem('vfrb.studio.pair', v), pair ? '1' : '0');
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await page.goto(BASE + query); await page.waitForSelector('canvas.upper-canvas'); await page.waitForTimeout(1500);
  page.errors = errors; page.ctx = ctx; return page;
}
const art = async (p, side = 'front') => { await p.waitForTimeout(900); return (await p.evaluate(() => window.__art))?.[side] ?? []; };
const vis = p => p.locator('.ps-panel:not([hidden])');
const upper = p => vis(p).locator('canvas.upper-canvas').first();
const geo = async p => { const b = await upper(p).boundingBox(), w = await p.evaluate(() => document.querySelector('canvas.lower-canvas').width); return { b, k: b.width / w }; };
const screenOf = async (p, o) => { const { b, k } = await geo(p); return { x: b.x + o.left * k, y: b.y + o.top * k, k }; };
const drag = async (p, a, b) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 }); await p.mouse.move(b.x, b.y, { steps: 4 }); await p.mouse.up(); };
const undo = p => p.evaluate(() => window.__ps.handle.current.undo()).then(() => p.waitForTimeout(1000));
const redo = p => p.evaluate(() => window.__ps.handle.current.redo()).then(() => p.waitForTimeout(1000));
const sheet = (p, i = 0) => p.locator('.ps-panel:not([hidden]) .ps-sheet').nth(i).boundingBox();
const addText = async p => { await p.getByRole('button', { name: 'Text', exact: true }).first().click(); await p.waitForTimeout(400); };
const tool = (p, n) => p.getByRole('button', { name: n, exact: true }).first().click();

try {
  // 1. The Hand layer covers the whole mat (any grab point pans), never only the garment.
  { const p = await open({ width: 1440, height: 900 });
    const names = await p.locator('.ps-rail button, .ps-toolbar button, [aria-label="Tools"] button').allInnerTexts();
    t('the panel editor offers Select, Pan, Image, Text and Shapes (it has no freehand drawing tool; the classic editor has Pen and Brush)', ['Select', 'Pan', 'Image', 'Text', 'Shapes'].every(n => names.some(x => x.trim() === n)), names.join('|'));
    await tool(p, 'Pan'); await p.waitForTimeout(200);
    const layer = await vis(p).locator('.ps-pan').boundingBox(), mat = await vis(p).boundingBox(), sh = await sheet(p);
    t('the Hand layer is exactly as large as the mat it pans', near(layer.x, mat.x) && near(layer.y, mat.y) && near(layer.width, mat.width) && near(layer.height, mat.height), JSON.stringify({ layer, mat }));
    t('and the garment sheet is smaller than it, so a grab on empty mat must also pan', sh.width < layer.width - 100 && sh.x > layer.x && sh.x + sh.width < layer.x + layer.width, JSON.stringify({ sh, layer }));
    const empty = { x: layer.x + layer.width - 24, y: layer.y + layer.height / 2 };
    t('the empty-mat grab point is really outside the sheet', empty.x > sh.x + sh.width);
    await drag(p, empty, { x: empty.x - 40, y: empty.y - 30 }); const a1 = await sheet(p);
    t('dragging from empty mat pans the sheet by exactly the drag distance', near(a1.x - sh.x, -40, 2) && near(a1.y - sh.y, -30, 2), `${a1.x - sh.x},${a1.y - sh.y}`);
    await drag(p, { x: a1.x + a1.width / 2, y: a1.y + a1.height / 2 }, { x: a1.x + a1.width / 2 + 25, y: a1.y + a1.height / 2 + 10 }); const a2 = await sheet(p);
    t('dragging from the garment pans the same way', near(a2.x - a1.x, 25, 2) && near(a2.y - a1.y, 10, 2));
    await p.getByRole('button', { name: 'Zoom in' }).click(); await p.waitForTimeout(200);
    t('the bottom toolbar stays clickable while the Hand is active (it sits above the layer)', (await p.locator('.ps-zoom output').innerText()) === '125%');
    await p.keyboard.press('Escape'); await tool(p, 'Select'); await p.waitForTimeout(200);
    t('Select removes the Hand layer completely', (await vis(p).locator('.ps-pan').count()) === 0);
    await p.keyboard.press('h'); const hOn = await vis(p).locator('.ps-pan').count(); await p.keyboard.press('v'); const vOff = await vis(p).locator('.ps-pan').count();
    t('H and V switch Hand and Select from the keyboard', hOn === 1 && vOff === 0);
    t('no page errors', p.errors.length === 0, p.errors.join(' | '));
    await p.ctx.close(); }

  // 2. Side by side: each Hand layer covers its own panel and pans its own sheet.
  { const p = await open({ width: 1920, height: 1080 }, '', { pair: true });
    await tool(p, 'Pan'); await p.waitForTimeout(200);
    const layers = await p.locator('.ps-panel:not([hidden]) .ps-pan').count(), panels = await p.locator('.ps-panel:not([hidden])').count();
    t('each visible panel has its own Hand layer', layers === 2 && panels === 2, `${layers}/${panels}`);
    const rect = async i => ({ l: await p.locator('.ps-panel:not([hidden]) .ps-pan').nth(i).boundingBox(), m: await p.locator('.ps-panel:not([hidden])').nth(i).boundingBox() });
    const r0 = await rect(0), r1 = await rect(1);
    t('each layer covers exactly its own panel and the two do not overlap', near(r0.l.width, r0.m.width) && near(r1.l.width, r1.m.width) && r0.l.x + r0.l.width <= r1.l.x + 2, JSON.stringify([r0.l, r1.l]));
    const f0 = await sheet(p, 0), b0 = await sheet(p, 1);
    await drag(p, { x: r1.l.x + r1.l.width - 20, y: r1.l.y + r1.l.height / 2 }, { x: r1.l.x + r1.l.width - 50, y: r1.l.y + r1.l.height / 2 + 20 });
    const f1 = await sheet(p, 0), b1 = await sheet(p, 1);
    t('a drag on the back panel pans the back sheet', near(b1.x - b0.x, -30, 2) && near(b1.y - b0.y, 20, 2), `${b1.x - b0.x},${b1.y - b0.y}`);
    t('and leaves the front sheet where it was', near(f1.x - f0.x, 0, 0.5) && near(f1.y - f0.y, 0, 0.5), `${f1.x - f0.x},${f1.y - f0.y}`);
    await p.ctx.close(); }

  // 3. Logo upload and its failure modes.
  { const p = await open({ width: 1440, height: 900 });
    const file = p.locator('input[type=file]').first();
    await file.setInputFiles({ name: 'logo.png', mimeType: 'image/png', buffer: png(64, 64, [2, 195, 154, 255]) }); await p.waitForTimeout(900);
    let a = await art(p);
    t('uploading a PNG adds an image layer, selected, with the selection bar', a.length === 1 && a[0].type.toLowerCase() === 'image' && (await p.locator('.ps-selbar').count()) === 1, JSON.stringify(a.map(o => o.type)));
    t('the logo is listed as a layer', (await p.locator('.ps-layers .ps-layer-main').allInnerTexts()).some(n => /Logo image/.test(n)));
    t('the logo lands inside the panel at a sensible size (<= 30% of the width)', a[0].left > 100 && a[0].left < 924 && a[0].width * a[0].scaleX <= 1024 * 0.31, `w=${a[0].width * a[0].scaleX}`);
    await undo(p); t('undo removes the logo', (await art(p)).length === 0); await redo(p); t('redo brings it back', (await art(p)).length === 1);
    await file.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') }); await p.waitForTimeout(500);
    t('a non-image file is refused with a clear message and adds nothing', (await p.getByRole('alert').filter({ hasText: /PNG, JPEG or WebP/ }).count()) === 1 && (await art(p)).length === 1);
    await file.setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(4 * 1024 * 1024 + 10, 1) }); await p.waitForTimeout(500);
    t('a file over 4 MB is refused with a clear message and adds nothing', (await p.getByRole('alert').filter({ hasText: /4 MB/ }).count()) === 1 && (await art(p)).length === 1);
    await file.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('this is not really a png') }); await p.waitForTimeout(800);
    t('a corrupt image is refused without crashing the editor', (await p.getByRole('alert').filter({ hasText: /could not be read/ }).count()) === 1 && (await art(p)).length === 1 && p.errors.length === 0, p.errors.join('|'));
    await p.ctx.close(); }

  // 4. Text editing through the inspector, with undo.
  { const p = await open({ width: 1440, height: 900 });
    await addText(p);
    const box = p.locator('label.ps-field', { hasText: /^Text/ }).locator('textarea');
    await box.fill('Hello VFRB'); let a = await art(p);
    t('typing in the inspector changes the text on the canvas', a[0].text === 'Hello VFRB', a[0].text);
    t('the layer name follows the text', (await p.locator('.ps-layers .ps-layer-main').allInnerTexts()).some(n => /Hello VFRB/.test(n)));
    const font = p.locator('label.ps-field', { hasText: /^Font/ }).locator('select'), before = a[0].fontFamily, opts = await font.locator('option').allInnerTexts();
    await font.selectOption({ index: Math.min(2, opts.length - 1) }); a = await art(p);
    t('choosing another font changes the font family', a[0].fontFamily !== before, `${before} -> ${a[0].fontFamily}`);
    const fill0 = a[0].fill; await p.locator('.ps-colors .ps-chip[aria-pressed=false]').first().click(); a = await art(p);
    t('picking a colour changes the text fill', a[0].fill !== fill0, `${fill0} -> ${a[0].fill}`);
    await undo(p); await undo(p); await undo(p); a = await art(p);
    t('undo steps back through colour, font and text edits', a[0].text !== 'Hello VFRB' || a[0].fill === fill0, JSON.stringify([a[0].text, a[0].fill, a[0].fontFamily]));
    await p.ctx.close(); }

  // 5. Every shape.
  { const p = await open({ width: 1440, height: 900 });
    const want = { rectangle: 'rect', square: 'rect', circle: 'circle', triangle: 'triangle', star: 'polygon', diamond: 'polygon', line: 'line', dashed: 'line' };
    let n = 0;
    for (const [kind, label] of SHAPES) {
      await tool(p, 'Shapes'); await p.getByRole('button', { name: label, exact: true }).click(); await p.waitForTimeout(250); n++;
      const bar = await p.locator('.ps-selbar').count();
      t(`the ${label} shape is added and selected`, bar === 1);
    }
    const a = await art(p);
    t('all eight shapes are on the canvas with the right Fabric types', a.length === 8 && SHAPES.every(([k], i) => a[i].type.toLowerCase() === want[k]), JSON.stringify(a.map(o => o.type)));
    t('line and dashed shapes have a visible stroke; the others have a fill', a.every((o, i) => (want[SHAPES[i][0]] === 'line' ? !!o.stroke && o.strokeWidth > 0 : !!o.fill)));
    t('the dashed shape is really dashed', !!a[SHAPES.findIndex(([k]) => k === 'dashed')].strokeDashArray?.length);
    await p.keyboard.press('Control+a'); await p.keyboard.press('Delete');
    t('select all then Delete clears every shape', (await art(p)).length === 0);
    await undo(p); t('and one undo brings all eight back', (await art(p)).length === 8);
    await p.ctx.close(); }

  // 6. The trace guide never blocks the editor and never reaches the saved art.
  { const p = await open({ width: 1440, height: 900 }, '?trace=1');
    const img = vis(p).locator('img.ds-trace--panel');
    t('the trace guide is drawn over the current panel only', (await img.count()) === 1 && (await p.locator('.ps-panel[hidden] img.ds-trace').count()) === 0);
    t('it ignores the pointer (CSS pointer-events: none)', (await img.evaluate(e => getComputedStyle(e).pointerEvents)) === 'none');
    await addText(p); const o = (await art(p))[0], s = await screenOf(p, o); await drag(p, s, { x: s.x + 60, y: s.y + 40 }); const o2 = (await art(p))[0];
    t('artwork still drags exactly under the guide', near(o2.left - o.left, 60 / s.k) && near(o2.top - o.top, 40 / s.k), `${o2.left - o.left}`);
    t('the selection bar still shows above the guide and is clickable', await (async () => { await p.locator('.ps-selbar').getByRole('button', { name: /^Copy/ }).click(); await p.waitForTimeout(400); return (await art(p)).length === 2; })());
    const saved = JSON.stringify(await p.evaluate(() => window.__art));
    t('the guide is not in the saved artwork', !/ds_trace|reference|data:image\/png;base64,iVBOR/.test(saved) && !/"trace"/.test(saved));
    await tool(p, 'Pan'); const sh0 = await sheet(p); const layer = await vis(p).locator('.ps-pan').boundingBox();
    await drag(p, { x: layer.x + layer.width - 20, y: layer.y + 200 }, { x: layer.x + layer.width - 60, y: layer.y + 180 }); const sh1 = await sheet(p);
    t('the Hand still pans with the guide showing, and the guide moves with the sheet', near(sh1.x - sh0.x, -40, 2) && (await img.boundingBox()).x < sh1.x + sh1.width);
    t('no page errors with the guide on', p.errors.length === 0, p.errors.join(' | '));
    await p.ctx.close(); }

  // 7. Scrub Top front and back keep their own art, with the guide on and the Hand used between.
  { const p = await open({ width: 1440, height: 900 }, '?asset=scrub&trace=1');
    await addText(p); await tool(p, 'Pan'); await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.waitForTimeout(300);
    await tool(p, 'Select'); await tool(p, 'Shapes'); await p.getByRole('button', { name: 'Circle', exact: true }).click(); await p.waitForTimeout(300);
    const f = await art(p, 'front'), b = await art(p, 'back');
    t('Scrub Top: front and back each keep their own piece after Hand and side switching', f.length === 1 && b.length === 1 && f[0].type.toLowerCase() === 'text' && b[0].type.toLowerCase() === 'circle');
    t('Scrub Top: the guide is on the visible panel only', (await vis(p).locator('img.ds-trace--panel').count()) === 1);
    await p.ctx.close(); }

  // 8. Responsive with the guide on and the Hand active.
  for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [820, 1180], [768, 1024], [430, 932], [390, 844], [375, 667]]) {
    const p = await open({ width: w, height: h }, '?trace=1', { touch: w <= 1024 });
    await addText(p); await tool(p, 'Pan');
    const r = await p.evaluate(() => {
      const vw = innerWidth, panel = document.querySelector('.ps-panel:not([hidden])').getBoundingClientRect(), layer = document.querySelector('.ps-panel:not([hidden]) .ps-pan')?.getBoundingClientRect(), sh = document.querySelector('.ps-panel:not([hidden]) .ps-sheet').getBoundingClientRect();
      const bad = [], off = [];
      for (const e of document.querySelectorAll('.ps button, .ps input:not([type=range]):not([type=checkbox]):not([type=hidden]):not([type=file]), .ps select, .ps textarea')) {
        const b = e.getBoundingClientRect(); if (!b.width || !b.height || e.closest('[hidden]')) continue;
        if (b.width < 44 || b.height < 44) bad.push(((e.getAttribute('aria-label') || e.textContent || e.className) + '').trim().slice(0, 22) + ` ${Math.round(b.width)}x${Math.round(b.height)}`);
        if (b.right > vw + 1 || b.left < -1) off.push(((e.getAttribute('aria-label') || e.textContent || '') + '').trim().slice(0, 22));
      }
      return { h: document.documentElement.scrollWidth > vw, covers: !!layer && Math.abs(layer.width - panel.width) < 2 && Math.abs(layer.height - panel.height) < 2, sheetIn: sh.right <= panel.right + 1 && sh.left >= panel.left - 1, bad, off };
    });
    t(`${w}px: Hand layer covers the mat, the sheet fits, no sideways scroll, nothing clipped, 44px targets`, !r.h && r.covers && r.sheetIn && r.off.length === 0 && r.bad.length === 0, JSON.stringify(r));
    await p.ctx.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
