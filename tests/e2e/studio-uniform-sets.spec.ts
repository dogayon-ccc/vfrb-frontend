import { test, expect, type Page } from '@playwright/test';

// Uniform themes and a top + bottom set in a real browser: saved, applied, and still two separate pieces after reopening. API mocked.
test.skip(!process.env.STUDIO_PILOT, 'needs a pilot build (VITE_STUDIO_PILOT=1) and STUDIO_PILOT=1');

async function openPolo(page: Page) {
  const saved: any[] = [];
  await page.addInitScript(() => {
    localStorage.setItem('vfrb_token', 't');
    localStorage.setItem('ds_tour_v1', '1');
    localStorage.setItem('vfrb_user', JSON.stringify({ id: 1, role: 'customer', name: 'Test', email: 't@t.t', email_verified_at: '2026-01-01' }));
  });
  await page.route('**/api/**', r => {
    const q = r.request();
    if (q.method() === 'POST' && q.url().endsWith('/customer/drafts')) saved.push(q.postDataJSON());
    return r.fulfill({ status: 200, contentType: 'application/json', body: /drafts|designs|orders|notifications|messages/.test(q.url()) ? '[]' : '{}' });
  });
  await page.goto('/design-studio');
  await page.getByText('Build from scratch').first().click();
  await page.locator('button:visible', { hasText: /^Polo Shirt|Polo Shirt/ }).first().click();
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().waitFor();
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
  await expect(page.locator('.ps[data-embedded="1"]')).toBeVisible({ timeout: 15000 });
  return saved;
}

test('a theme saves, re-applies and survives a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPolo(page);
  await page.getByRole('button', { name: 'Uniform themes' }).first().click();
  const box = page.getByRole('dialog', { name: 'Uniform themes' });
  await box.getByLabel('Theme name').fill('Company navy');
  await box.getByRole('button', { name: 'Save current colours' }).click();
  await expect(box.getByRole('status')).toHaveText('Theme saved.');
  await box.getByRole('button', { name: 'Apply colours' }).click();
  await expect(box.getByRole('status')).toHaveText('Colours applied.');
  await page.screenshot({ path: 'test-results/themes-1440.png' });
  await page.reload();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('ds_themes:1') || '[]').map((t: any) => t.name))).toEqual(['Company navy']);
});

test('a design variant recolours only the accent parts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openPolo(page);
  await page.getByRole('button', { name: 'Uniform themes' }).first().click();
  const box = page.getByRole('dialog', { name: 'Uniform themes' });
  await box.getByRole('button', { name: 'Gold', exact: true }).click();
  await box.getByRole('button', { name: 'Collar and sleeves' }).click();
  await expect(box.getByRole('status')).toHaveText('Collar and sleeves applied.');
  await expect(box.locator('.ds-variant-img img').first()).toBeVisible({ timeout: 15000 });
  await page.screenshot({ path: 'test-results/variants-1440.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/variants-390.png' });
});

test('a polo and a bottom stay two pieces in one saved set', async ({ page }) => {
  test.setTimeout(90000); // two garments and a route change: slow on software WebGL
  await page.setViewportSize({ width: 1440, height: 900 });
  const saved = await openPolo(page);
  await page.getByRole('button', { name: /Add a matching bottom/i }).first().click();
  await page.screenshot({ path: 'test-results/set-picker.png' });
  await page.locator('button:visible', { hasText: /Pants|Slacks|Trousers/ }).first().click();
  await page.screenshot({ path: 'test-results/set-picked.png' });
  const open = page.locator('button:visible', { hasText: /Open in Studio|Pair|Add to set/ });
  await open.last().click({ timeout: 8000 });
  await expect(page.locator('.ds-rail-list .ds-rail-card')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/set-1440.png' });
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(() => saved.length).toBeGreaterThan(0);
  const set = saved.at(-1).studio_config.uniformSet;
  expect(set.pieces.top.garment).toBe('Polo Shirt');
  expect(set.pieces.bottom.garment).toBeTruthy();
  expect(set.pieces.bottom.garment).not.toBe('Polo Shirt');

  // A theme with its own waistband and leg colour, applied to both pieces, is still there in the next save.
  await page.evaluate(() => localStorage.setItem('ds_themes:1', JSON.stringify([{ id: 'a', name: 'Red set', garment: 'Polo Shirt', colors: { body: '#aa0000', legR: '#00aa00', waistband: '#0000aa' } }])));
  await page.getByRole('button', { name: 'Uniform themes' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply to both', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  const before = saved.length;
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(() => saved.length).toBeGreaterThan(before);
  const after = saved.at(-1).studio_config.uniformSet.pieces;
  expect(after.top.colors.body).toBe('#aa0000');
  expect(after.bottom.colors).toMatchObject({ body: '#aa0000', legR: '#00aa00', waistband: '#0000aa' });
  await page.screenshot({ path: 'test-results/set-themed.png' });

  // The order step receives both garments, each with its own design.
  await page.getByRole('button', { name: /Review & order/ }).first().click();
  await expect(page).toHaveURL(/\/order\/create/, { timeout: 20000 });
  const handed = await page.evaluate(() => JSON.parse(sessionStorage.getItem('studio_config') || 'null'));
  expect(Object.values(handed.uniformSet.pieces).map((x: any) => x.garment)).toEqual(expect.arrayContaining(['Polo Shirt', after.bottom.garment]));
  await expect(page.getByText(after.bottom.garment).first()).toBeVisible();
  await page.screenshot({ path: 'test-results/set-order.png', fullPage: true });
});

for (const [w, h] of [[1024, 768], [820, 1100], [390, 844]]) {
  test(`uniform themes is reachable and fits at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openPolo(page);
    const direct = page.locator('button.ds-theme-open:visible');
    if (await direct.count()) await direct.first().click();
    else {
      await page.getByRole('button', { name: /more/i }).first().click();
      await page.getByText('Uniform themes').last().click();
    }
    await expect(page.getByRole('dialog', { name: 'Uniform themes' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/themes-${w}.png` });
  });
}

for (const width of [1440, 390]) {
  test(`a full set opens as two pieces and previews together at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(() => {
      localStorage.setItem('vfrb_token', 't');
      localStorage.setItem('ds_tour_v1', '1');
      localStorage.setItem('vfrb_user', JSON.stringify({ id: 1, role: 'customer', name: 'Test', email: 't@t.t', email_verified_at: '2026-01-01' }));
    });
    await page.route('**/api/**', r => r.fulfill({ status: 200, contentType: 'application/json', body: /drafts|designs|orders|notifications|messages/.test(r.request().url()) ? '[]' : '{}' }));
    await page.goto('/design-studio');
    await page.locator('[data-set-id="scrub-women"]').click();
    await expect(page.getByRole('button', { name: /Bottom.*Jogger Scrub Pants/ }).first()).toBeVisible({ timeout: 20000 });
    if (width < 500) { await page.getByRole('button', { name: /more/i }).first().click(); await page.getByRole('menuitem', { name: 'Preview the set' }).click(); }
    else await page.getByRole('button', { name: 'Preview the set' }).first().click();
    await expect(page.locator('.ds-set2d img[src^="data:image/png"]')).toHaveCount(2, { timeout: 40000 });
  });
}
