import { default2dMode } from './panelMode';
import TraceLayer from './TraceLayer';
import TraceControls from './TraceControls';
import { hasScreenEyedropper, pickScreenColour } from './eyedropper';
import { lazy, Suspense, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { ActiveSelection, Canvas as FabricCanvas, type FabricObject } from 'fabric';
import { PANEL_ART_MAX_OBJECTS, type UvBakedAsset, type PanelArt } from './studioAssets';
import {
  canvasSize, frameSize, partLabel,
  type PanelSide, type SvgPanel,
} from './pilotPanels';
import { panelSpots } from './panelSpots';
import { panelZones, layoutObjects, layoutFonts, inkFor } from './panelLayouts';
import { layoutsFor, type OfferedLayout } from './layoutLibrary';
import LayoutPicker from './LayoutPicker';
import { readArt, type ArtInfo } from './panelArtOps';
import { ensureFonts } from './studioFonts';
import PanelArtInspector from './PanelArtInspector';
import PanelCanvasBar, { type PanelTool } from './PanelCanvasBar';
import { usePanelHistory, type PanelSnapshot } from './usePanelHistory';
import { useSideBySide, bindUndoKeys } from './panelStage';
import PanelSelectionBar from './PanelSelectionBar';
import { equalHost } from './panelGeometry';
import { usePanelPan } from './usePanelPan';
import View3DButtons, { type View3D } from './View3DButtons';
import { hasWebGL } from './webglSupport';
import PreviewControls from './PreviewControls';
import { backdropCss, loadPreview, savePreview, type PreviewLook } from './previewLook';
import type { Viewer3D } from './previewCapture';
import { loadPanels, paintParts, partColorOf, partHidden } from './panelFlat';
import { SIDES, PALETTE, UPLOAD_TYPES, TEX_W, PANEL_PROPS, styleControls, isLocked } from './panelCommon';
import { usePanelCanvases } from './usePanelCanvases';
import { usePanelArtActions } from './usePanelArtActions';
import PanelOutline from './PanelOutline';
import PanelCaptions from './PanelCaptions.tsx'; // explicit: on a case-insensitive filesystem './PanelCaptions' also matches panelCaptions.ts
import { pieceCaptions } from './panelCaptions';
import { panelBlocks, PanelExport } from './panelBlocks';
import './pilotStudio.css';

const PilotViewport3D = lazy(() => import('./PilotViewport3D'));

export type Mode = 'pattern' | 'split' | '3d';
const sheetSize = (host: { w: number; h: number }, aspect: number) => (host.w / host.h > aspect ? { w: host.h * aspect, h: host.h } : { w: host.w, h: host.w / aspect });

function useNarrow() {
  const q = '(max-width: 900px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q), f = () => setN(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return n;
}

export type PanelDetails = Record<string, { show: boolean }>;

// Imperative handle for the host Studio: a flat front/back picture of the design (for thumbnails and the order preview).
export interface PanelWorkspaceHandle { preview: (side: PanelSide) => string | null; undo: () => void; redo: () => void }

export interface PanelWorkspaceProps {
  asset: UvBakedAsset;
  colors: Record<string, string>;
  setColors: (update: (prev: Record<string, string>) => Record<string, string>) => void;
  details: PanelDetails;
  setDetails: (update: (prev: PanelDetails) => PanelDetails) => void;
  /** Artwork to open with; read once per garment. */
  initialArt: PanelArt | null;
  /** Called (debounced) with the current artwork. Return 'full' when it could not be kept. */
  onArt: (art: PanelArt) => 'saved' | 'full' | void;
  persist: 'device' | 'design';
  embedded?: boolean;
  title?: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  initialNotice?: string | null;
  handleRef?: Ref<PanelWorkspaceHandle>;
  readOnly?: boolean;
  /** Controlled view: the host Studio's top-bar 2D/3D switch drives it. Omit for the standalone page. */
  mode?: Mode;
  onMode?: (m: Mode) => void;
  /** Lets the host's own undo and redo buttons follow the panel timeline. */
  onHistory?: (can: { undo: boolean; redo: boolean }) => void;
  /** The weave saved with the design (cloth garments only). */
  look?: string;
  onLook?: (id: string) => void;
  /** Reference tracing guide: drawn over the panel in use, never part of the artwork. */
  trace?: any;
  setTrace?: (v: any) => void;
}

export function PanelWorkspace({ trace = null, setTrace, asset, colors, setColors, details, setDetails, initialArt, onArt, persist, embedded = false, title = 'Scrub top, short sleeve', subtitle = 'Pilot garment, base size only. Source licence not confirmed.', headerExtra, initialNotice = null, handleRef, readOnly = false, mode: modeProp, onMode: onModeProp, onHistory, look, onLook }: PanelWorkspaceProps) {
  const [preview, setPreviewState] = useState<PreviewLook>(loadPreview);
  const setPreview = useCallback((p: Partial<PreviewLook>) => setPreviewState(v => { const n = { ...v, ...p }; savePreview(n); return n; }), []);
  const viewer = useRef<Viewer3D>(null);
  const [rightTab, setRightTab] = useState<'design' | 'scene'>('design');
  const narrow = useNarrow();
  const [modeLocal, setModeLocal] = useState<Mode>(default2dMode);
  const mode = modeProp ?? modeLocal;
  const setMode = useCallback((m: Mode) => { if (onModeProp) onModeProp(m); else setModeLocal(m); }, [onModeProp]);
  const [side, setSide] = useState<PanelSide>('front');
  const [selPart, setSelPart] = useState(asset.parts[0].node);
  // Eyedropper fallback for browsers without the screen EyeDropper API: arm it, then tap a part to copy its colour onto the target.
  const [armed, setArmed] = useState<'part' | 'text' | null>(null);
  const armObj = useRef<FabricObject | null>(null), takeRef = useRef<(node: string) => boolean>(() => false);
  const [sel, setSel] = useState<ArtInfo | null>(null);
  const [counts, setCounts] = useState<Record<PanelSide, number>>({ front: 0, back: 0 });
  const [svg, setSvg] = useState<{ state: 'loading' | 'error' | 'ready'; panels: Record<PanelSide, SvgPanel[]> }>({ state: 'loading', panels: { front: [], back: [] } });
  const [panelsVersion, setPanelsVersion] = useState(0);
  const [ready3d, setReady3d] = useState(false);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [problem, setProblem] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<'idle' | 'saved' | 'full'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);
  const [mtab, setMtab] = useState<'parts' | 'colour' | 'add' | 'layers' | 'edit' | 'scene'>('parts');
  const [hostSize, setHostSize] = useState<Record<PanelSide, { w: number; h: number }>>({ front: { w: 0, h: 0 }, back: { w: 0, h: 0 } });

  const hosts = useRef<Record<PanelSide, HTMLDivElement | null>>({ front: null, back: null });
  const panelEls = useRef<Record<PanelSide, HTMLElement | null>>({ front: null, back: null });
  const fabricRoots = useRef<Record<PanelSide, HTMLDivElement | null>>({ front: null, back: null });
  const texCanvases = useMemo(() => {
    const mk = (s: PanelSide) => { const c = document.createElement('canvas'), { width, height } = canvasSize(asset.frames[s], TEX_W); c.width = width; c.height = height; return c; };
    return { front: mk('front'), back: mk('back') };
  }, [asset]);
  const fcs = useRef<Partial<Record<PanelSide, FabricCanvas>>>({});
  const hydrated = useRef(false);
  const loading = useRef(false);
  const [artTick, setArtTick] = useState(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const [tool, setTool] = useState<PanelTool>('select');
  const [zoom, setZoom] = useState(1);
  const [grid, setGrid] = useState(false);
  const [view3d, setView3d] = useState<{ angle: View3D | null; reset: number }>({ angle: null, reset: 0 });
  const initialArtRef = useRef(initialArt), onArtRef = useRef(onArt);
  const recordRef = useRef<() => void>(() => {}), resetRef = useRef<() => void>(() => {});
  onArtRef.current = onArt;
  const objectsOf = (c: FabricCanvas | undefined): unknown[] => ((c?.toObject(PANEL_PROPS) as { objects?: unknown[] } | undefined)?.objects ?? []);
  const [busy, setBusy] = useState(false);
  const webgl = useMemo(() => hasWebGL(), []);
  const view = narrow && mode === 'split' ? 'pattern' : mode;
  const sbs = useSideBySide(), pair = sbs.pair && view === 'pattern';
  const frames = asset.frames;

  const partColor = useCallback((node: string) => partColorOf(asset, colors, node), [asset, colors]);
  const hidden = useCallback((node: string) => partHidden(asset, details, node), [asset, details]);

  useEffect(() => {
    let stale = false;
    loadPanels(asset).then(out => { if (!stale) setSvg({ state: 'ready', panels: out }); })
      .catch(() => { if (!stale) setSvg(s => ({ ...s, state: 'error' })); });
    return () => { stale = true; };
  }, [asset]);

  const bump = useRef<{ t: number; timer: number | null }>({ t: 0, timer: null });
  const paintTex = useCallback(() => {
    for (const s of SIDES) {
      const t = texCanvases[s], ctx = t.getContext('2d'); if (!ctx) continue;
      ctx.clearRect(0, 0, t.width, t.height);
      fcs.current[s]?.getObjects().forEach(o => { if (o.visible) o.render(ctx); });
    }
  }, [texCanvases]);
  const touch3d = useCallback(() => {
    const now = performance.now(), wait = 110 - (now - bump.current.t);
    const fire = () => { bump.current.t = performance.now(); bump.current.timer = null; paintTex(); setPanelsVersion(v => v + 1); };
    if (wait <= 0) fire(); else if (bump.current.timer == null) bump.current.timer = window.setTimeout(fire, wait);
  }, [paintTex]);

  const syncSelection = useCallback((s: PanelSide) => {
    const c = fcs.current[s];
    setSel(readArt(c?.getActiveObject() ?? undefined, c?.getWidth() ?? TEX_W, c?.getHeight() ?? TEX_W)); setBusy(false);
  }, []);

  usePanelCanvases({ frames, fcs, fabricRoots, loading, hydrated, takeRef, initialArtRef, recordRef, resetRef, bump, setCounts, setArtTick, setSel, setSelPart, setNotice, setPanelsVersion, setBusy, syncSelection, touch3d, paintTex });

  useEffect(() => {
    const obs = SIDES.map(s => {
      const el = hosts.current[s]; if (!el) return null;
      const o = new ResizeObserver(([e]) => setHostSize(h => ({ ...h, [s]: { w: Math.floor(e.contentRect.width), h: Math.floor(e.contentRect.height) } })));
      o.observe(el); return o;
    });
    return () => obs.forEach(o => o?.disconnect());
  }, [view, pair]);

  useEffect(() => { if (narrow && sel) setMtab('edit'); }, [narrow, !!sel]); // eslint-disable-line react-hooks/exhaustive-deps

  const sheets = useMemo(() => {
    const r = {} as Record<PanelSide, { w: number; h: number }>;
    const shared = pair ? equalHost(SIDES.map(s => hostSize[s])) : null;
    for (const s of SIDES) { const { w, h } = frameSize(frames[s]), fit = sheetSize(shared ?? (hostSize[s].w > 0 ? hostSize[s] : { w: 1, h: 1 }), w / h); r[s] = { w: fit.w * zoom, h: fit.h * zoom }; }
    return r;
  }, [hostSize, frames, zoom, pair]);

  const pan = usePanelPan({ hosts, sheets, hostSize, zoom, setZoom, tool, setTool });

  useEffect(() => {
    for (const s of SIDES) { const c = fcs.current[s]; if (c && hostSize[s].w > 0) c.setDimensions({ width: Math.round(sheets[s].w), height: Math.round(sheets[s].h) }, { cssOnly: true }); }
  }, [sheets, hostSize]);

  useEffect(() => {
    if (!hydrated.current) return;
    const t = window.setTimeout(() => {
      try {
        const r = onArtRef.current({ front: objectsOf(fcs.current.front), back: objectsOf(fcs.current.back) });
        setSaveState(r === 'full' ? 'full' : 'saved');
      } catch { setSaveState('full'); }
    }, 500);
    return () => window.clearTimeout(t);
  }, [colors, details, artTick]);

  const applySnapshot = useCallback(async (snap: PanelSnapshot) => {
    loading.current = true;
    try {
      await ensureFonts(SIDES.flatMap(s => snap.art[s] as any[]));
      for (const s of SIDES) {
        const c = fcs.current[s]; if (!c) continue;
        c.discardActiveObject(); await c.loadFromJSON({ objects: snap.art[s] });
        c.getObjects().forEach(o => { styleControls(o); o.setCoords(); }); c.requestRenderAll();
      }
    } finally { loading.current = false; }
    setSel(null); setColors(() => snap.colors); setDetails(() => snap.details);
    setCounts({ front: fcs.current.front?.getObjects().length ?? 0, back: fcs.current.back?.getObjects().length ?? 0 });
    setArtTick(t => t + 1); paintTex(); setPanelsVersion(v => v + 1);
  }, [setColors, setDetails, paintTex]);
  const history = usePanelHistory({
    ready: hydrated, tick: [colors, details, artTick], apply: applySnapshot, onChange: onHistory,
    read: () => ({ art: { front: objectsOf(fcs.current.front), back: objectsOf(fcs.current.back) }, colors, details }),
  });
  recordRef.current = history.record; resetRef.current = history.reset;
  // Inside the Studio the top bar owns undo and redo; the standalone page takes the keys itself.
  useEffect(() => embedded ? undefined : bindUndoKeys(history.undo, history.redo), [embedded, history.undo, history.redo]);

  const active = fcs.current[side];
  const spots = useMemo(() => (svg.state === 'ready' ? panelSpots(svg.panels[side], side, frames[side], TEX_W, !!asset.lrSwap) : []), [svg, side, frames, asset.lrSwap]);
  const art = usePanelArtActions({ fcs, side, readOnly, tool: setTool, spots, setProblem, setArtTick, syncSelection, setConfirmClear });
  const { addShape, addTrim, addText, addLogo, patch, adjust, setWidthPct, removeActive, removePieces, reorder, arrange, duplicate, mirror, alignTo, setCentre, placeAt, clearSide, onStageKey, toggleLock, setLocked } = art;
  const layouts = useMemo(() => (svg.state === 'ready' ? layoutsFor(panelZones(svg.panels[side], side, frames[side], TEX_W, !!asset.lrSwap), side) : []), [svg, side, frames, asset.lrSwap]);
  // Every part of a layout lands as its own layer, selected together so the whole set can be dragged at once.
  const addLayout = async (l: OfferedLayout) => {
    const c = fcs.current[side]; if (!c || readOnly) return;
    setProblem(null);
    if (c.getObjects().length + l.view.items.length > PANEL_ART_MAX_OBJECTS) return setProblem(`The ${side} holds at most ${PANEL_ART_MAX_OBJECTS} pieces of artwork. Delete one to add another.`);
    await ensureFonts(layoutFonts(l.view.items));
    const part = asset.parts.find(p => p.node === (l.zone === 'sleeveL' ? (asset.lrSwap ? 'sleeve_r' : 'sleeve_l') : l.zone === 'sleeveR' ? (asset.lrSwap ? 'sleeve_l' : 'sleeve_r') : l.zone));
    const made = layoutObjects(l.name, part ? inkFor(l.view.items, partColor(part.node)) : l.view.items);
    c.discardActiveObject(); made.forEach(o => { styleControls(o); c.add(o); });
    c.setActiveObject(made.length > 1 ? new ActiveSelection(made, { canvas: c }) : made[0]); c.requestRenderAll(); setTool('select'); syncSelection(side);
  };
  const applyPicked = (target: 'part' | 'text', hex: string) => {
    const h = hex.toUpperCase();
    if (target === 'part') { setColor(selPart, h); return; }
    const c = fcs.current[side], o = armObj.current ?? c?.getActiveObject();
    if (!c || !o) return;
    o.set({ fill: h }); o.dirty = true; o.setCoords(); c.requestRenderAll(); setArtTick(t => t + 1); syncSelection(side);
  };
  takeRef.current = (node: string) => {
    if (!armed) return false;
    applyPicked(armed, partColor(node)); armObj.current = null; setArmed(null); return true;
  };
  const eyedrop = (target: 'part' | 'text') => (
    <button type="button" className="ps-btn ps-btn--quiet" aria-pressed={armed === target} disabled={readOnly}
      onClick={async () => {
        if (armed === target) { armObj.current = null; setArmed(null); return; }
        if (target === 'text') armObj.current = fcs.current[side]?.getActiveObject() ?? null;
        if (hasScreenEyedropper()) { const hex = await pickScreenColour(); if (hex) applyPicked(target, hex); armObj.current = null; return; }
        setArmed(target);
      }}>
      {armed === target ? 'Tap a part to copy its colour (tap again to cancel)' : hasScreenEyedropper() ? 'Pick colour from screen' : 'Pick colour from a part'}
    </button>
  );

  const downloadPanel = () => {
    const c = fcs.current[side]; if (!c) return;
    paintTex();
    texCanvases[side].toBlob(b => {
      if (!b) return setProblem('The panel could not be exported.');
      const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `${asset.slug}-${side}-artwork.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }, 'image/png');
  };

  const setColor = (node: string, hex: string) => {
    const p = asset.parts.find(x => x.node === node)!;
    setColors(c => ({ ...c, [p.colorKey]: hex.toUpperCase() }));
  };

  useImperativeHandle(handleRef, () => ({
    undo: history.undo, redo: history.redo,
    preview: (s: PanelSide) => {
      if (svg.state !== 'ready') return null;
      paintTex();
      const t = texCanvases[s], out = document.createElement('canvas'), ctx = out.getContext('2d');
      if (!ctx) return null;
      out.width = t.width; out.height = t.height;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, out.width, out.height);
      paintParts(ctx, out.width, { asset, colors, details, panels: svg.panels[s], side: s });
      ctx.drawImage(t, 0, 0);
      try { return out.toDataURL('image/png'); } catch { return null; }
    },
  }), [svg, asset, colors, details, texCanvases, paintTex, history.undo, history.redo]);

  const part = asset.parts.find(p => p.node === selPart)!;
  const partHex = partColor(selPart);
  const onThisSide = svg.state !== 'ready' || svg.panels[side].some(p => p.part === selPart);
  const sharedNote = selPart === 'lower_pockets' ? 'The lower pockets share the body colour.' : selPart === 'sleeve_r' && !colors.sleeveR ? `The ${partLabel(asset, 'sleeve_r').toLowerCase()} follows the ${partLabel(asset, 'sleeve_l').toLowerCase()} until you set it.` : null;
  const pickFrom3D = useCallback((_k: string, node: string) => setSelPart(node), []);
  const show3d = view !== 'pattern', showPanel = view !== '3d';

  const layerObjs = (fcs.current[side]?.getObjects() ?? []).slice().reverse();
  const picked: FabricObject[] = fcs.current[side]?.getActiveObjects() ?? [];
  const pickLayer = (o: FabricObject, additive = false) => {
    const c = fcs.current[side]; if (!c || isLocked(o)) return;
    const now = c.getActiveObjects(), next = additive ? (now.includes(o) ? now.filter(x => x !== o) : [...now, o]) : [o];
    c.discardActiveObject(); if (next.length) c.setActiveObject(next.length > 1 ? new ActiveSelection(next, { canvas: c }) : next[0]);
    c.requestRenderAll(); syncSelection(side);
  };
  const toggleLayer = (o: FabricObject) => { o.set({ visible: !o.visible }); const c = fcs.current[side]; c?.discardActiveObject(); c?.requestRenderAll(); setArtTick(t => t + 1); };
  // Actions rebuild the selection and its bar; focus goes back to the panel so Delete, Ctrl+D and the arrows keep working from the keyboard.
  const stay = <A extends unknown[]>(f: (...a: A) => unknown) => (...a: A) => { f(...a); panelEls.current[side]?.focus({ preventScroll: true }); };
  const lockLayer = (o: FabricObject) => setLocked([o], !isLocked(o));
  const moveLayer = (o: FabricObject, how: 'forward' | 'backward') => { const c = fcs.current[side]; if (!c) return; if (!c.getActiveObjects().includes(o)) pickLayer(o); arrange(how); };
  const dropLayer = (o: FabricObject) => removePieces([o]);

  const { partsBlock, addBlock, layersBlock, colourBlock } = panelBlocks({ asset, colors, details, setColors, setDetails, selPart, setSelPart, takeRef, partColor, hidden, partHex, part, onThisSide, sharedNote, side, svgReady: svg.state === 'ready', readOnly, problem, addText, fileInput, layerObjs, picked, pickLayer, toggleLayer, moveLayer, copyLayer: stay(() => void duplicate()), dropLayer: stay(dropLayer), lockLayer: stay(lockLayer), setColor, eyedrop });

  const artBlock = (
    <PanelArtInspector side={side} sel={sel} count={counts[side]} palette={PALETTE} spots={spots} readOnly={readOnly} textEyedropper={eyedrop('text')}
      patch={patch} adjust={adjust} setWidthPct={setWidthPct} placeAt={placeAt} alignTo={alignTo} onCopy={() => void duplicate()} onMirror={mirror} onOrder={reorder} onDelete={removeActive} onLock={toggleLock} onArrange={arrange} setCentre={setCentre} />
  );

  const layoutsBlock = <LayoutPicker layouts={layouts} side={side} disabled={readOnly || svg.state !== 'ready'} onPick={l => void addLayout(l)} />;

  const panelBlock = <PanelExport side={side} hasCanvas={!!active} count={counts[side]} confirmClear={confirmClear} setConfirmClear={setConfirmClear} onDownload={downloadPanel} onClear={clearSide} />;

  const mobileTabs: [typeof mtab, string][] = [['parts', 'Parts'], ['colour', 'Colour'], ['add', 'Add'], ['layers', 'Layers'], ['edit', 'Edit'], ['scene', 'Scene']];
  // The desktop panel follows the selection: a selected piece of artwork brings its own controls to the top.
  const fabricGroup = <section className="ps-group" key="fabric"><h2>Fabric</h2><div className="ps-partgrid">{partsBlock}</div>{colourBlock}</section>;
  const artGroup = <div className="ps-group" key="art">{!sel && <section><h2>Add to the {side}</h2>{addBlock}{layoutsBlock}</section>}{sel && artBlock}</div>;
  const layerGroup = <section className="ps-group" key="layers"><h2>Layers, {side}</h2>{layersBlock}</section>;
  const scenePanel = (
    <PreviewControls asset={asset} colors={colors} details={details} art={() => ({ front: objectsOf(fcs.current.front), back: objectsOf(fcs.current.back) })}
      preview={preview} setPreview={setPreview} look={look} onLook={onLook} readOnly={readOnly} viewer={viewer} has3d={show3d && webgl && ready3d} />
  );
  const designPanel = sel ? [artGroup, layerGroup, fabricGroup] : [artGroup, fabricGroup, layerGroup];

  // Every way of changing side drops the other side's selection, so the inspector can never edit a hidden piece of artwork.
  const changeSide = (s: PanelSide) => {
    if (s !== side) { fcs.current[side]?.discardActiveObject(); fcs.current[side]?.requestRenderAll(); setSide(s); setSel(null); setConfirmClear(false); }
  };

  const sideSwitch = (
    <div className="ps-seg" role="group" aria-label="Garment side">
      {SIDES.map(s => <button key={s} type="button" aria-pressed={side === s} onClick={() => { changeSide(s); setView3d(v => ({ ...v, angle: null })); }}>{s === 'front' ? 'Front' : 'Back'}</button>)}
    </div>
  );
  const saveNote = (
    <p className="ps-save" role="status" data-tone={saveState === 'full' ? 'warn' : undefined}>{persist === 'design'
          ? (saveState === 'full' ? 'Artwork is too large to save. Use smaller images or fewer pieces.' : narrow && svg.state === 'ready' && counts[side] === 0 ? `No artwork on the ${side} yet. Add text or a logo, then drag it onto a part.` : 'Artwork saves with your design')
          : (saveState === 'saved' ? 'Draft saved on this device' : saveState === 'full' ? 'Not saved: this device has no storage left. Download your panels.' : 'Changes save on this device')}</p>
  );
  return (
    <div className="ps" data-view={view} data-embedded={embedded ? '1' : undefined}>
      {/* Inside the Studio the top bar holds the view switch, so side and sleeve float over the mat instead of taking a row. */}
      {!embedded && (
      <header className="ps-top">
        <Link className="ps-back" to="/design-studio">Back to the Studio</Link>
        <div className="ps-title">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        {headerExtra}
        <div className="ps-seg" role="group" aria-label="Workspace view">
          {(['pattern', 'split', '3d'] as Mode[]).filter(m => !(narrow && m === 'split')).map(m => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} disabled={m !== 'pattern' && !webgl}>{m === 'pattern' ? 'Panels' : m === 'split' ? 'Split' : '3D'}</button>
          ))}
        </div>
        {sideSwitch}
        {saveNote}
      </header>
      )}

      {narrow && (
        <nav className="ps-tabs" aria-label="Tools">
          {mobileTabs.map(([k, label]) => <button key={k} type="button" className="ps-tab" aria-pressed={mtab === k} onClick={() => setMtab(k)}>{label}</button>)}
        </nav>
      )}

      <main className="ps-stage" data-split={view === 'split'} data-pair={pair || undefined}>
        <input ref={fileInput} type="file" accept={UPLOAD_TYPES.join(',')} hidden onChange={e => { void addLogo(e.target.files?.[0]); e.target.value = ''; }} />
        {showPanel && (
          <PanelCanvasBar tool={tool} setTool={setTool} zoom={zoom} setZoom={setZoom} grid={grid} setGrid={setGrid} onFit={() => { setZoom(1); pan.reset(); }} canPair={sbs.canPair && mode === 'pattern'} pair={pair} onPair={sbs.setPair} disabled={svg.state !== 'ready' || readOnly}
            onImage={stay(() => fileInput.current?.click())} onText={stay(() => void addText())} onShape={stay(addShape)} onTrim={stay(addTrim)} />
        )}
        {embedded && <div className="ps-stagebar">{headerExtra}{showPanel && sideSwitch}{saveNote}</div>}
        {SIDES.map(s => (
          <section key={s} ref={el => { panelEls.current[s] = el; }} className="ps-panel" hidden={!showPanel || (!pair && side !== s)} aria-label={`${s} panel`} data-current={(pair && side === s) || undefined} tabIndex={0} data-pan={pan.panning || undefined} data-dragging={pan.dragging || undefined} onKeyDown={e => { if (!pan.panKey(s, e) && s === side) onStageKey(e); }}
            onPointerDownCapture={() => changeSide(s)}>
            <div className="ps-host" ref={el => { hosts.current[s] = el; }}>
              <div className="ps-sheet" style={{ width: sheets[s].w, height: sheets[s].h, transform: `translate(${pan.offsets[s].x}px, ${pan.offsets[s].y}px)` }} data-grid={grid || undefined}>
                {svg.state === 'ready' && <PanelOutline asset={asset} side={s} panels={svg.panels[s]} selPart={selPart} partColor={partColor} hidden={hidden} sheetW={sheets[s].w} shade={asset.shade?.[s]} />}
                {svg.state === 'ready' && <PanelCaptions items={pieceCaptions(svg.panels[s], asset.frames[s], s, asset).filter(c => !hidden(c.part))} />}
                <div className="ps-fabric" ref={el => { fabricRoots.current[s] = el; }} />
                {s === side && <TraceLayer trace={trace} w={sheets[s].w} h={sheets[s].h} over />}
                {s === side && sel?.box && !busy && tool === 'select' && !readOnly && (
                  <PanelSelectionBar box={sel.box} scale={sheets[s].w / (fcs.current[s]?.getWidth() || TEX_W)} sheet={sheets[s]} count={sel.count}
                    onCopy={stay(() => void duplicate())} onForward={stay(() => arrange('forward'))} onBackward={stay(() => arrange('backward'))} onLock={stay(toggleLock)} onDelete={stay(removeActive)} />
                )}
              </div>
            </div>
            {pan.panning && <div className="ps-pan" onPointerDown={pan.startDrag(s)} aria-hidden="true" />}
            {pair && <p className="ps-label">{s === 'front' ? 'Front panel' : 'Back panel'}</p>}
            {s === side && svg.state === 'loading' && <p className="ps-state">Loading the panel outlines</p>}
            {s === side && svg.state === 'error' && <p className="ps-state ps-alert" role="alert">The panel outlines could not be loaded. Reload the page to try again.</p>}
          </section>
        ))}

        {show3d && (
          <section className="ps-3d" aria-label="3D preview" data-backdrop={preview.backdrop} style={{ backgroundImage: backdropCss(preview.backdrop) }}>
            {!ready3d && webgl && <p className="ps-state">Preparing the 3D garment</p>}
            {webgl ? (
              <Suspense fallback={<p className="ps-state">Loading the 3D viewer</p>}>
                <PilotViewport3D asset={asset} side={side} view={view3d.angle} resetKey={view3d.reset} colors={colors} details={details} panels={texCanvases} panelsVersion={panelsVersion} onPickZone={pickFrom3D} onReady={() => setReady3d(true)} look={look} preview={preview} viewerRef={viewer}
                  errorLabel="The 3D preview could not load. Your colours and artwork are still here and still save." />
              </Suspense>
            ) : <p className="ps-state ps-alert" role="alert">This browser cannot draw 3D. The panels still work.</p>}
            {webgl && <View3DButtons side={side} view={view3d.angle} onView={angle => { if (angle === 'front' || angle === 'back') changeSide(angle); setView3d(v => ({ ...v, angle })); }} onReset={() => setView3d(v => ({ angle: null, reset: v.reset + 1 }))} />}
          </section>
        )}
        {embedded && <p className="ps-foot">{subtitle}</p>}
      </main>

      <aside className="ps-inspector" aria-label="Inspector">
        {!narrow && (
          <div className="ps-seg ps-righttabs" role="group" aria-label="Inspector pages">
            <button type="button" aria-pressed={rightTab === 'design'} onClick={() => setRightTab('design')}>Design</button>
            <button type="button" aria-pressed={rightTab === 'scene'} onClick={() => setRightTab('scene')}>Scene &amp; export</button>
          </div>
        )}
        {trace && setTrace && <TraceControls trace={trace} setTrace={setTrace} overOnly />}
        {!narrow && (rightTab === 'design' ? <>{designPanel}{panelBlock}</> : scenePanel)}
        {narrow && mtab === 'scene' && scenePanel}
        {narrow && mtab === 'parts' && <section><h2>Parts</h2>{partsBlock}</section>}
        {narrow && mtab === 'colour' && colourBlock}
        {narrow && mtab === 'add' && <section><h2>{`Add to the ${side}`}</h2>{addBlock}{layoutsBlock}</section>}
        {narrow && mtab === 'layers' && <section><h2>{`Layers, ${side}`}</h2>{layersBlock}</section>}
        {narrow && mtab === 'edit' && (<>{artBlock}{panelBlock}</>)}
        {notice && <p className="ps-note ps-note--notice" role="status">{notice}</p>}
      </aside>
    </div>
  );
}

export default PanelWorkspace;
