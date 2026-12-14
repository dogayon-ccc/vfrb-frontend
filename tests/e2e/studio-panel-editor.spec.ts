import { test, expect, type Page } from '@playwright/test';

// The panel editor inside the Design Studio, in a real browser. Its garments are pilot assets, so this runs against a build made with
//   VITE_STUDIO_PILOT=1 npm run build   and   STUDIO_PILOT=1 npx playwright test tests/e2e/studio-panel-editor.spec.ts
// and is skipped otherwise. The API is mocked; there is no backend.
test.skip(!process.env.STUDIO_PILOT, 'needs a pilot build (VITE_STUDIO_PILOT=1) and STUDIO_PILOT=1');

async function openPanelEditor(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('vfrb_token', 't');
    localStorage.setItem('ds_tour_v1', '1'); // a returning customer: the first-run tour has been seen
    localStorage.setItem('vfrb_user', JSON.stringify({ id: 1, role: 'customer', name: 'Test', email: 't@t.t', email_verified_at: '2026-01-01' }));
  });
  await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: /drafts|designs|orders|notifications|messages/.test(r.request().url()) ? '[]' : '{}' }));
  await page.goto('/design-studio');
  await page.getByText('Build from scratch').first().click();
  await page.locator('button:visible', { hasText: /medical/i }).first().click();
  await page.locator('button', { hasText: /Scrub Top/i }).first().click();
  await page.locator('button:visible', { hasText: /^Unisex$/ }).first().click();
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
  await openPanelEditor(page);
  const three = page.locator('.ps-stagebar .ps-seg button', { hasText: /3\/4 sleeve/ });
  await expect(three).toContainText(/standard/i);
  await expect(three).toHaveAttribute('title', /opens in the standard editor/);
  const download = page.getByRole('button', { name: /Download front artwork/ });
  await expect(download).toBeDisabled();
  await expect(page.locator('#ps-export-hint')).toContainText(/Add text, a logo or a shape to the front/);
  await page.locator('.ps-inspector button', { hasText: /^Add text$/ }).click();
  await expect(download).toBeEnabled();
  await expect(page.locator('#ps-export-hint')).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  expect(file.suggestedFilename()).toMatch(/\.png$/);
});
