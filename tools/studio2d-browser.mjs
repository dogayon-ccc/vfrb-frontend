// Real Chromium test of the flat-panel editor (tools/studio2d-harness). Run: node tools/studio2d-browser.mjs
// Needs the `playwright` package (local, global, or PLAYWRIGHT_NODE_MODULES) and an installed Chromium. Not a mocked DOM: it drives the real mouse, keyboard and touch.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { createServer } from 'vite';

const roots = [process.cwd(), process.env.PLAYWRIGHT_NODE_MODULES, (() => { try { return execSync('npm root -g').toString().trim(); } catch { return ''; } })()].filter(Boolean);
let chromium;
for (const r of roots) { try { ({ chromium } = createRequire(r.endsWith('node_modules') ? r + '/x.js' : r + '/package.json')('playwright')); break; } catch { /* try the next place */ } }
if (!chromium) { console.error('playwright not found: npm i --no-save playwright, or set PLAYWRIGHT_NODE_MODULES'); process.exit(2); }

const server = await createServer({ root: process.cwd(), logLevel: 'error', server: { port: 0, host: '127.0.0.1' } });
await server.listen();
const URL = `http://127.0.0.1:${server.httpServer.address().port}/tools/studio2d-harness/index.html`;
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
let pass = 0, fail = 0;
const t = (name, ok, extra = '') => { ok ? pass++ : fail++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ' ' + extra}`); };
const near = (a, b, tol = 1.5) => Math.abs(a - b) <= tol;

async function open(viewport, { touch = false, pair, query = '', noGlb = false } = {}) {
  const ctx = await browser.newContext({ viewport, hasTouch: touch, isMobile: touch && viewport.width <= 430 });
  if (pair !== undefined) await ctx.addInitScript(v => localStorage.setItem('vfrb.studio.pair', v), pair ? '1' : '0');
  if (noGlb) await ctx.route(/\.(glb|gltf)(\?|$)/, r => r.abort());
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await page.goto(URL + query); await page.waitForSelector('canvas.upper-canvas'); await page.waitForTimeout(1200);
  page.errors = errors; page.ctx = ctx;
  return page;
}
const art = async (p, side = 'front') => { await p.waitForTimeout(800); return (await p.evaluate(() => window.__art))?.[side] ?? []; };
const upper = p => p.locator('.ps-panel:not([hidden]) canvas.upper-canvas').first();
const geo = async p => { const b = await upper(p).boundingBox(), w = await p.evaluate(() => document.querySelector('canvas.lower-canvas').width); return { b, k: b.width / w }; };
const screenOf = async (p, o) => { const { b, k } = await geo(p); return { x: b.x + o.left * k, y: b.y + o.top * k, k, b }; };
const drag = async (p, from, to) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 }); await p.mouse.move(to.x, to.y, { steps: 4 }); await p.mouse.up(); };
const addText = async p => { await p.getByRole('button', { name: 'Text', exact: true }).first().click(); await p.waitForTimeout(400); };
const addShape = async (p, label) => { await p.getByRole('button', { name: 'Shapes' }).click(); await p.getByRole('button', { name: label, exact: true }).click(); await p.waitForTimeout(300); };
const undo = p => p.evaluate(() => window.__ps.handle.current.undo()).then(() => p.waitForTimeout(900));
const redo = p => p.evaluate(() => window.__ps.handle.current.redo()).then(() => p.waitForTimeout(900));
const sheetBox = p => p.locator('.ps-panel:not([hidden]) .ps-sheet').first().boundingBox();
const stageClick = async p => { await upper(p).focus().catch(() => {}); };

try {
  // 1. Layout: one big sheet by default, equal sheets when side by side is chosen.
  { const p = await open({ width: 1440, height: 900 });
    const visible = await p.locator('.ps-panel:not([hidden])').count(), sb = await sheetBox(p);
    t('1440px opens one panel, not two cramped ones', visible === 1, `visible=${visible}`);
    t('the single sheet is large (>= 700px wide at 1440x900)', sb.width >= 700, `w=${sb.width}`);
    await p.getByRole('button', { name: 'Show front and back side by side' }).click(); await p.waitForTimeout(600);
    const w = await p.evaluate(() => [...document.querySelectorAll('.ps-sheet')].map(e => Math.round(e.getBoundingClientRect().width)));
    t('side by side shows equal front and back sheets', w.length === 2 && Math.abs(w[0] - w[1]) <= 1, JSON.stringify(w));
    await p.ctx.close(); }
  { const p = await open({ width: 1920, height: 1080 });
    t('1920px defaults to side by side', (await p.locator('.ps-panel:not([hidden])').count()) === 2);
    await p.ctx.close(); }

  // 2. Object drag, Hand tool, zoom, Select restore (mouse).
  { const p = await open({ width: 1440, height: 900 });
    await addText(p); let o = (await art(p))[0];
    let s = await screenOf(p, o); await drag(p, s, { x: s.x + 60, y: s.y + 40 });
    let o2 = (await art(p))[0];
    t('dragging at 100% moves the artwork by exactly the pointer distance', near(o2.left - o.left, 60 / s.k) && near(o2.top - o.top, 40 / s.k), `${o2.left - o.left},${o2.top - o.top} want ${60 / s.k}`);
    for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'Zoom in' }).click();
    t('zoom reaches 200%', (await p.locator('.ps-zoom output').innerText()) === '200%');
    const before = (await art(p))[0];
    await p.getByRole('button', { name: 'Pan' }).click();
    const sh0 = await sheetBox(p); await drag(p, { x: 700, y: 450 }, { x: 640, y: 410 });
    const sh1 = await sheetBox(p), after = (await art(p))[0];
    t('Hand pans the sheet at 200%', near(sh1.x - sh0.x, -60, 2) && near(sh1.y - sh0.y, -40, 2), `${sh1.x - sh0.x},${sh1.y - sh0.y}`);
    t('Hand never moves the artwork', after.left === before.left && after.top === before.top);
    await p.getByRole('button', { name: 'Select' }).click();
    o = (await art(p))[0]; s = await screenOf(p, o); await drag(p, s, { x: s.x + 30, y: s.y + 30 });
    o2 = (await art(p))[0];
    t('Select drags the artwork again after Hand, with no drift at 200% (panned)', near(o2.left - o.left, 30 / s.k) && near(o2.top - o.top, 30 / s.k), `${o2.left - o.left} want ${30 / s.k}`);
    await p.keyboard.down('Space'); const pan = await p.locator('.ps-panel:not([hidden]) .ps-pan').count(); await p.keyboard.up('Space');
    t('holding Space borrows the Hand and releasing it removes the pan layer', pan === 1 && (await p.locator('.ps-panel:not([hidden]) .ps-pan').count()) === 0);
    t('no page errors', p.errors.length === 0, p.errors.join(' | '));
    await p.ctx.close(); }

  // 3. Zoom stays anchored on the cursor.
  { const p = await open({ width: 1440, height: 900 });
    const sb = await sheetBox(p), at = { x: sb.x + sb.width * 0.7, y: sb.y + sb.height * 0.3 };
    const frac = { x: (at.x - sb.x) / sb.width, y: (at.y - sb.y) / sb.height };
    await p.mouse.move(at.x, at.y); await p.keyboard.down('Control'); await p.mouse.wheel(0, -100); await p.keyboard.up('Control'); await p.waitForTimeout(300);
    const sa = await sheetBox(p), fx = (at.x - sa.x) / sa.width, fy = (at.y - sa.y) / sa.height;
    t('Ctrl+wheel zoom keeps the garment point under the cursor', (await p.locator('.ps-zoom output').innerText()) !== '100%' && near(fx, frac.x, 0.01) && near(fy, frac.y, 0.01), `${fx},${fy} vs ${frac.x},${frac.y}`);
    await p.keyboard.press('0'); await p.waitForTimeout(300);
    t('the 0 key fits the canvas', (await p.locator('.ps-zoom output').innerText()) === '100%');
    await p.keyboard.press('+'); t('the + key zooms in', (await p.locator('.ps-zoom output').innerText()) === '125%');
    await p.ctx.close(); }

  // 4. Lock, layers, order, visibility, position, multi-select, undo.
  { const p = await open({ width: 1440, height: 900 });
    await addShape(p, 'Rectangle'); await addText(p);
    let a = await art(p);
    t('two pieces, text on top', a.length === 2 && a[1].type.toLowerCase() === 'text');
    const names = await p.locator('.ps-layers .ps-layer-main').allInnerTexts();
    t('layers list is top-first', names[0].includes('Your text') && names[1].includes('Rectangle'), names.join('|'));
    await p.locator('.ps-selbar').getByRole('button', { name: 'Send back' }).click(); a = await art(p);
    t('the bar sends the text behind the rectangle', a[0].type.toLowerCase() === 'text' && a[1].type.toLowerCase() === 'rect');
    await undo(p); a = await art(p);
    t('undo puts the order back', a[1].type.toLowerCase() === 'text');
    await p.getByLabel('Hide Your text').click(); a = await art(p);
    t('Hide sets visible false and survives in the saved art', a[1].visible === false);
    await p.getByLabel('Show Your text').click(); await p.locator('.ps-layer-main', { hasText: 'Your text' }).click();
    // position by number
    await p.getByLabel('Across, %').fill('25'); a = await art(p);
    const txt = a.find(o => o.type.toLowerCase() === 'text');
    t('typing Across 25% centres the artwork at a quarter of the panel width', near(txt.left, 256, 2), `left=${txt.left}`);
    // lock
    const before = txt.left; await p.locator('.ps-selbar').getByRole('button', { name: /^Lock/ }).click(); a = await art(p);
    const locked = a.find(o => o.type.toLowerCase() === 'text');
    t('Lock is saved on the piece', locked.locked === true);
    t('a locked piece drops out of the selection and the bar', (await p.locator('.ps-selbar').count()) === 0);
    const s = await screenOf(p, locked); await drag(p, s, { x: s.x + 80, y: s.y + 20 });
    t('a locked piece cannot be dragged', near((await art(p)).find(o => o.type.toLowerCase() === 'text').left, before, 0.5));
    await p.getByRole('button', { name: 'Unlock Your text' }).click();
    t('the layers list unlocks it', (await art(p)).find(o => o.type.toLowerCase() === 'text').locked === false);
    await undo(p);
    t('undo after unlock restores the lock', (await art(p)).find(o => o.type.toLowerCase() === 'text').locked === true);
    await p.ctx.close(); }

  { const p = await open({ width: 1440, height: 900 });
    await addShape(p, 'Circle'); await addShape(p, 'Square');
    const panel = p.locator('.ps-panel:not([hidden])').first(); await panel.focus();
    await p.keyboard.press('Control+a'); await p.waitForTimeout(300);
    t('Ctrl+A selects everything and the inspector says so', (await p.getByText('2 pieces selected').count()) === 1);
    await p.getByRole('button', { name: 'Left', exact: true }).click(); const a = await art(p);
    const lefts = a.map(o => o.left - (o.width * o.scaleX) / 2);
    t('aligning a multi-selection puts every piece on the same left edge, saved in panel coordinates', near(lefts[0], lefts[1], 1.5) && a.every(o => o.left > 0 && o.left < 1024), JSON.stringify(a.map(o => [o.left, o.top])));
    await p.locator('.ps-selbar').getByRole('button', { name: 'Copy 2 pieces' }).click(); await p.waitForTimeout(300);
    t('copying a multi-selection copies every piece', (await art(p)).length === 4);
    await p.keyboard.press('Delete'); t('Delete removes the whole multi-selection', (await art(p)).length === 2);
    await undo(p); const back = await art(p);
    t('undo brings the deleted pieces back where they were', back.length === 4 && back.every(o => o.left > 0 && o.left < 1024 && o.top > 0 && o.top < 1024));
    await p.ctx.close(); }

  // 5. Snap guides.
  { const p = await open({ width: 1440, height: 900 });
    await addText(p); const o = (await art(p))[0]; const s = await screenOf(p, o);
    const target = s.b.x + 512 * s.k + 3; // three screen pixels from the panel centre line
    await p.mouse.move(s.x, s.y); await p.mouse.down(); await p.mouse.move(target - 40, s.y + 30, { steps: 5 }); await p.mouse.move(target, s.y + 30, { steps: 5 });
    const guide = await p.evaluate(() => { const c = document.querySelector('canvas.lower-canvas'), x = c.getContext('2d').getImageData(Math.round(c.width / 2), 40, 1, 1).data; return [...x]; });
    await p.mouse.up(); const o2 = (await art(p))[0];
    t('a piece dragged near the panel centre snaps onto it', near(o2.left, 512, 0.6), `left=${o2.left}`);
    t('a guide line is drawn while snapped', guide[0] > 200 && guide[1] < 120 && guide[3] > 0, JSON.stringify(guide));
    const s2 = await screenOf(p, o2); await p.keyboard.down('Alt'); await drag(p, s2, { x: s2.x + 3, y: s2.y }); await p.keyboard.up('Alt');
    t('Alt skips snapping', !near((await art(p))[0].left, 512, 0.6));
    await p.ctx.close(); }

  // 6. Front and back.
  { const p = await open({ width: 1440, height: 900 });
    await addText(p); await p.getByRole('button', { name: 'Back', exact: true }).click(); await p.waitForTimeout(300);
    t('switching sides drops the selection and the bar', (await p.locator('.ps-selbar').count()) === 0);
    await addShape(p, 'Star'); await p.getByRole('button', { name: 'Pan' }).click();
    await drag(p, { x: 700, y: 450 }, { x: 680, y: 430 }); await p.getByRole('button', { name: 'Select' }).click();
    const back = await art(p, 'back'); const s = await screenOf(p, back[0]); await drag(p, s, { x: s.x + 20, y: s.y });
    const back2 = await art(p, 'back');
    t('Hand then Select works on the back', back2[0].left > back[0].left + 20 / s.k - 2);
    t('the front kept its own artwork', (await art(p, 'front')).length === 1 && back2.length === 1);
    await p.ctx.close(); }

  // 7. Touch: one finger moves artwork, Hand pans, both through real touch events.
  { const p = await open({ width: 820, height: 1180 }, { touch: true });
    const cdp = await p.ctx.newCDPSession(p);
    const swipe = async (from, to) => { const pt = (x, y) => [{ x, y, id: 1 }]; await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(from.x, from.y) });
      for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(from.x + ((to.x - from.x) * i) / 6, from.y + ((to.y - from.y) * i) / 6) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
    await addText(p); const o = (await art(p))[0], s = await screenOf(p, o);
    await swipe(s, { x: s.x + 50, y: s.y + 30 }); const o2 = (await art(p))[0];
    t('a finger drags artwork the right distance', near(o2.left - o.left, 50 / s.k, 3) && near(o2.top - o.top, 30 / s.k, 3), `${o2.left - o.left} want ${50 / s.k}`);
    await p.getByRole('button', { name: 'Pan' }).click(); const sh0 = await sheetBox(p);
    await swipe({ x: 400, y: 600 }, { x: 350, y: 580 }); const sh1 = await sheetBox(p), o3 = (await art(p))[0];
    t('a finger pans with the Hand and leaves the artwork alone', near(sh1.x - sh0.x, -50, 3) && o3.left === o2.left, `${sh1.x - sh0.x}`);
    await p.ctx.close(); }

  // 8. Responsive sweep: no sideways scroll, nothing off screen, 44px targets, bar inside the screen.
  for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [820, 1180], [768, 1024], [430, 932], [390, 844], [375, 667]]) {
    const p = await open({ width: w, height: h }, { touch: w <= 1024 });
    await addText(p);
    const r = await p.evaluate(() => {
      const vw = innerWidth, bad = [], off = [];
      for (const e of document.querySelectorAll('.ps button, .ps input:not([type=range]):not([type=checkbox]):not([type=hidden]), .ps select, .ps textarea')) {
        const b = e.getBoundingClientRect(); if (!b.width || !b.height || e.closest('[hidden]')) continue;
        if (b.width < 44 || b.height < 44) bad.push((e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 20) + ` ${Math.round(b.width)}x${Math.round(b.height)}`);
        if (b.right > vw + 1 || b.left < -1) off.push((e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20));
      }
      const bar = document.querySelector('.ps-selbar')?.getBoundingClientRect();
      return { h: document.documentElement.scrollWidth > vw, bad, off, bar: bar ? bar.left >= 0 && bar.right <= vw && bar.top >= 0 : null };
    });
    t(`${w}px: no sideways scroll, nothing clipped, 44px targets, selection bar on screen`, !r.h && r.off.length === 0 && r.bad.length === 0 && r.bar === true, JSON.stringify(r));
    await p.ctx.close();
  }

  // 9. Save and restore: a locked piece comes back locked, still renders, and the saved art keeps the flag.
  { const p = await open({ width: 1440, height: 900 });
    await addText(p); await p.locator('.ps-selbar').getByRole('button', { name: /^Lock/ }).click();
    const saved = await art(p); await p.evaluate(a => localStorage.setItem('studio2d.art', JSON.stringify(a)), await p.evaluate(() => window.__art));
    await p.reload(); await p.waitForSelector('canvas.upper-canvas'); await p.waitForTimeout(1500);
    t('the restored locked piece is listed as locked', (await p.getByRole('button', { name: 'Unlock Your text' }).count()) === 1);
    const s = await screenOf(p, saved[0]); await drag(p, s, { x: s.x + 70, y: s.y + 20 });
    t('a restored locked piece cannot be dragged (no bar, no selection)', (await p.locator('.ps-selbar').count()) === 0);
    await addShape(p, 'Circle'); const back = (await art(p)).find(o => o.type.toLowerCase() === 'text');
    t('the restored piece keeps its place and its lock in the next save', !!back && back.locked === true && near(back.left, saved[0].left, 0.01) && near(back.top, saved[0].top, 0.01), JSON.stringify(back));
    const pixel = await p.evaluate(() => { const c = document.querySelector('canvas.lower-canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; });
    t('the locked piece still renders on the canvas', pixel > 500, `opaque pixels=${pixel}`);
    await p.evaluate(() => localStorage.removeItem('studio2d.art')); await p.ctx.close(); }

  // 10. Split view (2D panel beside the 3D preview). GLBs are blocked: software WebGL in CI starves the page's main thread, so this covers the 2D layout and editing beside the 3D stage, not 3D rendering.
  //     (Verified separately: with the real GLB the 3D canvas mounts and the split stage lays out, but pointer tests are unreliable under software GL.)
  // Split view: no pair view, editing and the selection bar still work, nothing overflows.
  for (const [w, h] of [[1920, 1080], [1440, 900], [1366, 768], [1280, 800]]) {
    const p = await open({ width: w, height: h }, { pair: true, query: '?mode=split', noGlb: true });
    const splitOn = await p.evaluate(() => document.querySelector('.ps-stage')?.getAttribute('data-split'));
    const panels = await p.locator('.ps-panel:not([hidden])').count();
    t(`${w}px split view: stage is split and shows one 2D panel even when side-by-side is switched on`, splitOn === 'true' && panels === 1, `split=${splitOn} panels=${panels}`);
    await addText(p); const o = (await art(p))[0], s = await screenOf(p, o); await drag(p, s, { x: s.x + 40, y: s.y + 25 });
    const o2 = (await art(p))[0];
    const r = await p.evaluate(() => { const b = document.querySelector('.ps-selbar')?.getBoundingClientRect(), st = document.querySelector('.ps-panel:not([hidden]) .ps-sheet').getBoundingClientRect(), host = document.querySelector('.ps-panel:not([hidden]) .ps-host').getBoundingClientRect(); return { h: document.documentElement.scrollWidth > innerWidth, bar: b ? b.left >= 0 && b.right <= innerWidth && b.top >= 0 : null, sheetFits: st.right <= host.right + 1 && st.left >= host.left - 1, stage3d: !!document.querySelector('.ps-stage canvas:not(.upper-canvas):not(.lower-canvas)') }; });
    t(`${w}px split view: drag is exact, the bar is on screen, no sideways scroll, sheet inside its host`, near(o2.left - o.left, 40 / s.k) && r.bar === true && !r.h && r.sheetFits, JSON.stringify(r));
    await p.ctx.close();
  }
} finally { await browser.close(); await server.close(); }
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
