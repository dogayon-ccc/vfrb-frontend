// Every build-your-own top choice, at both slider ends: the sketch draws, and pockets and buttons stay on the garment.
import { describe, expect, it } from 'vitest';
import { CUSTOM_TOP, CUSTOM_BOTTOM, CUSTOM_SKIRT, NECKLINES, CLOSURES, POCKETS, CUSTOM_SLEEVES, HEMS, BOTTOM_STYLES, WAISTS, FLIES, BOTTOM_POCKETS, SKIRT_CLOSURES, SKIRT_POCKETS, describeCustom, normalizeCustom, topOptions } from './customGarment';
import { customPaths } from './garmentPaths';

const ends = [0, 100];
const drawn = (p: any) => [p.body, p.collar, p.sleeveL, p.sleeveR, p.waistband, ...p.details.map((d: any) => d.d)].filter(Boolean).join(' ');

describe('build-your-own matrix', () => {
  it('draws every top combination inside the garment', () => {
    const bad: string[] = [];
    for (const [neckline] of NECKLINES) for (const [closure] of [[''], ...CLOSURES]) for (const [pocket] of [[''], ...POCKETS])
      for (const [hem] of HEMS) for (const length of ends) for (const fit of ends) {
        const spec = { neckline, closure, pocket, hem, length, fit }, at = JSON.stringify(spec);
        const o: any = topOptions(spec), hemY = o.hem[1];
        for (const [sleeve] of CUSTOM_SLEEVES) for (const face of ['front', 'back']) {
          const d = drawn(customPaths(CUSTOM_TOP, normalizeCustom(spec, CUSTOM_TOP), sleeve, face));
          if (!d || /NaN|undefined|Infinity/.test(d)) bad.push(`path ${sleeve} ${face} ${at}`);
        }
        if (o.pocket && o.pocket.y + o.pocket.h > hemY - 12) bad.push(`chest pocket ${at}`);
        if (o.lowerPockets && (o.lowerPockets.y < o.arm[1] + 12 || o.lowerPockets.y + o.lowerPockets.h > hemY - 12)) bad.push(`lower pockets ${at}`);
        if (o.placket && o.placket.bottom > hemY) bad.push(`opening ${at}`);
      }
    expect(bad.slice(0, 10)).toEqual([]);
  });
  it('draws every bottom and skirt at both ends', () => {
    for (const [style] of BOTTOM_STYLES) for (const length of ends) for (const rise of ends)
      expect(drawn(customPaths(CUSTOM_BOTTOM, { style, length, rise, cuffs: true, drawstring: true }))).not.toMatch(/NaN|undefined|^$/);
    for (const length of ends) expect(drawn(customPaths(CUSTOM_SKIRT, { length }))).not.toMatch(/NaN|undefined|^$/);
  });
  it('draws every waist, closure and pocket choice on trousers and skirts, and keeps it in the summary', () => {
    const opt = (l: any[]) => ['', ...l.map(([id]) => id)];
    for (const [style] of BOTTOM_STYLES) for (const waist of opt(WAISTS)) for (const closure of opt(FLIES)) for (const pocket of opt(BOTTOM_POCKETS)) for (const length of ends)
      expect(drawn(customPaths(CUSTOM_BOTTOM, { style, waist, closure, pocket, length }))).not.toMatch(/NaN|undefined|Infinity/);
    for (const waist of opt(WAISTS)) for (const closure of opt(SKIRT_CLOSURES)) for (const pocket of opt(SKIRT_POCKETS)) for (const length of ends)
      expect(drawn(customPaths(CUSTOM_SKIRT, { waist, closure, pocket, length }))).not.toMatch(/NaN|undefined|Infinity/);
    expect(describeCustom(CUSTOM_BOTTOM, { waist: 'garter', pocket: 'cargo' })).toEqual(expect.arrayContaining(['Waist: Garter (elastic)', 'Pockets: Cargo']));
    expect(normalizeCustom({ length: 50 }, CUSTOM_SKIRT)).toEqual({ length: 50 });
  });
});
