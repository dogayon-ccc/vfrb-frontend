// The 3D model library: one card per real model file the Studio can open, read from the same lookups the editor uses,
// so a card can never promise more than the editor delivers. No model is listed as verified: none has a sign-off record.
import { CATALOG } from './garmentCatalog';
import { has3DFor, scannedEntryFor } from './garmentCapabilities';
import { pilotEnabled, uvBakedAssetFor } from './studioAssets';

export type ModelKind = 'panels' | 'parts' | 'scan';
export interface ModelCard {
  id: string; family: string; name: string; sleeve: string | null; fit: string | null; fits: string[]; category: string; categories: string[];
  url: string; thumb: string; kind: ModelKind; zones: string[]; artwork: string; limitations: string[];
}

export const KIND_LABEL: Record<ModelKind, string> = {
  panels: 'Flat panels with matching 3D',
  parts: 'Separate parts, preview shape',
  scan: '3D preview, approximate',
};
const ZONE_LABEL: Record<string, string> = { body: 'Body', sleeve: 'Sleeves', sleeveR: 'Left sleeve', collar: 'Collar', pocket: 'Pocket', waistband: 'Waistband' };
export const zoneLabel = (z: string) => ZONE_LABEL[z] ?? z;

export const thumbFor = (url: string) => `/studio-assets/model-thumbs/${decodeURI(url).replace(/^\/(studio-assets|models)\//, '').replace(/\.glb$/i, '').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.webp`;

export function modelLibrary(allowPending = pilotEnabled()): ModelCard[] {
  const cards = new Map<string, ModelCard>();
  for (const cat of CATALOG as any[]) for (const fam of cat.families) {
    for (const sleeve of fam.styles.length ? fam.styles : [null]) for (const fit of fam.fits.length ? fam.fits : [null]) {
      const baked = uvBakedAssetFor(fam.id, sleeve, fit, allowPending); // pilot assets count only when the pilot flag is on
      const entry: any = has3DFor({ garment: fam.id, sleeve, fit }) ? scannedEntryFor(fam.id, sleeve, fit) : null;
      if (!baked && !entry) continue;
      const entryUrl: string | null = entry ? entry.models[fit ?? ''] ?? (Object.values(entry.models)[0] as string) : null;
      const url: string = baked && (baked.rights === 'approved' || !entryUrl) ? baked.glb : entryUrl!; // pilot cards reuse the existing model thumbnail
      const id = `${fam.id}|${sleeve ?? ''}|${url}`;
      const seen = cards.get(id);
      if (seen) {
        if (fit && !seen.fits.includes(fit)) seen.fits.push(fit);
        if (!seen.categories.includes(cat.id)) seen.categories.push(cat.id);
        continue;
      }
      const caps = entry?.capabilities;
      cards.set(id, {
        id, family: fam.id, name: fam.displayName, sleeve, fit, fits: fit ? [fit] : [], category: cat.id, categories: [cat.id], url, thumb: thumbFor(url),
        kind: baked ? 'panels' : entry.parts.length > 1 ? 'parts' : 'scan',
        zones: baked ? [...new Set(baked.parts.filter(p => !p.detail).map(p => p.colorKey))] : caps.zones,
        artwork: baked ? 'Mapped to the front and back panels' : caps.text ? 'Placement preview on the front and back' : 'Colour only',
        limitations: baked ? [...(baked.limitations ?? [])] : [...(caps.limitations ?? [])],
      });
    }
  }
  return [...cards.values()];
}
