import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_LIMIT, canOpenTheme, cleanTheme, listThemes, removeTheme, saveTheme, themeColors, themeKey, variantColors, variantsFor } from './uniformThemes';

const cfg = { garment: 'Polo Shirt', category: 'School Uniform', fit: 'male', sleeve: 'Short', colors: { body: '#112233', collar: '#ffffff' } };

beforeEach(() => localStorage.clear());

describe('uniform themes', () => {
  it('keeps one list per account', () => {
    localStorage.setItem('vfrb_user', JSON.stringify({ user_id: 7 }));
    saveTheme(cfg, 'Navy');
    expect(themeKey()).toBe('ds_themes:7');
    localStorage.setItem('vfrb_user', JSON.stringify({ user_id: 8 }));
    expect(listThemes()).toEqual([]);
  });
  it('replaces a theme of the same name and deletes by id', () => {
    saveTheme(cfg, 'Navy');
    const all = saveTheme({ ...cfg, colors: { body: '#000000' } }, ' navy ')!;
    expect(all).toHaveLength(1);
    expect(all[0].colors).toEqual({ body: '#000000' });
    expect(removeTheme(all[0].id)).toEqual([]);
  });
  it('stops at the limit, newest first', () => {
    for (let i = 0; i <= THEME_LIMIT; i++) saveTheme(cfg, `T${i}`);
    expect(listThemes()).toHaveLength(THEME_LIMIT);
    expect(listThemes()[0].name).toBe(`T${THEME_LIMIT}`);
  });
  it('rejects broken entries and unsupported values', () => {
    expect(cleanTheme({ id: 'a', name: 'x', garment: 'Spacesuit', colors: cfg.colors })).toBeNull();
    expect(cleanTheme({ id: 'a', name: 'x', garment: 'Polo Shirt', colors: { body: 'url(x)' } })).toBeNull();
    expect(cleanTheme({ ...cfg, id: 'a', name: 'x', sleeve: '3/4' })!.sleeve).not.toBe('3/4');
    localStorage.setItem(themeKey(), '{bad');
    expect(listThemes()).toEqual([]);
  });
  it('recolours separate legs and sleeves from a theme that has none', () => {
    const out = themeColors({ body: '#000000', legL: '#ff0000', legR: '#ff0000', waistband: '#ff0000', sleeveR: '#00ff00' }, { body: '#112233', collar: '#ffffff' });
    expect(out).toEqual({ body: '#112233', collar: '#ffffff', sleeve: '#112233', pocket: '#112233' });
    expect(themeColors({ body: '#000000' }, { body: '#112233', legR: '#445566' }).legR).toBe('#445566');
  });
  it('opens only the same role inside a set', () => {
    expect(canOpenTheme({ garment: 'Pants' }, { active: 'top' })).toBe(false);
    expect(canOpenTheme({ garment: 'Pants' }, null)).toBe(true);
  });
});

describe('design variants', () => {
  const now = { body: '#112233', collar: '#ffffff', sleeveR: '#ff0000', buttons: '#00ff00' };
  it('offers only variants whose parts the garment has', () => {
    expect(variantsFor(['body', 'sleeve']).map(v => v.id)).toEqual(['solid', 'sleeves']);
  });
  it('puts the accent on the listed parts and the main colour everywhere else', () => {
    expect(variantColors(now, ['sleeve'], '#000000')).toEqual({ body: '#112233', collar: '#112233', sleeve: '#000000', pocket: '#112233' });
    expect(variantColors(now, ['buttons'], '#000000').buttons).toBe('#000000');
  });
});
