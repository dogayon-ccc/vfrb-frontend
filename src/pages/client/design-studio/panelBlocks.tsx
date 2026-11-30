// The inspector's building blocks: parts, add artwork, layers, part colour and the per-side export.
import { PART_LABEL } from './pilotPanels';
import { layerName } from './panelArtOps';
import { HEX, PALETTE } from './panelCommon';

export function panelBlocks({ asset, colors, details: _details, setColors, setDetails, selPart, setSelPart, takeRef, partColor, hidden, partHex, part, onThisSide, sharedNote, side, svgReady, readOnly, problem, addText, fileInput, layerObjs, active, pickLayer, toggleLayer, dropLayer, setColor, eyedrop }: any) {
  const partsBlock = (
    <ul>
      {asset.parts.map(p => (
        <li key={p.node}>
          <button type="button" className="ps-part" aria-pressed={selPart === p.node} onClick={() => { if (!takeRef.current(p.node)) setSelPart(p.node); }}>
            <span className="ps-swatch" style={{ background: partColor(p.node) }} aria-hidden="true" />
            <span>{PART_LABEL[p.node] ?? p.node}</span>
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

  const layersBlock = layerObjs.length === 0
    ? <p className="ps-note">No layers on the {side} yet. Add text or a logo and it is listed here.</p>
    : (
      <ul className="ps-layers">
        {layerObjs.map((o, i) => (
          <li key={i} className="ps-layer" data-active={active?.getActiveObject() === o || undefined}>
            <button type="button" className="ps-layer-main" onClick={() => pickLayer(o)}>{layerName(o)}</button>
            <button type="button" className="ps-icon" aria-label={o.visible ? `Hide ${layerName(o)}` : `Show ${layerName(o)}`} aria-pressed={!o.visible} onClick={() => toggleLayer(o)}>{o.visible ? 'Hide' : 'Show'}</button>
            <button type="button" className="ps-icon ps-icon--danger" aria-label={`Delete ${layerName(o)}`} onClick={() => dropLayer(o)}>Delete</button>
          </li>
        ))}
      </ul>
    );

  const colourBlock = (
    <section>
      <h2>{PART_LABEL[selPart] ?? selPart}</h2>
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
      {selPart === 'sleeve_r' && colors.sleeveR && <button type="button" className="ps-btn ps-btn--quiet" onClick={() => setColors(({ sleeveR: _r, ...rest }) => rest)}>Match the left sleeve again</button>}
      {part.detail && (
        <label className="ps-check"><input type="checkbox" checked={!hidden(selPart)} onChange={e => setDetails(d => ({ ...d, [part.detail!]: { show: e.target.checked } }))} />Show the {(PART_LABEL[selPart] ?? '').toLowerCase()}</label>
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
        <button type="button" className="ps-btn" onClick={onDownload} disabled={!hasCanvas || count === 0}>Download {side} artwork (PNG)</button>
        {!confirmClear
          ? <button type="button" className="ps-btn ps-btn--quiet" onClick={() => setConfirmClear(true)} disabled={count === 0}>Clear {side} artwork</button>
          : <button type="button" className="ps-btn ps-btn--danger" onClick={onClear} onBlur={() => setConfirmClear(false)}>Confirm: clear {side} artwork</button>}
      </div>
      <p className="ps-note">Sizes are shown against the panel, not in millimetres. This garment has no measured calibration yet, so no real-world size is claimed.</p>
    </section>
  );
}
