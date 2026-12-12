import { test, expect, type Page } from '@playwright/test';

// The Design Studio's classic editor in a real browser: garment fit and centring, Front/Back layers, and two customer-facing panels.
// Runs against the production build like the rest of tests/e2e. The API is mocked; no backend is needed.

test.use({ viewport: { width: 1920, height: 1000 } });

async function openScrubTop(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('vfrb_token', 't');
    localStorage.setItem('vfrb_user', JSON.stringify({ id: 1, role: 'customer', name: 'Test', email: 't@t.t', email_verified_at: '2026-01-01' }));
  });
  await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: /drafts|designs|orders|notifications|messages/.test(r.request().url()) ? '[]' : '{}' }));
  await page.goto('/design-studio');
  await page.getByText('Build from scratch').first().click();
  await page.locator('button:visible', { hasText: /medical/i }).first().click();
  await page.locator('button', { hasText: /Scrub Top/i }).first().click();
  await page.locator('button:visible', { hasText: /^Women$/ }).first().click(); // Women 3/4 has a 3D model, so Split view is available
  await page.waitForTimeout(400);
  const sw = page.locator('button:visible', { hasText: 'Switch to it' }); // only in a pilot build, where the panel editor owns this fit
  if (await sw.count()) { await sw.first().click(); await page.waitForTimeout(2500); }
  const three4 = page.locator('button:visible', { hasText: '3/4 sleeve' }); if (await three4.count()) await three4.first().click();
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
  await page.getByRole('button', { name: /Skip tour/ }).click({ timeout: 5000 }).catch(() => {});
  await expect(page.locator('canvas.lower-canvas')).toBeVisible();
}

const click = (page: Page, label: string) => page.locator('button:visible', { hasText: new RegExp(`^${label}$`) }).first().click();
const wheel = async (page: Page, dx: number, dy: number) => { await page.mouse.move(700, 450); await page.mouse.wheel(dx, dy); await page.waitForTimeout(350); };
// How far the garment's centre sits from the 2D pane's centre, and whether Fit reads as pressed.
const offset = (page: Page) => page.evaluate(() => {
  const c = document.querySelector('canvas.lower-canvas')!.getBoundingClientRect(), p = document.querySelector('.ds-pane--2d')!.getBoundingClientRect();
  const fit = [...document.querySelectorAll('button')].find(b => /^Fit$/.test(b.innerText.trim()));
  return { dx: Math.round((c.left + c.right) / 2 - (p.left + p.right) / 2) + 0, dy: Math.round((c.top + c.bottom) / 2 - (p.top + p.bottom) / 2) + 0, w: Math.round(c.width), fitted: fit?.getAttribute('aria-pressed') === 'true' };
});

test.describe('garment fit and centring', () => {
  test('zooming back out to the fitted size recentres the garment', async ({ page }) => {
    await openScrubTop(page);
    await click(page, 'Split'); await page.waitForTimeout(1000);
    expect(await offset(page)).toMatchObject({ dx: 0, dy: 0, fitted: true });
    await click(page, 'Zoom in'); await click(page, 'Zoom in'); await wheel(page, 160, 90);
    expect((await offset(page)).fitted).toBe(false);
    await click(page, 'Zoom out'); await click(page, 'Zoom out'); await page.waitForTimeout(500);
    expect(await offset(page)).toMatchObject({ dx: 0, dy: 0, fitted: true });
  });

  test('a window resize at the fitted zoom refits and recentres; a manual zoom is kept', async ({ page }) => {
    await openScrubTop(page);
    await click(page, 'Split'); await page.waitForTimeout(1000);
    await wheel(page, 120, 80);
    expect((await offset(page)).dx).not.toBe(0);
    await page.setViewportSize({ width: 1500, height: 820 }); await page.waitForTimeout(900);
    expect(await offset(page)).toMatchObject({ dx: 0, dy: 0, fitted: true });
    await click(page, 'Zoom in'); await click(page, 'Zoom in');
    await page.setViewportSize({ width: 1300, height: 760 }); await page.waitForTimeout(900);
    const zoomed = await offset(page);
    expect(zoomed.fitted).toBe(false); // the customer's zoom was not reset
    await click(page, 'Fit'); await page.waitForTimeout(400);
    const fitted = await offset(page);
    expect(zoomed.w / fitted.w).toBeCloseTo(1.3, 1); // still the 1.3x they chose, relative to the new fitted size
  });
});

