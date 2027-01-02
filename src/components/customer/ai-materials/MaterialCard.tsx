// One suggested material. Shows only what the API returns: name, type, the reason, colour fit, catalogue description and
// VFRB's technical-check sentences. Never a quantity, yardage, price, stock level or internal code.
import { MaterialPhoto } from './MaterialPhoto';
import { specFitLines } from '../../../utils/specFit';
import type { ColourMatch, MaterialLine } from '../../../utils/aiMaterials';

const TILE = { color: 'var(--pr-ink-muted)', bg: 'var(--pr-paper-inset)' };
export const CAT: Record<string, { icon: string; color: string; bg: string }> = {
  Fabric: { icon: 'materials', ...TILE }, Thread: { icon: 'materials', ...TILE }, Elastic: { icon: 'materials', ...TILE },
  Accessories: { icon: 'package', ...TILE }, Trim: { icon: 'materials', ...TILE }, Label: { icon: 'package', ...TILE },
  Trims: { icon: 'materials', ...TILE }, Lining: { icon: 'materials', ...TILE }, Other: { icon: 'package', ...TILE },
};

// Display-only: drops internal codes like "(MAT-FAB-014)".
export const stripCodes = (s?: string | null) => s?.replace(/\s*\(?\bMAT-[A-Z]{3}-\d{3}\b\)?/g, '').trim() ?? '';

// Colour fit is the server's catalogue comparison with the order colour. It is a hint for the reviewer, not a guarantee.
const COLOUR: Record<Exclude<ColourMatch, null>, { text: string; tone: string }> = {
  exact: { text: 'Matches your colour', tone: 'ok' },
  near: { text: 'Near colour match', tone: 'warn' },
  other: { text: 'Different colour family', tone: 'warn' },
};

// garment: the customer's garment name, so the reason reads as why it may suit THIS order.
export function MaterialCard({ line, garment }: { line: MaterialLine; garment?: string }) {
  const name = stripCodes(line.name);
  const desc = stripCodes(line.description).replace(/\s+/g, ' ');
  const reason = stripCodes(line.reason);
  const specLines = specFitLines(line.specFit);
  const fit = line.colourMatch ? COLOUR[line.colourMatch] : null;
  const headId = `aimx-mat-${line.key}`;
  return (
    <article className="vfrb-card flush overflow-hidden aim-rec aimx-card" aria-labelledby={headId}>
      <MaterialPhoto line={line}/>
      <div className="aim-rec-b aimx-body">
        <h3 id={headId}>{name}</h3>
        {line.unit && <p className="aimx-unit">Unit: {line.unit}</p>}
        {fit && <span className={`aimx-chip aimx-chip--${fit.tone}`} title="Compared with your order colour in the VFRB catalogue. VFRB staff check the real fabric.">{fit.text}</span>}
        {reason ? (
          <div className="aimx-why">
            <p className="aimx-why-h">{garment ? `Why it may suit your ${garment}` : 'Why this was suggested'}</p>
            <p className="aimx-why-t">{reason}</p>
          </div>
        ) : <p className="aimx-why-none">No reason was recorded for this material.</p>}
        {desc && <p className="aimx-desc">{desc}</p>}
        {specLines.length > 0 && (
          <div className="aim-spec">
            <p className="aim-spec-h">Technical check</p>
            <ul>{specLines.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>
        )}
      </div>
    </article>
  );
}

// Adapter for older call sites (order detail, post-order reveal) that hold the raw API shape.
export function legacyToLine(rec: Record<string, any>, index = 0): MaterialLine {
  const name = String(rec.material_name ?? rec.name ?? '');
  return {
    key: `${rec.rec_id ?? 'row'}-${index}-${name}`,
    recId: typeof rec.rec_id === 'number' ? rec.rec_id : null,
    materialId: typeof rec.material_id === 'number' ? rec.material_id : typeof rec.id === 'number' ? rec.id : null,
    name,
    category: rec.category || 'Other',
    unit: rec.unit || '',
    reason: String(rec.ai_note ?? rec.note ?? ''),
    description: String(rec.description ?? ''),
    materialCode: rec.material_code ?? null,
    imageUrl: rec.image_url ?? null,
    colourMatch: rec.colour_match === 'exact' || rec.colour_match === 'near' || rec.colour_match === 'other' ? rec.colour_match : null,
    specFit: rec.spec_fit ?? null,
  };
}
