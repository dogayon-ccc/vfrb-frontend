// One place that says which editor each start path lands in, so the picker, model library and docs cannot disagree.
import { EDITOR_LABEL, CHIP_LABEL } from './editorLabels';
import { CATALOG, FAMILY_BY_NAME, applyGarment } from './garmentCatalog';
import { ENTRIES, openTarget } from './designGallery';
import { uvBakedAssetFor, pilotEnabled } from './studioAssets';
import { modelLibrary } from './modelCatalog';

export type TemplateKind = 'set' | 'single' | 'dress';
export type Editor = 'panels' | 'classic' | 'inspiration';
export const KIND_LABEL: Record<TemplateKind, string> = { set: 'Uniform set', single: 'Single garment', dress: 'Dress' };

// A set needs both pieces to exist; a dress is one complete one-piece garment; everything else is a single garment.
export function templateKind(d: any): TemplateKind {
  if (d.pieces?.top && d.pieces?.bottom) return 'set';
  if (d.piece === 'dress') return 'dress';
  return d.piece === 'set' ? 'set' : 'single';
}

interface Piece { garment: string; sleeve: string | null; fit: string | null; panels: boolean }
export interface TemplateRoute { id: string; name: string; kind: TemplateKind; editor: Editor; top: Piece | null; bottom: Piece | null }

const pieceFor = (garment: string, category: string | undefined, target: any, allowPending: boolean): Piece => {
  const c: any = applyGarment({}, garment, target ?? { category });
  return { garment, sleeve: c.sleeve ?? null, fit: c.fit ?? target?.fit ?? null, panels: !!uvBakedAssetFor(c.garment, c.sleeve, c.fit, allowPending) };
};

export function templateRoute(d: any, allowPending = pilotEnabled()): TemplateRoute {
  const kind = templateKind(d), t: any = openTarget(d);
  const base = { id: d.id, name: d.name, kind };
  if (!t) return { ...base, editor: 'inspiration', top: null, bottom: null };
  const top = pieceFor(t.garment, t.category, t, allowPending);
  const bottom = d.pieces?.bottom && kind === 'set' ? pieceFor(d.pieces.bottom, t.category, null, allowPending) : null;
  return { ...base, editor: top.panels ? 'panels' : 'classic', top, bottom };
}

export interface MatrixRow { path: 'scratch' | 'model' | 'template'; name: string; sleeve: string | null; fit: string | null; editor: Editor; label: string }

export function routingMatrix(allowPending = pilotEnabled()): MatrixRow[] {
  const rows: MatrixRow[] = [];
  for (const cat of CATALOG as any[]) for (const fam of cat.families) {
    if (!FAMILY_BY_NAME[fam.id]) continue;
    for (const sleeve of fam.styles.length ? fam.styles : [null]) for (const fit of fam.fits.length ? fam.fits : [null]) {
      const panels = !!uvBakedAssetFor(fam.id, sleeve, fit, allowPending);
      rows.push({ path: 'scratch', name: fam.displayName, sleeve, fit, editor: panels ? 'panels' : 'classic', label: panels ? EDITOR_LABEL.panels : EDITOR_LABEL.classic });
    }
  }
  for (const c of modelLibrary(allowPending)) rows.push({ path: 'model', name: c.name, sleeve: c.sleeve, fit: c.fit, editor: c.kind === 'panels' ? 'panels' : 'classic', label: c.kind === 'panels' ? EDITOR_LABEL.panels : EDITOR_LABEL.model });
  for (const d of ENTRIES as any[]) { const r = templateRoute(d, allowPending); rows.push({ path: 'template', name: `${r.name} [${KIND_LABEL[r.kind]}]`, sleeve: r.top?.sleeve ?? null, fit: r.top?.fit ?? null, editor: r.editor, label: r.bottom ? `top: ${r.top!.panels ? CHIP_LABEL.panels : CHIP_LABEL.classic}; bottom: ${r.bottom.panels ? CHIP_LABEL.panels : CHIP_LABEL.classic}` : r.editor === 'inspiration' ? EDITOR_LABEL.reference : r.editor === 'panels' ? EDITOR_LABEL.panels : EDITOR_LABEL.classic }); }
  return rows;
}
