import { test, expect, type Page } from '@playwright/test';

// Build-your-own top in a real browser: each closure and pocket choice is drawn, saved and reopened. The API is mocked.
test.skip(!process.env.STUDIO_PILOT, 'needs a pilot build (VITE_STUDIO_PILOT=1) and STUDIO_PILOT=1');

async function openBuilder(page: Page) {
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
  await page.locator('.ds-byo-card:visible').first().click();
  return saved;
}

for (const [closure, pocket, sent] of [['None', 'None', 'none'], ['1 button', 'Chest', '1'], ['2 buttons', 'Two lower', '2'], ['3 buttons', 'Chest', '3'], ['Zipper', 'Two lower', 'zip']]) {
  test(`custom top keeps ${closure} and pocket ${pocket} through save and reopen`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const saved = await openBuilder(page);
    const front = page.getByRole('radiogroup', { name: 'Front closure' }), pockets = page.getByRole('radiogroup', { name: 'Pockets' });
    await front.getByRole('radio', { name: closure, exact: true }).click();
    await pockets.getByRole('radio', { name: pocket, exact: true }).click();
    await expect(front.getByRole('radio', { checked: true })).toHaveText(closure);
    await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
    await page.getByRole('button', { name: /^Save/ }).first().click();
    await expect.poll(() => saved.length).toBeGreaterThan(0);
    const cfg = saved.at(-1).studio_config;
    expect(cfg.garment).toBe('Custom Top');
    expect(cfg.custom.closure).toBe(sent);
    expect(cfg.custom.pocket).toBe(pocket === 'None' ? undefined : pocket === 'Chest' ? 'chest' : 'lower');

    await page.route('**/api/customer/drafts/latest', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ draft: { draft_id: 1, ...saved.at(-1) } }) }));
    await page.reload();
    const resume = page.getByRole('button', { name: /resume|continue|restore/i }).first();
    await resume.click({ timeout: 5000 }).catch(() => {}); // some entries reopen the design on their own
    await expect(page.getByText('Custom Top').first()).toBeVisible();
    await expect(page.locator('.ds').first()).toBeVisible();
    // Saving the reopened design sends the same shape back: nothing was dropped or doubled.
    const before = saved.length;
    await page.getByRole('button', { name: /^Save/ }).first().click();
    await expect.poll(() => saved.length).toBeGreaterThan(before);
    expect(saved.at(-1).studio_config.custom).toEqual(cfg.custom);
    await page.screenshot({ path: `test-results/byo-${sent}.png` });
  });
}

test('reset returns the shape to its starting choices', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBuilder(page);
  const front = page.getByRole('radiogroup', { name: 'Front closure' }), reset = page.getByRole('button', { name: 'Reset shape' });
  await expect(reset).toBeDisabled();
  await front.getByRole('radio', { name: 'Zipper', exact: true }).click();
  await reset.click();
  await expect(front.getByRole('radio', { checked: true })).toHaveText('Auto');
  await expect(reset).toBeDisabled();
});

test('every part colour on the custom top comes back after reopening', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const colors = { body: '#aa0000', collar: '#00aa00', sleeve: '#0000aa', pocket: '#aaaa00', tipping: '#00aaaa' };
  await page.addInitScript(c => localStorage.setItem('ds_themes:1', JSON.stringify([{ id: 'a', name: 'Five', garment: 'Custom Top', colors: c }])), colors);
  const saved = await openBuilder(page);
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
  await page.getByRole('button', { name: 'Uniform themes' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Apply colours' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(() => saved.length).toBeGreaterThan(0);
  expect(saved.at(-1).studio_config.colors).toMatchObject(colors);
  await page.route('**/api/customer/drafts/latest', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ draft: { draft_id: 1, ...saved.at(-1) } }) }));
  await page.reload();
  await page.getByRole('button', { name: /resume|continue|restore/i }).first().click({ timeout: 5000 }).catch(() => {});
  await expect(page.getByText('Custom Top').first()).toBeVisible();
  const before = saved.length;
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(() => saved.length).toBeGreaterThan(before);
  expect(saved.at(-1).studio_config.colors).toMatchObject(colors);
});

for (const [w, h] of [[1024, 768], [820, 1100], [390, 844]]) {
  test(`build-your-own controls fit at ${w}px`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await openBuilder(page);
    await expect(page.getByRole('radiogroup', { name: 'Front closure' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/byo-${w}.png` });
  });
}

test('the print files window opens above the garment and downloads', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBuilder(page);
  await page.locator('button:visible', { hasText: 'Open in Studio' }).first().click();
  await page.getByRole('button', { name: 'Add a logo or text' }).first().click();
  await page.getByRole('button', { name: /^(Add text|Text)/ }).first().click();
  await page.getByPlaceholder('Type a name, slogan or number').fill('VFRB 07');
  await page.getByRole('button', { name: 'Add text', exact: true }).click();
  await page.locator('button:has(svg.lucide-ellipsis)').first().click();
  await page.getByText('Print files (300 DPI)').click();
  await page.getByLabel(/Print width in cm/).first().fill('20');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Print files/ }).click({ timeout: 8000 }); // fails if anything covers it
  expect((await download).suggestedFilename()).toContain('print-files.zip');
});
