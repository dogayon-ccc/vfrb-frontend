// What a pieces export will contain, stated from the design itself (no size, DPI or bleed is known, so none is claimed).
import { partHidden } from './panelFlat.ts';
import { partLabel } from './pilotPanels.ts';
import type { PanelArt, UvBakedAsset } from './studioAssets.ts';

export interface ExportCheck { level: 'ok' | 'warn'; text: string }

export function exportChecks(asset: UvBakedAsset, details: Record<string, { show?: boolean }>, art: PanelArt | null, mirror: boolean): ExportCheck[] {
  const out: ExportCheck[] = [], hidden = asset.parts.filter(p => partHidden(asset, details, p.node)), n = (art?.front.length ?? 0) + (art?.back.length ?? 0);
  const names = (art?.front.length ? ['front'] : []).concat(art?.back.length ? ['back'] : []);
  out.push(n ? { level: 'ok', text: `Artwork on ${names.join(' and ')}: ${n} ${n === 1 ? 'layer' : 'layers'}.` } : { level: 'warn', text: 'No artwork yet: the pieces export as plain colour.' });
  if (hidden.length) out.push({ level: 'warn', text: `Hidden, so not exported: ${hidden.map(p => partLabel(asset, p.node).toLowerCase()).join(', ')}.` });
  if (mirror) out.push({ level: 'warn', text: 'Mirrored for transfer printing: text reads reversed on the sheet.' });
  return out;
}
