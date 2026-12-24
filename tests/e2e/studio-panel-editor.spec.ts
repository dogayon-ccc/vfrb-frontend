import { test, expect, type Page } from '@playwright/test';

// The panel editor inside the Design Studio, in a real browser. Its garments are pilot assets, so this runs against a build made with
//   VITE_STUDIO_PILOT=1 npm run build   and   STUDIO_PILOT=1 npx playwright test tests/e2e/studio-panel-editor.spec.ts
// and is skipped otherwise. The API is mocked; there is no backend.
test.skip(!process.env.STUDIO_PILOT, 'needs a pilot build (VITE_STUDIO_PILOT=1) and STUDIO_PILOT=1');

async function openPanelEditor(page: Page, garment = /Scrub Top/i, fit = /^Unisex$/) {
  await page.addInitScript(() => {
    localStorage.setItem('vfrb_token', 't');
    localStorage.setItem('ds_tour_v1', '1'); // a returning customer: the first-run tour has been seen
    localStorage.setItem('vfrb_user', JSON.stringify({ id: 1, role: 'customer', name: 'Test', email: 't@t.t', email_verified_at: '2026-01-01' }));
  });
  await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: /drafts|designs|orders|notifications|messages/.test(r.request().url()) ? '[]' : '{}' }));
  await page.goto('/design-studio');
  await page.getByText('Build from scratch').first().click();
  await page.locator('button:visible', { hasText: garment }).first().click();
  const cut = page.locator('button:visible', { hasText: fit }); // a one-fit family asks nothing
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().waitFor();
  if (await cut.count()) await cut.first().click();
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
  await expect(page.locator('.ds-tour')).toHaveCount(0);
  await expect(page.locator('.ps[data-embedded="1"]')).toBeVisible({ timeout: 15000 });
}

