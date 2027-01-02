// Studio top bar: back, name, save state, undo/redo, the 2D/3D toggle (phones: on the stage) and the one primary action (Review & order).
// Save and PNG/PDF export live here too (phones fold Save and undo/redo into the "..." menu). A final design shows Reorder and Duplicate to edit.
// The garment picker is reached from "Change garment" and the empty canvas; Showcase appears only while it has designs.
import { pilotEnabled } from './studioAssets';
import { useEffect, useState } from 'react';
import { ArrowLeft, Undo2, Redo2, Sparkles, Save, Check, ChevronRight, ChevronDown, Shirt, Layers } from 'lucide-react';
import ActionMenu from '../../../components/ui/ActionMenu';
import { has3DFor, NO_FAMILY_3D, standIn3D, no3DReason } from './garmentCapabilities';
import { cap3D } from './garmentCatalog';
import Capability3D from './Capability3D';
import { isCustom, CUSTOM_3D_NOTE } from './customGarment';
import { VIEW_MODES } from './studioView';
import { hasWebGL } from './webglSupport';
import { garmentLabel } from '../../../utils/designName';
import './studioBar.css';

const view3DTitle = (cfg, no3D) => (no3D
  ? (isCustom(cfg.garment) ? CUSTOM_3D_NOTE
    : no3DReason(cfg.garment) ? `${no3DReason(cfg.garment)}; 2D is the exact preview`
    : NO_FAMILY_3D.has(cfg.inspirationId) ? 'No 3D model matches the garment in this photo; 2D is the exact preview'
    : standIn3D(cfg.garment) ? `The only 3D model for ${garmentLabel(cfg.garment)} is a generic stand-in, not this garment, so 3D is off; 2D is the exact preview`
    : 'No 3D model for this garment and sleeve; 2D is the exact preview')
  : cap3D(cfg) === 'verified' ? 'Verified 3D model: edits show on the matching part'
  : '3D is an approximate, read-only spatial preview; use 2D for exact colours and placement');

const PANEL_3D_NOTE = '3D is painted from your flat pieces; the shape is a preview, not a production pattern';

const PHONE = '(max-width: 599px)';
function usePhone() {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE).matches);
  useEffect(() => {
    const q = window.matchMedia(PHONE), on = () => setM(q.matches);
    q.addEventListener('change', on);
    return () => q.removeEventListener('change', on);
  }, []);
  return m;
}

// The one 2D | 3D switch: in the top bar, and on phones in the stage's top lane instead (CSS picks one), so the bar keeps room for the name.
// The chip beside the switch says what 3D this exact design has (cap3D, shared Capability3D badge).
export function ViewToggle({ cfg, viewMode, setViewMode, setHas3DLoaded, panels = false }: any) {
  const no3D = !panels && !has3DFor(cfg); // a flat-panel garment always has its own 3D
  // Narrow screens have no room for Split (CSS hides it).
  const modes: readonly string[] = VIEW_MODES;
  const noGL = panels && !hasWebGL();
  const kind = panels && cap3D(cfg) === 'none' ? 'approx' : cap3D(cfg);
  const pickView = (m: any) => { if (m !== '2d') setHas3DLoaded(true); setViewMode(m); };
  return (
    <div className="ds-view">
      <div className="ds-bar-view" role="radiogroup" aria-label="2D or 3D view">
        {modes.map(m => (
          <button key={m} type="button" role="radio" data-view-mode={m} aria-checked={viewMode === m} disabled={m !== '2d' && (no3D || noGL)}
            title={m === '2d' ? 'Exact 2D design view' : m === 'split' ? (panels ? 'Flat pieces beside the 3D preview' : no3D ? view3DTitle(cfg, no3D) : '2D editor beside the 3D preview') : panels ? PANEL_3D_NOTE : view3DTitle(cfg, no3D)} onClick={() => pickView(m)}>
            {m === 'split' ? 'Split' : m.toUpperCase()}
          </button>
        ))}
      </div>
      {cfg.garment && !panels && <span className="ds-cap3d ds-view-chip" data-cap="classic" title="This design uses the standard editor, with an approximate 3D preview. The panel editor, with matching 3D, is for garments started with Build from scratch."><span>Standard editor</span></span>}
      {import.meta.env.DEV && <span className="ds-cap3d ds-view-chip" data-cap="dev" title="VITE_STUDIO_PILOT in this dev server"><span>Pilot {pilotEnabled() ? 'on' : 'off'}</span></span>}
      {cfg.garment && (panels ? <span className="ds-cap3d ds-view-chip" data-cap="verified" title={PANEL_3D_NOTE}><Layers size={13} strokeWidth={2.2} aria-hidden="true"/><span>Panel editor</span></span> : <Capability3D short kind={kind} className={`ds-view-chip${no3D ? ' is-off' : ''}`} title={view3DTitle(cfg, no3D)}/>)}
    </div>
  );
}