test.describe('Front and Back layers', () => {
  const layerRows = (page: Page) => page.locator('text=/FRONT1|BACK1/').allInnerTexts();
  const addText = async (page: Page, text: string) => {
    await page.locator('button[aria-label="Text"]').first().click();
    await page.locator('input[placeholder^="Type a name"]').fill(text);
    await page.locator('button:visible', { hasText: /^Add text$/ }).first().click();
  };
  test('each side lists only its own layers once the side has switched', async ({ page }) => {
    await openScrubTop(page);
    await addText(page, 'FRONT1');
    await expect(page.getByText(/Layers on this side\s*·\s*1/)).toBeVisible();
    await click(page, 'Back view');
    await expect(page.getByText('Nothing on this side yet.')).toBeVisible({ timeout: 5000 }); // the list follows the side after a short swap
    await addText(page, 'BACK1');
    await expect.poll(async () => (await layerRows(page)).join(' ')).toMatch(/BACK1/);
    expect((await layerRows(page)).join(' ')).not.toMatch(/FRONT1/);
    await click(page, 'Back view'); // the same button toggles back to the front
    await expect.poll(async () => (await layerRows(page)).join(' ')).toMatch(/FRONT1/);
    expect((await layerRows(page)).join(' ')).not.toMatch(/BACK1/);
  });
});

test.describe('Layers while a side is switching', () => {
  test('the list is marked busy while it still shows the previous side, then clears', async ({ page }) => {
    await openScrubTop(page);
    await page.locator('button[aria-label="Text"]').first().click();
    await page.locator('input[placeholder^="Type a name"]').fill('FRONT1');
    await page.locator('button:visible', { hasText: /^Add text$/ }).first().click();
    await expect(page.getByText(/Layers on this side\s*·\s*1/)).toBeVisible();
    const trail = await page.evaluate(async () => {
      const lay = () => document.querySelector('.ds-lay') as HTMLElement | null;
      const count = () => { const m = document.body.innerText.match(/Layers on this side\s*·\s*(\d+)/); return m ? +m[1] : /Nothing on this side yet/.test(document.body.innerText) ? 0 : -1; };
      const btn = [...document.querySelectorAll('button')].find(b => /Back view/.test(b.innerText))!;
      btn.click();
      const seen: { busy: boolean; count: number }[] = [];
      for (let i = 0; i < 150; i++) { await new Promise(r => setTimeout(r, 10)); seen.push({ busy: lay()?.getAttribute('aria-busy') === 'true', count: count() }); }
      return seen;
    });
    expect(trail.some(t => t.busy && t.count === 1)).toBe(true); // the previous side's row was on screen, dimmed
    expect(trail.some(t => !t.busy && t.count === 0)).toBe(true); // the Back side's empty list is live
    expect(trail.some(t => !t.busy && t.count === 1)).toBe(false); // the previous side's rows are never shown as live
    expect(trail[trail.length - 1]).toEqual({ busy: false, count: 0 });
  });
});

test.describe('Studio panels', () => {
  test('the Logo panel has no reference-for-VFRB card', async ({ page }) => {
    await openScrubTop(page);
    await page.locator('[data-dock="add"]').click();
    await expect(page.getByText(/Drop a logo or click to browse/)).toBeVisible();
    await expect(page.getByText(/Reference for VFRB|Attach a reference|does not receive this file/)).toHaveCount(0);
  });

  test('the Text input has its own full-width row above the emoji and Add buttons', async ({ page }) => {
    await openScrubTop(page);
    await page.locator('button[aria-label="Text"]').first().click();
    const input = page.locator('input[placeholder^="Type a name"]'), add = page.locator('button:visible', { hasText: /^Add text$/ }).first();
    const i = (await input.boundingBox())!, a = (await add.boundingBox())!, emoji = (await page.locator('button[aria-label="Insert emoji"]').boundingBox())!;
    expect(i.width).toBeGreaterThan(220);
    expect(i.y + i.height).toBeLessThanOrEqual(a.y);
    expect(i.y + i.height).toBeLessThanOrEqual(emoji.y);
    expect(a.x).toBeGreaterThan(emoji.x);
  });
});
