// Start from a 3D model: browse the real model files the Studio serves, read what each one supports, then open it in the shared editor.
import { bakedCombosFor, uvBakedAssetFor, pilotEnabled } from './studioAssets';
import { useMemo, useState } from 'react';
import { modelLibrary, zoneLabel, KIND_LABEL, type ModelCard } from './modelCatalog';
import { hasWebGL } from './webglSupport';

const FIT_LABEL: Record<string, string> = { male: "Men's cut", female: "Women's cut", unisex: 'Unisex' };
// A garment made for one cut has no fit choice in the catalog; the card still names the cut its asset was made for.
const fitsOf = (c: ModelCard) => (c.fits.length ? c.fits : uvBakedAssetFor(c.family, c.sleeve, null, pilotEnabled())?.fits ?? []);
const fitText = (c: ModelCard) => fitsOf(c).map(f => FIT_LABEL[f] ?? f).join(', ');
const subtitle = (c: ModelCard) => [c.sleeve ? `${c.sleeve} sleeve` : '', fitText(c)].filter(Boolean).join(', ');

const FIT_WORD: Record<string, string> = { male: 'Men', female: 'Women', unisex: 'Unisex' };
// Says plainly where this card opens: flat panels with 3D, or a 3D preview only (and which cuts of the garment do have panels).
const modelNote = (c: any): string => {
  if (c.kind === 'panels') return 'Opens the flat-panel editor beside the 3D preview.';
  const other = bakedCombosFor(c.family);
  if (!other.length) return '3D preview only. This garment has no flat-panel editor yet.';
  return `3D preview only for this cut. Flat panels exist for ${[...new Set(other.map(o => `${FIT_WORD[o.fit] ?? o.fit}${o.sleeve ? `, ${o.sleeve} sleeve` : ''}`))].join('; ')}. Choose it under Build from scratch.`;
};

export default function ModelLibrary({ onOpen }: { onOpen: (card: ModelCard, category: string, fit: string | null) => void }) {
  const cards = useMemo(modelLibrary, []);
  const categories = useMemo(() => [...new Set(cards.flatMap(c => c.categories))], [cards]);
  const [cat, setCat] = useState<string | null>(null);
  const [picked, setPicked] = useState<ModelCard | null>(null);
  const [fit, setFit] = useState<string | null>(null);
  const webgl = hasWebGL();
  const shown = cat ? cards.filter(c => c.categories.includes(cat)) : cards;
  const choose = (c: ModelCard) => { setPicked(c); setFit(c.fit); requestAnimationFrame(() => document.querySelector('.ds-lib-detail')?.scrollIntoView({ block: 'nearest' })); };

  return (
    <div className="ds-lib" data-picked={picked ? '' : undefined}>
      <div className="ds-lib-main">
        <div className="ds-lib-cats" role="group" aria-label="Category">
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)}>All</button>
          {categories.map(c => <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <p className="ds-hub-note" role="status">{shown.length} model{shown.length === 1 ? '' : 's'}</p>
        <ul className="ds-lib-grid">
          {shown.map(c => (
            <li key={c.id}>
              <button type="button" className="ds-lib-card" aria-pressed={picked?.id === c.id} onClick={() => choose(c)}>
                <img src={c.thumb} alt="" width={320} height={320} loading="lazy" decoding="async"/>
                <strong>{c.name}</strong>
                <span>{subtitle(c)}</span>
                <span className="ds-lib-kind" data-kind={c.kind}>{KIND_LABEL[c.kind]}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {picked && (
        <aside className="ds-lib-detail" aria-label={`${picked.name} details`}>
          <button type="button" className="ds-lib-close" onClick={() => setPicked(null)}>Close details</button>
          <img src={picked.thumb} alt={`Front view of the ${picked.name} model`} width={320} height={320}/>
          <h3>{picked.name}</h3>
          <p className="ds-lib-kind" data-kind={picked.kind}>{KIND_LABEL[picked.kind]}</p>
          <p className="ds-hub-note" data-kind="flat">{modelNote(picked)}</p>
          <dl>
            <dt>Colour areas in 3D</dt><dd>{picked.zones.map(zoneLabel).join(', ')}</dd>
            <dt>Text and logos</dt><dd>{picked.artwork}</dd>
            {picked.kind === 'scan' && <><dt>Accuracy</dt><dd>{picked.zones.length > 1 ? 'Area edges are approximate. VFRB checks the final colour placement.' : 'One colour for the whole garment in 3D.'}</dd></>}
          </dl>
          {picked.fits.length > 1 && (
            <div className="ds-lib-cats" role="group" aria-label="Cut">
              {picked.fits.map(f => <button key={f} type="button" aria-pressed={fit === f} onClick={() => setFit(f)}>{FIT_LABEL[f] ?? f}</button>)}
            </div>
          )}
          <details>
            <summary>Technical details</summary>
            <p className="ds-lib-file">{decodeURIComponent(picked.url.split('/').pop() ?? '')}</p>
            {picked.limitations.length > 0 && <ul>{picked.limitations.map(l => <li key={l}>{l}</li>)}</ul>}
          </details>
          {!webgl && <p role="alert" className="ds-hub-note">This browser cannot show 3D. The model opens in the 2D editor.</p>}
          <button type="button" className="ds-btn ds-btn--primary" onClick={() => onOpen(picked, cat ?? picked.category, fit)}>
            {webgl ? `Open ${picked.name} in 3D` : `Open ${picked.name} in 2D`}
          </button>
        </aside>
      )}
    </div>
  );
}
