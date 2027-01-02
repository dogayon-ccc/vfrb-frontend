// Saved uniform themes: a named garment + colour scheme, kept in this browser per account (no backend table).
import { normalizeCustom } from './customGarment';
import { FAMILY_BY_NAME, LEGACY_GARMENT, pieceOf, resolveFit, resolveSleeve } from './garmentCatalog';
import { uid } from '../../../utils/uid';

export const THEME_LIMIT = 20;
const HEX = /^#[0-9a-f]{6}$/i;

export function themeKey() {
  let u: any = null;
  try { u = JSON.parse(localStorage.getItem('vfrb_user') || 'null'); } catch { /* signed out */ }
  return `ds_themes:${u?.user_id ?? u?.id ?? 'guest'}`;
}

const plain = (o: any) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});

// A stored entry made safe to use, or null. Retired garments move to their replacement; 3/4 resolves to an offered sleeve.
export function cleanTheme(raw: any) {
  const garment = LEGACY_GARMENT[raw?.garment] ?? raw?.garment;
  const fam = FAMILY_BY_NAME[garment];
  const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 60) : '';
  const colors = Object.fromEntries(Object.entries(plain(raw?.colors)).filter(([, v]) => typeof v === 'string' && HEX.test(v as string)));
  if (!fam || !name || typeof raw.id !== 'string' || !Object.keys(colors).length) return null;
  const custom = normalizeCustom(raw.custom, garment);
  return {
    id: raw.id, name, garment, category: typeof raw.category === 'string' ? raw.category : '',
    fit: resolveFit(garment, raw.fit), sleeve: resolveSleeve(garment, raw.sleeve),
    colors, patterns: plain(raw.patterns), patternParams: plain(raw.patternParams), ...(custom ? { custom } : {}),
  };
}

// Parts that follow another colour until set on their own; a theme without one clears it so the part follows again.
const OVERRIDES = ['sleeveR', 'legL', 'legR', 'waistband'];
export function themeColors(current: any, theme: any) {
  const next = { ...current, ...theme };
  for (const k of ['collar', 'sleeve', 'pocket']) next[k] = theme[k] ?? theme.body ?? next[k];
  for (const k of OVERRIDES) if (!theme[k]) delete next[k];
  return next;
}

export function listThemes(key = themeKey()): any[] {
  try {
    const all = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(all) ? all.map(cleanTheme).filter(Boolean).slice(0, THEME_LIMIT) : [];
  } catch { return []; }
}

const write = (key: string, all: any[]) => {
  try { localStorage.setItem(key, JSON.stringify(all)); return true; } catch { return false; }
};

// Newest first; saving under an existing name replaces it. Returns the new list, or null when it could not be stored.
export function saveTheme(cfg: any, name: string, key = themeKey()) {
  const theme = cleanTheme({ ...cfg, id: uid(), name });
  if (!theme) return null;
  const all = [theme, ...listThemes(key).filter(t => t.name.toLowerCase() !== theme.name.toLowerCase())].slice(0, THEME_LIMIT);
  return write(key, all) ? all : null;
}

export function removeTheme(id: string, key = themeKey()) {
  const all = listThemes(key).filter(t => t.id !== id);
  write(key, all);
  return all;
}

// Built-in design variants: the listed parts take the accent colour, the rest take the main colour. No new 3D model needed.
export const VARIANTS = [
  { id: 'solid', group: 'Plain', name: 'One colour', accent: [] as string[] },
  { id: 'collar', group: 'Contrast trim', name: 'Contrast collar', accent: ['collar'] },
  { id: 'collar-pocket', group: 'Contrast trim', name: 'Collar and pocket', accent: ['collar', 'pocket'] },
  { id: 'buttons', group: 'Contrast trim', name: 'Contrast buttons', accent: ['buttons'] },
  { id: 'waistband', group: 'Contrast trim', name: 'Contrast waistband', accent: ['waistband'] },
  { id: 'sleeves', group: 'Colour block', name: 'Contrast sleeves', accent: ['sleeve'] },
  { id: 'collar-sleeves', group: 'Colour block', name: 'Collar and sleeves', accent: ['collar', 'sleeve'] },
];
// Only variants whose accent parts the garment really has.
export const variantsFor = (zones: string[]) => VARIANTS.filter(v => v.accent.every(k => zones.includes(k)));
export function variantColors(current: any, keys: string[], accent: string) {
  const body = current.body ?? '#1e3a5f';
  const next = { ...current, body };
  for (const k of ['collar', 'sleeve', 'pocket']) next[k] = keys.includes(k) ? accent : body;
  for (const k of [...OVERRIDES, 'buttons']) delete next[k];
  for (const k of ['waistband', 'buttons']) if (keys.includes(k)) next[k] = accent;
  return next;
}

// A theme's garment can replace the piece on screen: always for one garment, only the same top/bottom role inside a set.
export const canOpenTheme = (theme: any, uset: any) => !uset || pieceOf(theme.garment) === uset.active;
