// Theme drawer: save this colour scheme by name, apply it to the piece (or both pieces), or open its garment.
import { useState } from 'react';
import Drawer from '../../../components/ui/Drawer';
import { garmentLabel } from '../../../utils/designName';
import { THEME_LIMIT, canOpenTheme, listThemes, removeTheme, saveTheme } from './uniformThemes';

export default function ThemeDrawer({ cfg, uset, onApply, onApplyBoth, onOpen, onClose }: any) {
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
      <form className="ds-theme-save" onSubmit={save}>
        <label>Theme name<input value={name} maxLength={60} onChange={e => setName(e.target.value)} placeholder="Company navy"/></label>
        <button type="submit" className="ds-btn ds-btn--primary" disabled={!name.trim()}>Save current colours</button>
      </form>
      <p role="status" className="ds-theme-note">{note}</p>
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
