// Theme drawer: one-tap design variants of this garment, then saved themes: save this colour scheme by name, apply it to the piece (or both pieces), or open its garment.
import { useState } from 'react';
import Drawer from '../../../components/ui/Drawer';
import { garmentLabel } from '../../../utils/designName';
import { THEME_LIMIT, canOpenTheme, listThemes, removeTheme, saveTheme, variantColors, variantsFor } from './uniformThemes';
import { bestInk } from './colorRules';
import { customPaths } from './garmentPaths';
import { zonesFor } from './dsShared';
import { getGarmentPaths } from './garmentPaths';
import GarmentThumb from './GarmentThumb';
import PanelThumb from './PanelThumb';
import { uvBakedAssetFor } from './studioAssets';

const ACCENTS = [['White', '#ffffff'], ['Navy', '#1e3a5f'], ['Black', '#111111'], ['Gold', '#c8a96e'], ['Maroon', '#7a1f2b'], ['Green', '#1f5c45'], ['Sky', '#8fbfe0']];

// The current garment in each variant: its own flat panels when it has them, else its sketch.
function Variants({ cfg, uset, onVariant, onDone }: any) {
  const body = cfg.colors.body ?? '#1e3a5f', trim = cfg.colors.collar;
  const [accent, setAccent] = useState<string>(trim && trim !== body ? trim : bestInk(body).ink === '#ffffff' ? '#ffffff' : '#1e3a5f');
  const [both, setBoth] = useState(false);
  const asset = uvBakedAssetFor(cfg.garment, cfg.sleeve, cfg.fit);
  const paths: any = cfg.custom ? customPaths(cfg.garment, cfg.custom, cfg.sleeve) : getGarmentPaths(cfg.garment, cfg.sleeve);
  const zones = asset ? asset.parts.map(p => p.colorKey) : [...zonesFor(cfg.garment, cfg.sleeve, cfg.fit), ...(paths.waistband ? ['waistband'] : [])];
  const list = variantsFor(zones);
  return (
    <section className="ds-variants" aria-label="Design variants">
      <h3>Design variants</h3>
      <p className="ds-theme-note">Your main colour stays. Pick an accent, then tap a design.</p>
      <div className="ds-variant-accents" role="group" aria-label="Accent colour">
        {ACCENTS.map(([n, c]) => <button key={c} type="button" aria-label={n} aria-pressed={accent === c} style={{ background: c }} onClick={() => setAccent(c)}/>)}
        <input type="color" aria-label="Custom accent colour" value={accent} onChange={e => setAccent(e.target.value)}/>
      </div>
      {uset && <label className="ds-variant-both"><input type="checkbox" checked={both} onChange={e => setBoth(e.target.checked)}/> Apply to both pieces</label>}
      <div className="ds-variant-groups">
      {[...new Set(list.map(v => v.group))].map(g => (
        <div key={g}>
          <h4>{g}</h4>
          <div className="ds-variant-grid">
            {list.filter(v => v.group === g).map(v => {
              const colors = variantColors(cfg.colors, v.accent, accent);
              const sketch = <GarmentThumb paths={paths} colors={colors} size={72}/>;
              return (
                <button key={v.id} type="button" onClick={() => { onVariant(v.accent, accent, both); onDone(`${v.name} applied.`); }}>
                  <span className="ds-variant-img">{asset ? <PanelThumb asset={asset} colors={colors} fallback={sketch}/> : sketch}</span>
                  {v.name}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      </div>
    </section>
  );
}

export default function ThemeDrawer({ cfg, uset, onVariant, onApply, onApplyBoth, onOpen, onClose }: any) {
  const [themes, setThemes] = useState(() => listThemes());
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const save = (e: any) => {
    e.preventDefault();
    const next = saveTheme(cfg, name);
    if (next) { setThemes(next); setName(''); }
    setNote(next ? 'Theme saved.' : 'Could not save this theme in this browser.');
  };
  const run = (fn: any, t: any, done: string) => setNote(fn(t) === false ? '' : done);
  return (
    <Drawer title="Uniform themes" subtitle="Saved in this browser only. Orders and saved designs are not changed." onClose={onClose}>
      <Variants cfg={cfg} uset={uset} onVariant={onVariant} onDone={setNote}/>
      <p role="status" className="ds-theme-note">{note}</p>
      <h3 className="ds-variant-saved">Saved themes</h3>
      <form className="ds-theme-save" onSubmit={save}>
        <label>Theme name<input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Company navy"/></label>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={!name.trim()}>Save current colours</button>
      </form>
      {!themes.length && <p className="ds-theme-note">No themes yet. Colour a garment, name it, then save it to reuse on other garments.</p>}
      <ul className="ds-theme-list" aria-label={`Saved themes, up to ${THEME_LIMIT}`}>
        {themes.map(t => (
          <li key={t.id}>
            <div className="ds-theme-head">
              <strong>{t.name}</strong>
              <span>{garmentLabel(t.garment)}</span>
              <span className="ds-theme-dots" aria-hidden="true">
                {[...new Set(Object.values(t.colors) as string[])].slice(0, 5).map(c => <i key={c} style={{ background: c }}/>)}
              </span>
            </div>
            <div className="ds-theme-acts">
              <button type="button" className="ds-btn" onClick={() => run(onApply, t, 'Colours applied.')}>Apply colours</button>
              {uset && <button type="button" className="ds-btn" onClick={() => run(onApplyBoth, t, 'Applied to both pieces.')}>Apply to both</button>}
              <button type="button" className="ds-btn" disabled={!canOpenTheme(t, uset)} onClick={() => { if (onOpen(t) !== false) onClose(); }}>Open garment</button>
              <button type="button" className="ds-btn" aria-label={`Delete ${t.name}`} onClick={() => { setThemes(removeTheme(t.id)); setNote('Theme deleted.'); }}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </Drawer>
  );
}
