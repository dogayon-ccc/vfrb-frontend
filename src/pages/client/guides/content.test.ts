import { describe, it, expect } from 'vitest';
import { GUIDES, GUIDE_LINKS, guideBySlug } from './content';

describe('customer guides', () => {
  it('has unique slugs and readable content', () => {
    expect(new Set(GUIDES.map(g => g.slug)).size).toBe(GUIDES.length);
    for (const g of GUIDES) {
      expect(g.title.length).toBeGreaterThan(5);
      expect(g.steps.length).toBeGreaterThanOrEqual(3);
      for (const s of g.steps) { expect(s.title.trim()).not.toBe(''); expect(s.body.trim().endsWith('.')).toBe(true); }
    }
  });
  it('only links to routes the customer portal has', () => {
    for (const g of GUIDES) if (g.cta) expect(GUIDE_LINKS).toContain(g.cta.to);
  });
  it('keeps the sets-versus-pieces rule and the minimums the wizard enforces', () => {
    const text = JSON.stringify(GUIDES);
    expect(text).toMatch(/100 sets are 200 physical pieces/);
    expect(text).toMatch(/at least 100/);
  });
  it('never promises a reference is sent with a Studio order, and keeps the review gate', () => {
    const upload = JSON.stringify(guideBySlug('upload-a-reference'));
    const start = JSON.stringify(guideBySlug('choose-how-to-start'));
    expect(start).toMatch(/not sent with a Studio order/);
    expect(upload).toMatch(/cannot order it until VFRB confirms it/);
    expect(JSON.stringify(GUIDES)).not.toMatch(/sent with your (Studio )?order\b(?!\.)/i);
  });
  it('finds a guide by slug and tolerates an unknown one', () => {
    expect(guideBySlug('after-you-submit')?.title).toBe('After you submit');
    expect(guideBySlug('nope')).toBeUndefined();
  });
});
