// The Scene tab: how the cloth and the stage look in 3D, plus the picture, video and piece downloads.
import { useRef, useState, type RefObject } from 'react';
import { FABRIC_LOOKS, lookById, normalizeLook } from './fabricLooks';
import { BACKDROPS, backdropCss, type PreviewLook } from './previewLook';
import { VIDEO_SECONDS, VIDEO_SHAPES, videoType, download, downloadBlob, type Viewer3D, type VideoShape } from './previewCapture';
import { panelPiecesZip, NOT_CALIBRATED } from './panelExport';
import { exportChecks } from './exportChecks';
import type { UvBakedAsset, PanelArt } from './studioAssets';

export interface PreviewControlsProps {
  asset: UvBakedAsset; colors: Record<string, string>; details: Record<string, { show?: boolean }>; art: () => PanelArt;
  preview: PreviewLook; setPreview: (p: Partial<PreviewLook>) => void;
  look?: string; onLook?: (id: string) => void; readOnly: boolean;
  viewer: RefObject<Viewer3D>; has3d: boolean;
}

export default function PreviewControls(p: PreviewControlsProps) {
  const { preview, setPreview, asset } = p;
  const [shape, setShape] = useState<VideoShape>('portrait');
  const [seconds, setSeconds] = useState<number>(8);
  const [mirror, setMirror] = useState(false);
  const [busy, setBusy] = useState<null | 'video' | 'zip'>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const canVideo = !!videoType();
  const slider = (label: string, key: 'weave' | 'knit' | 'wrinkles', min: number, max: number) => (
    <label className="ps-field">{label}
      <input type="range" min={min} max={max} step={0.05} value={preview[key]} onChange={e => setPreview({ [key]: Number(e.target.value) })} />
      <output>{Math.round(preview[key] * 100)}%</output>
    </label>
  );

  const snapshot = () => {
    const url = p.viewer.current?.snapshot(preview.backdrop);
    if (url) download(url, `${asset.slug}-3d.png`); else setMessage('The 3D preview is not ready yet.');
  };
  const record = async () => {
    if (!p.viewer.current) return setMessage('The 3D preview is not ready yet.');
    abort.current = new AbortController(); setBusy('video'); setProgress(0); setMessage(null);
    try {
      const { blob, ext } = await p.viewer.current.record({ shape, seconds, backdrop: preview.backdrop, onProgress: setProgress, signal: abort.current.signal });
      downloadBlob(blob, `${asset.slug}-turntable.${ext}`); setMessage(`Video downloaded (${ext.toUpperCase()}).`);
    } catch (e) { setMessage((e as Error).message === 'cancelled' ? 'Recording cancelled.' : 'This browser could not record the video.'); }
    finally { setBusy(null); }
  };
  const pieces = async () => {
    setBusy('zip'); setMessage(null);
    try { downloadBlob(await panelPiecesZip(asset, p.colors, p.details, p.art(), mirror), `${asset.slug}-pieces-not-calibrated.zip`); setMessage('Pieces downloaded.'); }
    catch (e) { console.error(e); setMessage('The pieces could not be exported.'); }
    finally { setBusy(null); }
  };

  return (
    <>
      {asset.cloth && (
        <section>
          <h2>Fabric appearance</h2>
          {p.onLook && (
            <label className="ps-field">Weave
              <select value={normalizeLook(p.look)} disabled={p.readOnly} onChange={e => p.onLook!(e.target.value)}>
                {FABRIC_LOOKS.map(l => <option key={l.id} value={l.id}>{l.id === 'plain' ? 'Standard jersey' : l.label}</option>)}
              </select>
            </label>
          )}
          {p.onLook && <p className="ps-note">{lookById(p.look).hint}. VFRB confirms the real fabric before production.</p>}
          {slider('Weave depth', 'weave', 0, 1)}
          {slider('Weave size', 'knit', 0.6, 2.4)}
          {slider('Creases', 'wrinkles', 0, 1)}
          <label className="ps-check"><input type="checkbox" checked={preview.folds} onChange={e => setPreview({ folds: e.target.checked })} />Fold shadows</label>
        </section>
      )}
      <section>
        <h2>Scene</h2>
        <div className="ps-colors" role="group" aria-label="Backdrop">
          {Object.entries(BACKDROPS).map(([id, b]) => <button key={id} type="button" className="ps-chip" style={{ background: backdropCss(id) }} title={b.label} aria-label={b.label} aria-pressed={preview.backdrop === id} onClick={() => setPreview({ backdrop: id })} />)}
        </div>
        <label className="ps-field">Lighting
          <select value={preview.light} onChange={e => setPreview({ light: e.target.value as PreviewLook['light'] })}><option value="studio">Studio</option><option value="daylight">Daylight</option></select>
        </label>
        {asset.cloth && <label className="ps-check"><input type="checkbox" checked={preview.hanger} onChange={e => setPreview({ hanger: e.target.checked })} />Show a hanger</label>}
        <p className="ps-note">These change the preview only, not your design or order.</p>
      </section>
      <section>
        <h2>Pictures and video</h2>
        {!p.has3d && <p className="ps-note">Open Split or 3D to take a picture or record.</p>}
        <div className="ps-row"><button type="button" className="ps-btn" onClick={snapshot} disabled={!p.has3d || !!busy}>Download 3D picture (PNG)</button></div>
        <div className="ps-pairrow">
          <label className="ps-field">Video shape<select value={shape} onChange={e => setShape(e.target.value as VideoShape)}>{Object.entries(VIDEO_SHAPES).map(([id, v]) => <option key={id} value={id}>{v.label}</option>)}</select></label>
          <label className="ps-field">Length<select value={seconds} onChange={e => setSeconds(Number(e.target.value))}>{VIDEO_SECONDS.map(n => <option key={n} value={n}>{n} seconds</option>)}</select></label>
        </div>
        <div className="ps-row" style={{ marginTop: '0.7rem' }}>
          {busy === 'video'
            ? <button type="button" className="ps-btn ps-btn--danger" onClick={() => abort.current?.abort()}>Cancel recording ({Math.round(progress * 100)}%)</button>
            : <button type="button" className="ps-btn" onClick={() => void record()} disabled={!p.has3d || !canVideo || !!busy}>Record turntable video</button>}
        </div>
        <p className="ps-note">{canVideo ? 'Keep this tab open and in front while it records.' : 'This browser cannot record video.'}</p>
      </section>
      <section>
        <h2>Garment pieces</h2>
        <label className="ps-check"><input type="checkbox" checked={mirror} onChange={e => setMirror(e.target.checked)} />Mirror for transfer printing</label>
        <ul className="ps-checks" aria-label="Before you download">{exportChecks(asset, p.details, p.art(), mirror).map(c => <li key={c.text} data-level={c.level}>{c.text}</li>)}</ul>
        <div className="ps-row"><button type="button" className="ps-btn" onClick={() => void pieces()} disabled={!!busy}>{busy === 'zip' ? 'Preparing pieces' : 'Download pieces (ZIP)'}</button></div>
        <p className="ps-note">{NOT_CALIBRATED}</p>
        {message && <p className="ps-note" role="status">{message}</p>}
      </section>
    </>
  );
}