export default function TopBar({ nav, cfg, setCfg, undo, redo, canUndo, canRedo, viewMode, setViewMode, setHas3DLoaded, hideViewToggle = false,
  showShowcase, setShowShowcase, showcaseCount = 0, status = null, panels = false,
  onChangeGarment, saveDesign, saving, saved, draftSaved, orderThis, ordering, downloadImage, downloadPdf, openPrintFiles, exporting, lock = null, onReorder, onDuplicate, copying = false, phoneItems = [] }: any) {
  const phone = usePhone();
  const has = !!cfg.garment;
  // Phones: the name field leaves the bar (it truncated to 'Untit…'), so renaming lives in the menu.
  const renameDesign = () => {
    const next = window.prompt('Design name', cfg.name ?? '');
    if (next !== null) setCfg(p => ({ ...p, name: next.slice(0, 80) }));
  };
  // phoneItems: stage actions that leave the stage on phones (back view, full screen, add a matching piece).
  const menu = [
    ...(phone && has ? phoneItems : []),
    phone && !lock && { label: 'Undo', onClick: undo, disabled: !canUndo },
    phone && !lock && { label: 'Redo', onClick: redo, disabled: !canRedo },
    phone && !lock && has && { label: saving ? 'Saving…' : 'Save now', onClick: saveDesign, disabled: !!saving },
    phone && !lock && has && { label: 'Rename design', onClick: renameDesign },
    phone && !lock && has && onChangeGarment && { label: 'Change garment', onClick: onChangeGarment },
    phone && lock && { label: copying ? 'Copying…' : 'Duplicate to edit', onClick: onDuplicate, disabled: copying },
    has && downloadImage && { label: exporting === 'png' ? 'Exporting PNG…' : 'Export PNG image', onClick: downloadImage, disabled: !!exporting },
    has && openPrintFiles && { label: exporting === 'print' ? 'Preparing print files…' : 'Print files (300 DPI)…', onClick: openPrintFiles, disabled: !!exporting },
    has && downloadPdf && { label: exporting === 'pdf' ? 'Exporting PDF…' : 'Export PDF spec sheet', onClick: downloadPdf, disabled: !!exporting },
  ];

  return (
    <div className="ds-bar ds-chrome" role="banner">
      <button type="button" className="ds-bar-btn ds-bar-back" onClick={() => nav('/dashboard')} aria-label="Back to dashboard" title="Back to dashboard">
        <ArrowLeft size={18} strokeWidth={2} aria-hidden="true" /><span>Back</span>
      </button>
      <h1 className="ds-bar-title">Design Studio</h1>
      {/* Design name feeds cfg.name, carried into studio_config on every save */}
      {!phone && <input className="ds-bar-name" value={cfg.name ?? ''} maxLength={80} placeholder="Untitled design" aria-label="Design name"
        readOnly={!!lock} onChange={e => setCfg(p => ({ ...p, name: e.target.value.slice(0, 80) }))} />}
      {!phone && !lock && has && onChangeGarment && (
        <button type="button" className="ds-bar-garment" onClick={onChangeGarment} aria-haspopup="dialog" title="Change garment: your artwork stays on the design">
          <Shirt size={18} aria-hidden="true"/>
          <span className="ds-bar-garment-txt"><strong>{garmentLabel(cfg.garment)}</strong>{[cfg.fit, cfg.sleeve].filter(Boolean).join(' · ') && <small>{[cfg.fit, cfg.sleeve].filter(Boolean).join(' · ')}</small>}</span>
          <ChevronDown size={14} aria-hidden="true"/>
        </button>
      )}
      <div className="ds-bar-sp" />
      {lock
        ? <span className="ds-bar-save" role="status" title="Final designs are read-only"><span className="ds-bar-save-txt">{phone ? 'Final' : lock.orderId ? `Final for order #${lock.orderId}` : 'Final for its order'}</span></span>
        : status && (status.tone === 'err'
          ? <button type="button" className="ds-bar-save" data-tone="err" onClick={saveDesign} disabled={saving} title={`${status.why ? `${status.why}. ` : ''}Select to retry`} aria-label={`${status.long}${status.why ? `. ${status.why}` : ''}. Retry save`}>
              <span className="ds-bar-save-dot" aria-hidden="true"/><span className="ds-bar-save-txt">{phone ? status.short : status.why ? `Not saved to your account: ${status.why}. Retry` : status.long}</span>
            </button>
          : <span className="ds-bar-save" role="status" aria-live="polite" data-tone={status.tone} title={status.long}><span className="ds-bar-save-dot" aria-hidden="true"/><span className="ds-bar-save-txt">{status.short}</span></span>)}

      {!phone && !lock && has && (
        <div className="ds-bar-group" role="group" aria-label="History">
          <button type="button" className="ds-bar-btn" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)"><Undo2 size={18} strokeWidth={2} aria-hidden="true" /></button>
          <button type="button" className="ds-bar-btn" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Y)"><Redo2 size={18} strokeWidth={2} aria-hidden="true" /></button>
        </div>
      )}

      {has && !hideViewToggle && <ViewToggle cfg={cfg} viewMode={viewMode} setViewMode={setViewMode} setHas3DLoaded={setHas3DLoaded} panels={panels}/>}

      {showcaseCount > 0 && !phone && (
        <button type="button" className="ds-bar-btn ds-bar-text" aria-pressed={showShowcase} aria-label="Showcase" title="Designs other customers chose to share" onClick={() => setShowShowcase(p => !p)}>
          <Sparkles size={16} strokeWidth={2} aria-hidden="true" /><span>Showcase</span>
        </button>
      )}

      {!phone && !lock && has && (
        <button type="button" className="ds-bar-btn ds-bar-text ds-bar-save-btn" onClick={saveDesign} disabled={!!saving} aria-busy={!!saving}>
          {saving ? <span className="ds-spin"/> : saved || draftSaved ? <Check size={16} aria-hidden="true"/> : <Save size={16} aria-hidden="true"/>}<span>{saving ? 'Saving' : 'Save'}</span>
        </button>
      )}
      {lock && !phone && (
        <button type="button" className="ds-bar-btn ds-bar-text" onClick={onDuplicate} disabled={copying} aria-busy={copying} data-view-only>{copying ? 'Copying…' : 'Duplicate to edit'}</button>
      )}
      <ActionMenu label="More: export and options" className="ds-bar-menu" drop="down" items={menu}/>
      {lock ? (
        <button type="button" className="ds-bar-primary" onClick={onReorder} data-view-only>Reorder</button>
      ) : has && (
        <button type="button" className="ds-bar-primary" onClick={orderThis} data-view-only disabled={ordering} aria-busy={!!ordering}>
          {ordering ? <><span className="ds-spin ds-spin--on-thread"/>Preparing…</> : <>{phone ? 'Review' : 'Review & order'}<ChevronRight size={16} aria-hidden="true"/></>}
        </button>
      )}
    </div>
  );
}