const geometry = (page: Page) => page.evaluate(() => {
  const R = (s: string) => { const e = document.querySelector(s) as HTMLElement | null; if (!e || e.offsetParent === null) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
  const stage = R('.ps-stage')!, rail = R('.ps-rail'), zoom = R('.ps-zoom'), bar = R('.ps-stagebar'), sheet = R('.ps-panel:not([hidden]) .ps-sheet');
  const outside = (x: any) => (x ? Math.max(stage.l - x.l, x.r - stage.r, stage.t - x.t, x.b - stage.b, 0) : 0);
  const overlap = rail && sheet ? Math.max(0, Math.min(rail.r, sheet.r) - Math.max(rail.l, sheet.l)) * Math.max(0, Math.min(rail.b, sheet.b) - Math.max(rail.t, sheet.t)) : 0;
  const small = [...document.querySelectorAll('.ps button, .ps select')].filter(e => (e as HTMLElement).offsetParent !== null).filter(e => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).map(e => ((e.getAttribute('aria-label') || (e as HTMLElement).innerText) + '').trim());
  return { overflow: document.documentElement.scrollWidth - innerWidth, overlap, zoomOut: outside(zoom), barOut: outside(bar), railBg: rail ? getComputedStyle(document.querySelector('.ps-rail')!).backgroundColor : null, small };
});

for (const [w, h] of [[1440, 900], [1024, 768], [820, 1100], [390, 844]]) {
  test(`panel editor layout holds at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openPanelEditor(page);
    await page.waitForTimeout(800);
    const g = await geometry(page);
    expect(g.overflow).toBeLessThanOrEqual(0);
    expect(g.overlap).toBe(0); // the tool rail never covers the garment
    expect(g.zoomOut).toBe(0); // zoom bar and sleeve/side pills stay inside the stage
    expect(g.barOut).toBe(0);
    expect(g.railBg).toBe('rgb(7, 34, 38)'); // the Studio chrome, same as the classic editor's bars
    expect(g.small).toEqual([]); // every control is at least 44px
  });
}

test('Review & order stays fully visible from 1024 to 1440px', async ({ page }) => {
  await openPanelEditor(page);
  for (const w of [1440, 1280, 1180, 1100, 1024]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.waitForTimeout(500);
    const right = await page.evaluate(() => [...document.querySelectorAll('button')].find(b => /REVIEW/.test((b as HTMLElement).innerText))!.getBoundingClientRect().right);
    expect(right, `${w}px`).toBeLessThanOrEqual(w - 8);
  }
});

test('the inspector tabs are one line each and the tool rail is a keyboard toolbar', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanelEditor(page);
  const tabs = await page.locator('.ps-righttabs button').evaluateAll(els => els.map(e => ({ t: (e as HTMLElement).innerText.trim(), h: Math.round(e.getBoundingClientRect().height) })));
  expect(tabs.map(t => t.t)).toEqual(['Design', 'Scene & export']);
  expect(new Set(tabs.map(t => t.h)).size).toBe(1);
  const rail = page.locator('.ps-rail > button, .ps-rail > .ps-bar-menu > button');
  await rail.first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(rail.nth(1)).toBeFocused();
  await page.keyboard.press('End');
  await expect(rail.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(rail.first()).toBeFocused();
  await page.keyboard.press('ArrowUp'); // wraps to the last tool
  await expect(rail.last()).toBeFocused();
});

test('the sleeve pill that opens the standard editor says so, and export explains itself until there is artwork', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanelEditor(page, /Mandarin Collar/i, /^Women$/); // women's cut: panels for Short only
  const long = page.locator('.ps-stagebar .ps-seg button', { hasText: /Long sleeve/ });
  await expect(long).toContainText(/standard/i);
  await expect(long).toHaveAttribute('title', /opens in the standard editor/);
  const download = page.getByRole('button', { name: /Download front artwork/ });
  await expect(download).toBeDisabled();
  await expect(page.locator('#ps-export-hint')).toContainText(/Add text, a logo or a shape to the front/);
  await page.locator('.ps-inspector button', { hasText: /^Add text$/ }).click();
  await expect(download).toBeEnabled();
  await expect(page.locator('#ps-export-hint')).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toMatch(/\.png$/);
});

test('the tool rail is one Tab stop; arrows rove inside it and focus stays visible', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanelEditor(page);
  const rail = page.locator('.ps-rail > button, .ps-rail > .ps-bar-menu > button');
  const stops = () => rail.evaluateAll(els => els.map(e => ({ t: (e as HTMLElement).innerText.split('\n')[0], i: (e as HTMLElement).tabIndex })));
  const inRail = () => page.evaluate(() => !!document.activeElement?.closest('.ps-rail'));
  const label = () => page.evaluate(() => (document.activeElement as HTMLElement).innerText.split('\n')[0]);

  // exactly one tool is in the Tab sequence: the selected one
  expect((await stops()).filter(s => s.i === 0).map(s => s.t)).toEqual(['Select']);
  expect((await stops()).filter(s => s.i === -1)).toHaveLength(5);

  // Tab leaves the toolbar after its one stop; Shift+Tab comes back to that stop
  await rail.first().focus();
  await page.keyboard.press('Tab');
  expect(await inRail()).toBe(false);
  await page.keyboard.press('Shift+Tab');
  expect(await label()).toBe('Select');

  // an arrow moves focus and the Tab stop; the stop is remembered when the toolbar is left and re-entered
  await page.keyboard.press('ArrowDown');
  expect(await label()).toBe('Pan');
  expect((await stops()).filter(s => s.i === 0).map(s => s.t)).toEqual(['Pan']);
  await page.keyboard.press('Tab');
  expect(await inRail()).toBe(false);
  await page.keyboard.press('Shift+Tab');
  expect(await label()).toBe('Pan');

  // focus is visible on a tool reached by arrow (a mint ring), not just focused
  const ring = await page.evaluate(() => { const e = document.activeElement as HTMLElement; const cs = getComputedStyle(e); return { fv: e.matches(':focus-visible'), style: cs.outlineStyle, width: parseFloat(cs.outlineWidth), color: cs.outlineColor }; });
  expect(ring.fv).toBe(true);
  expect(ring.style).not.toBe('none');
  expect(ring.width).toBeGreaterThanOrEqual(2);
  expect(ring.color).toBe('rgb(2, 195, 154)');

  // a mouse click on a tool makes it the Tab stop and still selects it
  await page.locator('.ps-rail > button', { hasText: 'Select' }).click();
  expect((await stops()).filter(s => s.i === 0).map(s => s.t)).toEqual(['Select']);
  await expect(page.locator('.ps-rail > button', { hasText: 'Select' })).toHaveAttribute('aria-pressed', 'true');
});

test('Adjust image really changes the pixels of an uploaded logo, and Reset puts them back', async ({ page }) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanelEditor(page);
  // a pure red 120x120 logo, made in the page so the test needs no fixture file
  const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 120; const x = c.getContext('2d')!; x.fillStyle = '#ff0000'; x.fillRect(0, 0, 120, 120); return c.toDataURL('image/png').split(',')[1]; });
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'red.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64') });
  const group = page.getByRole('group', { name: 'Adjust image' });
  await expect(group).toBeVisible({ timeout: 15000 }); // an uploaded image is selected, so its controls appear

  // Scan the front artwork canvas once for red pixels (the logo is placed slightly translucent, so alpha is not 255), then watch a small patch at the logo's centre.
  const scan = () => page.evaluate(() => {
    const cv = document.querySelector('.ps-panel:not([hidden]) .ps-fabric canvas.lower-canvas') as HTMLCanvasElement, d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data;
    let n = 0, x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 150 && d[i] > 200 && d[i + 1] < 40 && d[i + 2] < 40) { const px = (i / 4) % cv.width, py = Math.floor(i / 4 / cv.width); n++; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
    return { n, cx: Math.round((x0 + x1) / 2), cy: Math.round((y0 + y1) / 2) };
  });
  // the inspector appears when the image is selected, a moment before it is painted: wait for the red logo to show up
  await expect.poll(async () => (await scan()).n, { timeout: 15000, intervals: [300, 600, 1000] }).toBeGreaterThan(500);
  const find = await scan();
  const patch = () => page.evaluate(([cx, cy]) => {
    const cv = document.querySelector('.ps-panel:not([hidden]) .ps-fabric canvas.lower-canvas') as HTMLCanvasElement, d = cv.getContext('2d')!.getImageData(cx - 8, cy - 8, 16, 16).data;
    let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const n = d.length / 4;
    return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(b / n) };
  }, [find.cx, find.cy]);
  const opt = { timeout: 20000, intervals: [300, 500, 1000] };
  const start = await patch();
  expect(start.r).toBeGreaterThan(200); expect(start.g).toBeLessThan(40);

  await group.getByRole('button', { name: 'Greyscale' }).click();
  await expect(group.getByRole('button', { name: 'Greyscale' })).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(async () => { const c = await patch(); return Math.abs(c.r - c.g) + Math.abs(c.g - c.b); }, opt).toBeLessThan(12); // red became grey
  const grey = await patch();
  expect(grey.r).toBeGreaterThan(60); expect(grey.r).toBeLessThan(110); // Fabric's Greyscale averages 255,0,0 to about 85, so it is grey and not transparent

  await group.getByRole('button', { name: 'Reset adjustments' }).click();
  await expect.poll(async () => (await patch()).r, opt).toBeGreaterThan(200); // red again
  await expect(group.getByRole('button', { name: 'Reset adjustments' })).toBeDisabled();
});

test('a dress is one complete garment, and the pressed 3D view stays readable under the pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPanelEditor(page, /Notched Sheath Dress/i, /^Women/);
  await expect(page.getByText('Complete outfit').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /add a matching/i })).toHaveCount(0);
  const back = page.locator('.ps-views').getByRole('button', { name: 'Back', exact: true });
  await back.click(); // the pointer stays on it
  await expect(back).toHaveAttribute('aria-pressed', 'true');
  await expect(back).toHaveCSS('background-color', 'rgb(2, 195, 154)');
});
