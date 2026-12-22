// The inspector's building blocks: parts, add artwork, layers, part colour and the per-side export.
import { PART_PAIR, partLabel } from './pilotPanels';
import { Eye, EyeOff, Lock, Unlock, Type, Image as ImageIcon, Shapes, ArrowUp, ArrowDown, Copy, Trash2 } from 'lucide-react';
import { layerName, layerKey, layerKind } from './panelArtOps';
import { isLocked } from './panelCommon';
import { HEX, PALETTE } from './panelCommon';

// Wearer-labelled assets list the left part before the right one.
const shownParts = (a: { lrSwap?: boolean; parts: { node: string }[] }) => (a.lrSwap ? a.parts.map((p, i) => [p, i + (/_l$/.test(p.node) ? 0.6 : /_r$/.test(p.node) ? -0.6 : 0)] as const).sort((x, y) => x[1] - y[1]).map(x => x[0]) : a.parts);

export function panelBlocks({ asset, colors, details: _details, setColors, setDetails, selPart, setSelPart, takeRef, partColor, hidden, partHex, part, onThisSide, sharedNote, side, svgReady, readOnly, problem, addText, fileInput, layerObjs, picked, pickLayer, toggleLayer, lockLayer, moveLayer, copyLayer, dropLayer, setColor, eyedrop }: any) {
  const partsBlock = (
    <ul>
      {shownParts(asset).map(p => (
        <li key={p.node}>
          <button type="button" className="ps-part" aria-pressed={selPart === p.node} onClick={() => { if (!takeRef.current(p.node)) setSelPart(p.node); }}>
            <span className="ps-swatch" style={{ background: partColor(p.node) }} aria-hidden="true" />
            <span>{partLabel(asset, p.node)}</span>
            {hidden(p.node) && <span className="ps-hint">hidden</span>}
          </button>
        </li>
      ))}
    </ul>
  );

  const addBlock = (
    <>
      <div className="ps-add">
        <button type="button" className="ps-btn" onClick={addText} disabled={!svgReady || readOnly}>Add text</button>
        <button type="button" className="ps-btn" onClick={() => fileInput.current?.click()} disabled={!svgReady || readOnly}>Upload logo</button>
      </div>
      <p className="ps-note">PNG, JPEG or WebP, up to 4 MB. New artwork goes on the {side}. Drag it onto a part.</p>
      {problem && <p className="ps-alert" role="alert">{problem}</p>}
    </>
  );

  const KIND_ICON = { text: Type, image: ImageIcon, shape: Shapes };
  const ico = { size: 18, strokeWidth: 2, 'aria-hidden': true } as const;
  const layersBlock = layerObjs.length === 0
    ? <p className="ps-note">No layers on the {side} yet. Add text, an image or a shape and it is listed here, top layer first.</p>
    : (
      <ul className="ps-layers" aria-label={`Layers on the ${side}, top first`}>
        {layerObjs.map((o: any) => {
          const name = layerName(o), locked = isLocked(o), on = picked.includes(o), Kind = KIND_ICON[layerKind(o)];
          return (
            <li key={layerKey(o)} className="ps-layer" data-active={on || undefined} data-locked={locked || undefined} data-hidden={!o.visible || undefined}>
              <button type="button" className="ps-layer-main" aria-pressed={on} disabled={locked} title={locked ? 'Locked. Unlock it to edit.' : 'Select. Shift-click adds to the selection.'} onClick={e => pickLayer(o, e.shiftKey || e.ctrlKey || e.metaKey)}><Kind {...ico} /><span>{name}</span></button>
              <button type="button" className="ps-icon" aria-label={o.visible ? `Hide ${name}` : `Show ${name}`} onClick={() => toggleLayer(o)}>{o.visible ? <Eye {...ico} /> : <EyeOff {...ico} />}</button>
              <button type="button" className="ps-icon" aria-label={locked ? `Unlock ${name}` : `Lock ${name}`} onClick={() => lockLayer(o)}>{locked ? <Lock {...ico} /> : <Unlock {...ico} />}</button>
              {on && !locked && (
                <div className="ps-layer-acts" role="group" aria-label={`${name} actions`}>
                  <button type="button" className="ps-icon" aria-label={`Move ${name} up`} onClick={() => moveLayer(o, 'forward')}><ArrowUp {...ico} /></button>
                  <button type="button" className="ps-icon" aria-label={`Move ${name} down`} onClick={() => moveLayer(o, 'backward')}><ArrowDown {...ico} /></button>
                  <button type="button" className="ps-icon" aria-label={`Copy ${name}`} onClick={() => copyLayer()}><Copy {...ico} /></button>
                  <button type="button" className="ps-icon ps-icon--danger" aria-label={`Delete ${name}`} onClick={() => dropLayer(o)}><Trash2 {...ico} /></button>
                </div>
              )}
              {locked && <button type="button" className="ps-icon ps-icon--danger" aria-label={`Delete ${name}`} onClick={() => dropLayer(o)}><Trash2 {...ico} /></button>}
            </li>
          );
        })}
      </ul>
    );

  const colourBlock = (
    <section>
      <h2>{partLabel(asset, selPart)}</h2>
      <div className="ps-colors" role="group" aria-label="Part colour">
        {PALETTE.map(([name, hex]) => (
          <button key={hex} type="button" className="ps-chip" style={{ background: hex }} aria-label={name} aria-pressed={partHex.toLowerCase() === hex.toLowerCase()} title={name} onClick={() => setColor(selPart, hex)} />
        ))}
      </div>
      {eyedrop('part')}
      {!onThisSide && <p className="ps-note">This part has no panel on the {side}. Switch sides to see it.</p>}
      <label className="ps-field">Hex colour
        <input key={`${selPart}-${partHex}`} defaultValue={partHex} maxLength={7} inputMode="text" spellCheck={false}
          onChange={e => { const v = e.target.value.trim(); e.target.setAttribute('aria-invalid', String(!HEX.test(v))); if (HEX.test(v)) setColor(selPart, v); }} />
      </label>
      {sharedNote && <p className="ps-note">{sharedNote}</p>}
      {selPart === 'sleeve_r' && colors.sleeveR && <button type="button" className="ps-btn ps-btn--quiet" onClick={() => setColors(({ sleeveR: _r, ...rest }) => rest)}>Match the {partLabel(asset, 'sleeve_l').toLowerCase()} again</button>}
      {PART_PAIR[selPart] && (() => {
        const other = asset.parts.find(x => x.node === PART_PAIR[selPart][0]);
        return other && <button type="button" className="ps-btn ps-btn--quiet" onClick={() => setColors(c => ({ ...c, [part.colorKey]: partHex.toUpperCase(), [other.colorKey]: partHex.toUpperCase() }))}>Apply to {PART_PAIR[selPart][1]}</button>;
      })()}
      {part.detail && (
        <label className="ps-check"><input type="checkbox" checked={!hidden(selPart)} onChange={e => setDetails(d => ({ ...d, [part.detail!]: { show: e.target.checked } }))} />Show the {partLabel(asset, selPart).toLowerCase()}</label>
      )}
    </section>
  );
  return { partsBlock, addBlock, layersBlock, colourBlock };
}

export function PanelExport({ side, hasCanvas, count, confirmClear, setConfirmClear, onDownload, onClear }: any) {
  return (
    <section>
      <h2>Panel</h2>
      <div className="ps-row">
        <button type="button" className="ps-btn" onClick={onDownload} disabled={!hasCanvas || count === 0} aria-describedby={count === 0 ? 'ps-export-hint' : undefined}
          title={count === 0 ? `Add text, a logo or a shape to the ${side} first` : `Download the artwork on the ${side} as a PNG`}>Download {side} artwork (PNG)</button>
        {!confirmClear
          ? <button type="button" className="ps-btn ps-btn--quiet" onClick={() => setConfirmClear(true)} disabled={count === 0}>Clear {side} artwork</button>
          : <button type="button" className="ps-btn ps-btn--danger" onClick={onClear} onBlur={() => setConfirmClear(false)}>Confirm: clear {side} artwork</button>}
      </div>
      {count === 0 && <p id="ps-export-hint" className="ps-note">Add text, a logo or a shape to the {side} to download or clear it.</p>}
      <p className="ps-note">Sizes are shown against the panel, not in millimetres. This garment has no measured calibration yet, so no real-world size is claimed.</p>
    </section>
  );
}
