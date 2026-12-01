// One suggested material. Shows only what the API returns: name, type, the reason, colour fit, catalogue description and
// VFRB's technical-check sentences. Never a quantity, yardage, price, stock level or internal code.
import { NavIcon } from '../../ui/icons';
import { materialColour } from '../../../utils/materialColour';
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

// Only our Cloudinary account or the app's own /storage uploads; seeded /material-images/ are third-party stock.
const OWN_CLOUD = (import.meta.env.VITE_MODEL_BASE_URL || '').match(/^https:\/\/res\.cloudinary\.com\/[^/]+\//)?.[0];
const isOwnImage = (url?: string | null) => {
  if (!url) return false;
  if (OWN_CLOUD && url.startsWith(OWN_CLOUD)) return true;
  try { return new URL(url, window.location.origin).pathname.startsWith('/storage/'); } catch { return false; }
};

const weave = (hex: string) => `repeating-linear-gradient(0deg, rgb(255 255 255 / .09) 0 2px, transparent 2px 4px),
  repeating-linear-gradient(90deg, rgb(0 0 0 / .11) 0 2px, transparent 2px 4px), ${hex}`;

function SwatchTile({ hex, label }: { hex: string | null; label: string }) {
  return <div className="aim-tile" aria-hidden="true" style={{ background: weave(hex ?? 'var(--bg-surface-2)') }}><span className="aim-type">{label}</span></div>;
}

function SpoolGlyph({ hex, label }: { hex: string | null; label: string }) {
  const c = hex ?? 'var(--text-faint)';
  return (
    <div className="aim-tile aim-tile--paper" aria-hidden="true">
      <svg width="64" height="88" viewBox="0 0 64 88">
        <rect x="6" y="4" width="52" height="10" rx="3" fill="var(--kraft, #C9A27A)"/>
        <rect x="6" y="74" width="52" height="10" rx="3" fill="var(--kraft, #C9A27A)"/>
        <rect x="12" y="14" width="40" height="60" fill={c}/>
        {[22, 30, 38, 46, 54, 62].map((y) => <line key={y} x1="12" x2="52" y1={y} y2={y + 2} stroke="rgb(0 0 0 / .16)" strokeWidth="1.5"/>)}
        <path d="M52 40 C60 44 58 56 62 62" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round"/>
      </svg>
      <span className="aim-type">{label}</span>
    </div>
  );
}

// Colour fit is the server's catalogue comparison with the order colour. It is a hint for the reviewer, not a guarantee.
const COLOUR: Record<Exclude<ColourMatch, null>, { text: string; tone: string }> = {
  exact: { text: 'Matches your colour', tone: 'ok' },
  near: { text: 'Near colour match', tone: 'warn' },
  other: { text: 'Different colour family', tone: 'warn' },
};

export function MaterialCard({ line, index }: { line: MaterialLine; index?: number }) {
  const cat = CAT[line.category] ?? CAT.Other;
  const name = stripCodes(line.name);
  const desc = stripCodes(line.description).replace(/\s+/g, ' ');
  const reason = stripCodes(line.reason);
  const specLines = specFitLines(line.specFit);
  const fit = line.colourMatch ? COLOUR[line.colourMatch] : null;
  const kind = /thread/i.test(line.category) ? 'spool' : /fabric|lining/i.test(line.category) ? 'swatch' : null;
  const hex = materialColour(line.name) as string | null;
  const headId = `aimx-mat-${line.key}`;
  return (
    <article className="vfrb-card flush overflow-hidden aim-rec aimx-card" aria-labelledby={headId}>
      {isOwnImage(line.imageUrl) ? <img src={line.imageUrl as string} alt="" loading="lazy" className="aim-tile aim-tile--img"/>
        : kind === 'swatch' ? <SwatchTile hex={hex} label={line.category}/>
        : kind === 'spool' ? <SpoolGlyph hex={hex} label={line.category}/>
        : <div className="aim-tile aim-tile--paper" aria-hidden="true"><NavIcon name={cat.icon} size={32} color={cat.color}/><span className="aim-type">{line.category}</span></div>}
      <div className="aim-rec-b aimx-body">
        <h3 id={headId}>{index != null && <span className="aimx-n" aria-hidden="true">{index + 1}</span>}{name}</h3>
        {line.unit && <p className="aimx-unit">Unit: {line.unit}</p>}
        {fit && <span className={`aimx-chip aimx-chip--${fit.tone}`} title="Compared with your order colour in the VFRB catalogue. VFRB staff check the real fabric.">{fit.text}</span>}
        {reason ? (
          <div className="aimx-why">
            <p className="aimx-why-h">Why this was suggested</p>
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
    key: String(rec.rec_id ?? `${name}-${index}`),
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
