import { describe, it, expect } from 'vitest';
import { pageHelpFor, PAGE_HELP_IDS } from './pageHelp';
import { guideBySlug } from './content';

describe('page help', () => {
  it('maps each customer page to an entry', () => {
    const paths = ['/dashboard', '/my-designs', '/orders', '/orders/1573', '/messages', '/settings', '/new-order', '/order/create'];
    expect(paths.map(p => pageHelpFor(p)?.id)).toEqual(['dashboard', 'my-designs', 'orders', 'order-detail', 'messages', 'settings', 'new-order', 'order-create']);
    expect(new Set(PAGE_HELP_IDS).size).toBe(PAGE_HELP_IDS.length);
  });
  it('has no entry for the Studio or Guides, which carry their own help', () => {
    expect(pageHelpFor('/design-studio')).toBeNull();
    expect(pageHelpFor('/guides')).toBeNull();
  });
  it('only links to guides that exist, and keeps every entry short', () => {
    for (const id of PAGE_HELP_IDS) {
      const e = [...['/dashboard', '/my-designs', '/orders', '/orders/9', '/messages', '/settings', '/new-order', '/order/create']].map(pageHelpFor).find(x => x?.id === id)!;
      if (e.guide) expect(guideBySlug(e.guide), `${id} -> ${e.guide}`).toBeTruthy();
      expect(e.steps.length).toBeLessThanOrEqual(4);
      expect(e.what.length).toBeLessThan(140);
    }
  });
});
