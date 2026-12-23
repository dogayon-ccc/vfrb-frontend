import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parsePanelSvg } from './pilotPanels';
import { panelZones, layoutObjects, inkFor } from './panelLayouts';
import { layoutsFor } from './layoutLibrary';
import { layerName } from './panelArtOps';
import { UV_BAKED_ASSETS } from './studioAssets';

describe('layouts on flat panels', () => {
  const assets = UV_BAKED_ASSETS.filter(a => a.parts.some(p => p.node === 'body'));
  const offered = (a: (typeof assets)[number], side: 'front' | 'back') => {
    const panels = parsePanelSvg(readFileSync(`public${a.panelSvg[side].url}`, 'utf8'));
    return layoutsFor(panelZones(panels, side, a.frames[side], 1024, !!a.lrSwap), side);
  };

  it('every garment with a body panel offers layouts on both sides', () => {
    expect(assets.length).toBeGreaterThan(0);
    for (const a of assets) for (const side of ['front', 'back'] as const) expect(offered(a, side).length, `${a.slug} ${side}`).toBeGreaterThan(0);
  });

  it('builds one named layer per item, inside the panel width', () => {
    // jsdom cannot measure text, so a shape-only layout is built here; text is covered by the browser run.
    const l = offered(assets[0], 'front').find(x => x.items.every(i => i.kind === 'shape'))!, made = layoutObjects(l.name, l.view.items);
    expect(made).toHaveLength(l.items.length);
    for (const o of made) { expect(layerName(o)).toContain(l.name); const b = o.getBoundingRect(); expect(b.left).toBeGreaterThan(-10); expect(b.left + b.width).toBeLessThan(1034); }
  });

  it('swaps navy and white ink on dark cloth only', () => {
    const items = [{ color: '#1B2A4A' }, { color: '#FFFFFF' }, { color: '#C9A227' }] as any[];
    expect(inkFor(items, '#1B2A4A').map(i => i.color)).toEqual(['#FFFFFF', '#1B2A4A', '#C9A227']);
    expect(inkFor(items, '#111111')[0].color).toBe('#FFFFFF');
    expect(inkFor(items, '#FFFFFF')).toBe(items);
  });
});
