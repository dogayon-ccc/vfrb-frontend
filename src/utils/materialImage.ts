// Decides what a material picture truthfully is, so the UI never passes a stock photo or a generated sketch off as VFRB inventory.
export type PhotoKind = 'vfrb' | 'reference' | 'sketch';
export interface PhotoInfo { kind: PhotoKind; src: string | null }

// Files seeded under /material-images/ whose picture is not the material itself (a person, a chart, a bag, a logo).
// Judged by eye from 200px thumbnails of the 32 seeded files, so VFRB should confirm the list.
export const NOT_A_MATERIAL_PHOTO = new Set(['MAT-FAB-004', 'MAT-FAB-012', 'MAT-FAB-014', 'MAT-ACC-003', 'MAT-ACC-007', 'MAT-TRI-002']);

const cloudPrefix = (import.meta.env.VITE_MODEL_BASE_URL || '').match(/^https:\/\/res\.cloudinary\.com\/[^/]+\//)?.[0] ?? null;

// VITE_AI_MATERIALS_REFERENCE_PHOTOS=false hides the stock set and shows only VFRB photos and labelled illustrations.
const referenceOn = import.meta.env.VITE_AI_MATERIALS_REFERENCE_PHOTOS !== 'false';

interface Opts { cloudPrefix?: string | null; origin?: string; showReference?: boolean }

// vfrb      = served from VFRB's own Cloudinary account or its /storage uploads (added by VFRB).
// reference = the seeded /material-images/ stock set: generic photos whose colour or weave may not match the material, not VFRB's stock.
// sketch    = no usable photo: the UI draws an illustration and says so.
export function classifyPhoto(imageUrl: string | null | undefined, opts: Opts = {}): PhotoInfo {
  if (!imageUrl) return { kind: 'sketch', src: null };
  const prefix = opts.cloudPrefix === undefined ? cloudPrefix : opts.cloudPrefix;
  if (prefix && imageUrl.startsWith(prefix)) return { kind: 'vfrb', src: imageUrl };
  let path = '';
  try { path = new URL(imageUrl, opts.origin ?? window.location.origin).pathname; } catch { return { kind: 'sketch', src: null }; }
  if (path.startsWith('/storage/')) return { kind: 'vfrb', src: imageUrl };
  if (path.startsWith('/material-images/')) {
    const code = path.split('/').pop()?.replace(/\.[a-z0-9]+$/i, '').toUpperCase() ?? '';
    const show = opts.showReference ?? referenceOn;
    return !show || NOT_A_MATERIAL_PHOTO.has(code) ? { kind: 'sketch', src: null } : { kind: 'reference', src: imageUrl };
  }
  return { kind: 'sketch', src: null };
}

export const PHOTO_CAPTION: Record<PhotoKind, { label: string; note: string }> = {
  vfrb: { label: 'VFRB photo', note: '' },
  reference: { label: 'Reference photo', note: 'Generic stock image, not VFRB’s inventory. Colour and weave may differ.' },
  sketch: { label: 'Illustration', note: 'No photo available. Drawn from the material name.' },
};
