// src/pages/client/DesignStudio.jsx
// TASK C-1 — Design Studio v2 full rewrite
// Spec: PUBG/Barbie/Nike By You game-app feel
// BUG 2 FIXED: canvasEl ref object passed to hook (not .current)
// BUG: Google Fonts CDN removed (offline environment)
// New in v2: Pattern tab, sleeve selector, 18 PH swatches,
//            zone hover glow, garment card grid, logo placement presets,
//            font selector, Pollinations.ai texture, Save Design

import { haptic } from '../../utils/haptics';
import { stashStudioConfig, draftFingerprint, clearStudioHandoff, discardDraft } from '../../utils/studioHandoff';
import { useRovingGroups } from './design-studio/rovingKeys';
import { analyzeImageFile, REF_NOT_FULL_SET } from './design-studio/referenceSketch';
import { checkPerson, personGate } from './design-studio/personDetector';
import { garmentLabel } from '../../utils/designName';
import './design-studio/pilotStudio.css';
import { uvBakedAssetFor, bakedAssetForDesign, panelArtBytes, PANEL_ART_MAX_BYTES, type PanelArt } from './design-studio/studioAssets';
import type { PanelWorkspaceHandle } from './design-studio/PanelWorkspace';
import { default2dMode } from './design-studio/panelMode';
const PanelWorkspace = lazy(() => import('./design-studio/PanelWorkspace'));
import {
  useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense,
} from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import axios from 'axios';
import { NavIcon } from '../../components/ui/icons';
import { ConfirmDialog } from '../../components/ui';
import { readStudioLock, setStudioLock } from '../../utils/studioLock';
import { duplicateDesign, reorderDesign, lockFor } from '../../utils/designActions';
import DesignStudioStyles from './design-studio/DesignStudioStyles';
import { useGarmentCanvas, compositeFrontBack } from './design-studio/useGarmentCanvas';
import { hasBackView, templateIdFor, assetFor } from './design-studio/garmentAssets';
import { getGarmentPaths, setCustomSpec } from './design-studio/garmentPaths';
import { EXPORT_FACE_HEIGHT, designPng, designPdf, downloadBlobOrUrl, fitDraftPreview } from './design-studio/designExport';
import PrintFilesDialog from './design-studio/PrintFilesDialog';
import { renderBakedFaces, partColourRow } from './design-studio/panelFlat';
import { ENTRIES as GALLERY } from './design-studio/designGallery';
import CanvasViewport from './design-studio/CanvasViewport';
import TopBar from './design-studio/TopBar';
import ToolDrawer from './design-studio/ToolDrawer';
import { isEditableSelection } from './design-studio/RightInfoPanel';
import { useLogoUpload } from './design-studio/useLogoUpload';
import InspoGallery from './design-studio/InspoGallery';
import ShowcaseGallery from './design-studio/ShowcaseGallery';
import { T2, INIT_CFG, FONTS, PATTERNS, zonesFor, REF_PHOTO_TOOLS, isFlyoutTool } from './design-studio/dsShared';
import { describePatterns } from './design-studio/wovenPatterns';
import { deserializeDesign, serializeDesign, draftLabel } from './design-studio/designSerialization';
import { saveStatus, confirmedSave, saveErrorReason } from './design-studio/saveStatus';
import { applyGarment, pieceOf, isCompleteOutfit, familyFor, FAMILY_BY_NAME } from './design-studio/garmentCatalog';
import { withSleeve } from './design-studio/PartControls';
import PanelSleeveSwitch from './design-studio/PanelSleeveSwitch';
import { openTarget } from './design-studio/designGallery';
import { withPhotoColour } from './design-studio/photoColours';
import { landingViewFor, type ViewMode } from './design-studio/studioView';
import DraftStrip from './design-studio/DraftStrip';
import GarmentPicker from './design-studio/GarmentPicker';
import StartHub from './design-studio/StartHub';
import { pickerTabFor } from './design-studio/pickerTab';
import { selectFamily } from './design-studio/selectGarment';
import { X } from 'lucide-react';
import { has3DFor } from './design-studio/garmentCapabilities';
import { hasWebGL } from './design-studio/webglSupport';
import Capability3D from './design-studio/Capability3D';
import StudioLayout from './design-studio/StudioLayout';
import { cap3D } from './design-studio/garmentCatalog';
import { describeDetails } from './design-studio/garmentDetails';
import { describePockets } from './design-studio/pocketTools';
import { describeCustom, isCustom, isParametric, CUSTOM_TOP } from './design-studio/customGarment';
import { readTrace, writeTrace, normalizeTrace } from './design-studio/traceGuide';
import ThemeDrawer from './design-studio/ThemeDrawer';
import { themeColors, variantColors } from './design-studio/uniformThemes';
import { DEFAULT_PIECE, ROLE_LABEL, otherRole, normalizeSet, withSet, mirrorStyle, mirrorOverlay, orderQueue, remainingPiece } from './design-studio/uniformSet';
import PiecesRail, { PieceActions, addPieceLabel } from './design-studio/PiecesRail';
import StudioHelp from './design-studio/StudioHelp';
import { paintZone } from './design-studio/colorRules';
import { uid } from '../../utils/uid';
import { BRUSH_KINDS, BOX_TOOLS } from './design-studio/railTools';
import { SIDES } from './design-studio/overlayTools';

const SYNC_3D_MS = 300; // 2D -> 3D refresh window while a 3D pane (3D or Split) is open

// MAIN COMPONENT
// ─────────────────────────────────────────────────────────────
const STILL_LOADING = 'Your design is still loading. Try again in a moment.';

export default function DesignStudio() {
  const nav      = useNavigate();
  const location = useLocation();
  // BUG 2 FIX: canvasEl is the ref OBJECT — hook reads .current inside useEffect
  const canvasEl     = useRef(null);
  // Responsive canvas: measure the .ds-cv container so the canvas fills it
  const canvasWrapRef = useRef(null);

  const [cfg,        setCfg]        = useState(INIT_CFG);
  const faceJSON = useRef({ front: [], back: [] }); // TASK O: per-face canvas state
  // Silhouette logos, text or patterns keep a design in the classic editor, so switching never hides them.
  const liveArtRef = useRef<() => unknown[]>(() => []);
  const [panelKey, setPanelKey] = useState(0);     // artwork restored from a draft or saved design: reopen the panels with it
  const baked = useMemo(() => bakedAssetForDesign(cfg as any, { front: [...faceJSON.current.front, ...liveArtRef.current()], back: faceJSON.current.back }),
    [cfg.garment, cfg.sleeve, cfg.fit, cfg.patterns, (cfg as any).inspirationId, (cfg as any).assetId, panelKey]); // eslint-disable-line react-hooks/exhaustive-deps -- panelKey: a restored design's artwork has just been read
  const bakedRef = useRef(baked); bakedRef.current = baked;
  useRovingGroups();
  useEffect(() => {
    document.title = `${cfg.name?.trim() || 'New design'} · Design Studio | VFRB Enterprise`;
    return () => { document.title = 'VFRB Enterprise'; };
  }, [cfg.name]);
  const [zoom,       setZoom]       = useState(1);
  const [tool,       setTool]       = useState('type');
  const [assetsTab,  setAssetsTab]  = useState('logo');
  // Desktop: the left flyout (Garment, Add, Text, Scene, Selection) is open or not; the right panel is Layers only (ToolDrawer).
  const [flyOpen, setFlyOpen] = useState(false);
  const [viewMode,   setViewMode]   = useState<ViewMode>('2d');
  useEffect(() => { if (baked && viewMode !== '2d') setViewMode('2d'); }, [baked, viewMode]); // a baked garment has its own Panels/Split/3D switch in the workspace
  const [showSet, setShowSet] = useState(false); // both pieces drawn together, read-only
  const [bakedMode, setBakedMode] = useState<'pattern' | 'split' | '3d'>(default2dMode); // baked-panel workspace view; the top bar's 2D/3D switch drives it
  // The silhouette stage's Navigator portals out of the stage into the pieces column; hide that slot while the panel workspace owns the screen.
  useEffect(() => { document.body.toggleAttribute('data-baked-studio', !!baked && !showSet); return () => document.body.removeAttribute('data-baked-studio'); }, [baked, showSet]);
  const [snapshot,   setSnapshot]   = useState(null);
  const [overlays,   setOverlays]   = useState(null);
  // FIX (BUG-007): once the 3D view has been requested once, keep it mounted
  // permanently and toggle CSS visibility instead of JSX-unmounting it —
  // Three.js/Scene3D still only loads on the FIRST "3D" click (this flag),
  // it just never gets torn down again afterward.
  const [has3DLoaded, setHas3DLoaded] = useState(false);
  const [face,       setFace]       = useState('front');   // front / back
  // Baked-panel garments (studioAssets.ts): artwork lives on the flat panels in PanelWorkspace, not on the silhouette canvas.
  const panelArtRef = useRef<PanelArt | null>(null);
  const panelApi = useRef<PanelWorkspaceHandle>(null);
  const [panelCan, setPanelCan] = useState({ undo: false, redo: false });
  const [panelTick, setPanelTick] = useState(0);   // artwork changed: re-run the save checks
  const restorePanelArt = useCallback((art: PanelArt | null) => { panelArtRef.current = art; setPanelKey(k => k + 1); }, []);
  // Uniform set (top + bottom). The active piece lives in cfg + canvas; the other piece is a serialized snapshot.
  const [uset, setUset] = useState(() => {
    try { return normalizeSet(JSON.parse(sessionStorage.getItem('studio_config') || 'null')?.uniformSet); } catch { return null; }
  });
  // Saved-design lock (utils/studioLock.js): `final` = on a confirmed order, read-only until duplicated; `colorOnly` = a copy,
  // colours only; `warn` = the first edit asks for confirmation. `designId` = saves go to that design row.
  const [lock, setLock] = useState(readStudioLock);
  const [warnAsk, setWarnAsk] = useState(false);
  const locked = !!lock?.final;
  const colorOnly = !!lock?.colorOnly;
  const lockRef = useRef(lock);
  lockRef.current = lock;

  const [selObj,     setSelObj]     = useState(null);
  const [activeZone, setActiveZone] = useState('body');
  const [detailFocus, setDetailFocus] = useState(null); // the detail last tapped on the canvas, highlighted in the Details panel

  const [aiPulse,    setAiPulse]    = useState(false);     // teal pulse overlay on AI gen
  const [saved,      setSaved]      = useState(false);
  const [showInspo,  setShowInspo]  = useState(false); // inspiration gallery overlay
  const [showShowcase, setShowShowcase] = useState(false); // cross-client showcase overlay
  const [showcaseCount, setShowcaseCount] = useState(0);
  useEffect(() => { axios.get('/api/customer/designs/showcase').then(r => setShowcaseCount(Array.isArray(r.data) ? r.data.length : 0)).catch(() => setShowcaseCount(0)); }, []);
  // Inspo and Showcase are anchored at the same spot; with both open they stacked on top of
  // each other and clipped (seen in screenshots). Opening one now closes the other.
  const toggleInspo = useCallback((v) => {
    setShowInspo(prev => { const next = typeof v === 'function' ? v(prev) : v; if (next) setShowShowcase(false); return next; });
  }, []);
  // One picker, two doors: the Inspo button opens it on Inspiration, "Change garment" on Templates.
  const [pickerTab, setPickerTab] = useState('inspiration');
  const openInspo = useCallback((v) => { setPickerTab('inspiration'); toggleInspo(v); }, [toggleInspo]);
  const changeGarment = useCallback(() => { setPickerTab(pickerTabFor(cfg as any)); toggleInspo(true); }, [toggleInspo, (cfg as any).inspirationId]);
  const toggleShowcase = useCallback((v) => {
    setShowShowcase(prev => { const next = typeof v === 'function' ? v(prev) : v; if (next) setShowInspo(false); return next; });
  }, []);
  useEffect(() => {
    if (!showInspo && !showShowcase) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') { setShowInspo(false); setShowShowcase(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showInspo, showShowcase]);
  const [draftSaved, setDraftSaved] = useState(false); // "Draft saved to cloud" feedback
  // Transient success toast driven by the REAL save flags (local write first, then cloud draft).
  const [toast, setToast] = useState(null);
  const reduceMotion = useReducedMotion();
  const [toastErr, setToastErr] = useState(false);
  // Every toast clears after 3 s; a newer toast restarts the timer.
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => { setToast(null); setToastErr(false); }, 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const flashError = useCallback((msg) => {
    setToastErr(true); setToast(msg);
  }, []);
  const savedPrev = useRef({ saved: false, draftSaved: false });
  useEffect(() => {
    const prev = savedPrev.current;
    let msg = null;
    if (draftSaved && !prev.draftSaved) msg = 'Design saved to your account';
    // No toast for the browser copy alone: it is written before the account save, and a failed account save shows its own browser-only message.
    savedPrev.current = { saved, draftSaved };
    if (!msg) return undefined;
    setToast(msg);
    return undefined;
  }, [saved, draftSaved]);
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState(false);
  const [saveWhy, setSaveWhy] = useState('');
  const [ordering, setOrdering] = useState(false); // optimistic "Order This" in-flight state
  const [railHold, setRailCfg] = useState(null); // renderOtherPiece only: the active piece's cfg while the canvas draws the other
  const railCfg = railHold ?? cfg;
  const autoSaveTimer = useRef(null);

  // First run: the empty canvas's picker (reference / scratch / upload) is the whole flow; there is no separate tour.

  // ── Keyboard shortcuts: Ctrl+Z undo, Ctrl+Y / Ctrl+Shift+Z redo ──────────
  // Canvas scaling (fit-to-pane × zoom) is owned solely by CanvasViewport — a second
  // writer on the same wrapper's style.transform made the zoom buttons fight it.

  // A build-your-own garment's shape (cfg.custom) is registered before anything reads its paths this render.
  setCustomSpec(cfg.garment, cfg.custom);
  const customKey = cfg.custom ? JSON.stringify(cfg.custom) : '';

  const pickRef = useRef(null); // tool rail state read by the canvas tap handler, which is bound once
  const [sheetPing, setSheetPing] = useState(0);
  // BUG 2 FIX: pass canvasEl (ref object), not canvasEl.current (null at render)
  const { onAdded, addLogo, addText, addShape, addPocket, setPocketColor, mirrorSelected, updateSelected, arrangeLayer, deleteSelected, duplicateSelected, alignSelected, spotsForSelected, placeAtSelected, arrangeSelected, nudgeSelected, exportOverlays, exportPNG, exportFace, getFaceMetrics, getCanvasJSON, loadCanvasJSON,
          pushHistory, markHistory, settleHistory, undo, redo, canUndo, canRedo, editTick, initFailed,
          layers, unmapped, zoneChoices, reassignUnmapped, layoutList, placeLayout, duplicateLayer, setLayerBlend, selectLayer, groupSelected, ungroupSelected, selectionState, selectedLayerIds, toggleLayerVisibility, toggleLayerLock, toggleSelectedLock, setLayerOpacity, renameLayer, deleteLayer, reorderLayers,
          setDrawMode, setPickMode, setBrushStyle, setSnapOptions, garmentRect, clearSelection, setOverlaysFrozen, presetPos, textItems, editText, showZoneOutline } =
    useGarmentCanvas(
      canvasEl,
      cfg.garment,
      cfg.sleeve,
      face,
      cfg.colors,
      cfg.patterns,
      cfg.patternParams,
      setSelObj,
      // A tapped zone opens Colours on it; a tapped pocket, button or closure detail ('detail:<part>') opens Details on that part.
      (zone) => {
        const pk = pickRef.current; // paint bucket: the tapped part takes the active colour, one undo step like the Colours panel
        if (pk?.pick === 'sample' && !zone.startsWith('detail:')) { const c = pk.colors?.[zone]; if (/^#[0-9a-f]{6}$/i.test(c ?? '')) pk.setColor(c.toLowerCase()); return; } // eyedropper: the part's colour becomes the active colour
        if (pk?.pick === 'fill' && !zone.startsWith('detail:')) { if (!pk.final) setCfg(p => ({ ...p, colors: paintZone(p.colors, zone, pk.color) })); return; }
        setSheetPing(n => n + 1); // phones: a tapped part raises the sheet, even when that part was already open
        if (zone.startsWith('detail:')) { setDetailFocus(zone.slice(7)); setTool('details'); } else { setActiveZone(zone); setTool('color'); } },
      cfg.fit,
      cfg.details,
      customKey,
      // Undo/redo of a colour, pattern or detail step puts that look back on the same garment.
      (look) => setCfg(p => ({ ...p, colors: look.colors, patterns: look.patterns, patternParams: look.patternParams, details: look.details }))
      ,
      (cfg as any).fabricLook
    );

  liveArtRef.current = getCanvasJSON ? () => getCanvasJSON() ?? [] : liveArtRef.current;
  // A baked-model identity never follows a design onto a garment, fit or sleeve that model does not cover.
  useEffect(() => {
    const id = (cfg as any).assetId;
    if (id && uvBakedAssetFor(cfg.garment, cfg.sleeve, cfg.fit, true)?.id !== id) setCfg(({ assetId, assetVersion, mappingHash, ...p }: any) => p); // eslint-disable-line @typescript-eslint/no-unused-vars
  }, [cfg.garment, cfg.sleeve, cfg.fit, (cfg as any).assetId]); // eslint-disable-line react-hooks/exhaustive-deps
  const zone = zonesFor(cfg.garment, cfg.sleeve, cfg.fit).includes(activeZone) ? activeZone : 'body';
  // While Colours is open the zone being coloured is outlined on the garment; redrawn after a base redraw (which clears it).
  const outlined = tool === 'color' ? zone : null;
  useEffect(() => {
    const t = setTimeout(() => showZoneOutline(outlined), 450);
    return () => clearTimeout(t);
  }, [outlined, showZoneOutline, cfg.garment, cfg.sleeve, cfg.fit, cfg.colors, cfg.details, customKey, face]);

  // Picking a placed item swaps the panel to its inspector at every width; deselecting returns to the previous tool.
  const priorTool = useRef('type');
  useEffect(() => {
    if (isEditableSelection(selObj)) {
      if (tool === 'selected' || tool === 'draw') return;
      priorTool.current = tool; flyBeforeSel.current = flyOpen;
      setTool('selected');
    } else if (tool === 'selected') { quietFly.current = true; setFlyOpen(flyBeforeSel.current); setTool(priorTool.current); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selObj]);

  // Picking a flyout tool (from the rail, the canvas or code) opens the flyout; leaving Draw or deselecting an item does not reopen it by itself.
  const flyBeforeSel = useRef(false), quietFly = useRef(false), prevTool = useRef(tool), firstTool = useRef(true);
  useEffect(() => {
    const prev = prevTool.current; prevTool.current = tool;
    if (firstTool.current) { firstTool.current = false; return; }
    if (quietFly.current) { quietFly.current = false; return; }
    if (prev === 'draw') return;
    if (isFlyoutTool(tool)) setFlyOpen(true);
  }, [tool]);
  const openFly = (t: string, sub?: string) => { if (sub) setAssetsTab(sub); setTool(t); setFlyOpen(true); };

  useEffect(() => {
    if (viewMode !== '2d' && !has3DFor(cfg)) setViewMode('2d');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- has3DFor reads exactly these fields
  }, [cfg.garment, cfg.sleeve, cfg.fit, cfg.inspirationId, viewMode]);
  // A garment lands in 2D unless its 3D is verified (studioView.js); the customer can opt into 3D.
  const keep3DRef = useRef(false); // set by the gallery's "Open with 3D preview" so this landing rule skips that one load
  useEffect(() => {
    const keep = keep3DRef.current; keep3DRef.current = false;
    if (!keep) setViewMode(v => landingViewFor(cfg, v));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- landing runs once per garment change
  }, [cfg.garment]);
  useEffect(() => { keep3DRef.current = false; }, [viewMode]);
  // 3D takes the whole stage: chrome steps aside, Exit 3D (or Esc) returns to designing.
  const set2DPreview = showSet && viewMode === '2d';
  const immersive = (viewMode === '3d' && has3DLoaded && has3DFor(cfg) && hasWebGL()) || set2DPreview;
  useEffect(() => {
    if (!immersive) return undefined;
    const onEsc = e => { if (e.key === 'Escape') { setShowSet(false); setViewMode('2d'); } };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [immersive]);

  // Tracing guide (traceGuide.js): a DOM underlay for this tab only, never in the design, exports or the order.
  const [trace, setTraceState] = useState(() => (REF_PHOTO_TOOLS ? readTrace() : null));
  const setTrace = useCallback((v) => setTraceState(prev => { const next = normalizeTrace(typeof v === 'function' ? v(prev) : v); writeTrace(next); return next; }), []);
  // "Create a 2D garment from reference": the confirmed sketch opens as a build-your-own garment (colours and overlays are kept).
  const openSketch = useCallback((d) => setCfg(p => applyGarment(p, d.garment, { ...(d.sleeve ? { sleeve: d.sleeve } : {}), custom: d.custom })), []);
  const abandonRef = useRef(null);
  const onAbandon = useCallback(() => abandonRef.current?.(), []);
  const logoUpload = useLogoUpload(addLogo, REF_PHOTO_TOOLS ? { onTrace: setTrace, onSketch: openSketch, onAbandon } : {});
  // A file dropped on the canvas goes through the same pipeline as the panel, and
  // the panel opens so the customer can see progress, errors and the result.
  const onLogoFile = useCallback((file) => {
    if (lockRef.current?.colorOnly) return; // a colour-only copy takes no new logos, including dropped files
    setTool('assets'); setAssetsTab('logo');
    logoUpload.upload(file);
  }, [logoUpload]);

  // Snapshot the live 2D canvas as a texture for the 3D view — was declared
  // in DesignStudio3D.jsx but never actually wired to a real data source,
  // so 3D never showed logo/text/pattern, only the flat body color. Refresh
  // on every switch to 3D so it's never stale from an earlier edit.
  // Throttled (trailing, SYNC_3D_MS): a colour drag in 3D re-encodes and re-uploads at most once per window, and unchanged overlays keep their decals.
  const last3D = useRef({ at: 0, json: '' });
  useEffect(() => {
    if (viewMode === '2d') return undefined;
    const push = () => {
      faceJSON.current[face] = getCanvasJSON() ?? [];
      setSnapshot(exportPNG(cfg.colors.body));
      const next = { front: faceJSON.current.front, back: faceJSON.current.back }, json = JSON.stringify(next);
      if (json !== last3D.current.json) setOverlays(next);
      last3D.current = { at: performance.now(), json };
    };
    const wait = SYNC_3D_MS - (performance.now() - last3D.current.at);
    if (wait <= 0) { push(); return undefined; }
    const t = setTimeout(push, wait);
    return () => clearTimeout(t);
  }, [viewMode, editTick, exportPNG, getCanvasJSON, face, cfg.colors.body]);

  // ── FREEFORM DRAWING state (Sept 9 2026) ─────────────────────
  const [brushSize,  setBrushSize]  = useState(5);
  const [brushOpacity, setBrushOpacity] = useState(1);
  const [brushSmooth, setBrushSmooth] = useState(0.5);
  const [brushColor, setBrushColorState] = useState(T2);
  const [brushKind, setBrushKindState] = useState('brush');
  const [shapeSides, setShapeSides] = useState(SIDES.def);
  const kindMemo = useRef({});
  const [erasing, setErasing] = useState(false); // Draw tool: pen or eraser (the eraser cuts the customer's strokes and art only)

  // Enter/exit drawing mode as the user switches tabs — only 'draw' should
  // ever leave isDrawingMode:true on the canvas; every other tab needs
  // normal selection back (this is what makes clicking a garment zone,
  // dragging a logo, etc. keep working once the user leaves the Draw tab).
  useEffect(() => {
    setDrawMode(tool === 'draw', brushSize, brushColor, erasing, { opacity: brushOpacity, smooth: brushSmooth, kind: brushKind });
    // Only re-run on tab change — brushSize/brushColor changes while
    // already drawing are pushed live via setBrushStyle below instead of
    // re-toggling isDrawingMode (which would interrupt an in-progress
    // decision, and unnecessarily re-runs discardActiveObject()).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool, erasing]);

  const changeBrushSize = (size) => { setBrushSize(size); setBrushStyle(size, undefined); };
  const changeBrushColor = (color) => { setBrushColorState(color); setBrushStyle(undefined, color); };
  const changeBrushOpacity = (opacity) => { setBrushOpacity(opacity); setBrushStyle(undefined, undefined, { opacity }); };
  const changeBrushSmooth = (smooth) => { setBrushSmooth(smooth); setBrushStyle(undefined, undefined, { smooth }); };
  const changeBrushKind = (kind) => {
    kindMemo.current[brushKind] = { size: brushSize, opacity: brushOpacity, smooth: brushSmooth };
    const next = kindMemo.current[kind] ?? BRUSH_KINDS[kind];
    setBrushKindState(kind); setBrushSize(next.size); setBrushOpacity(next.opacity); setBrushSmooth(next.smooth);
    setBrushStyle(next.size, undefined, { opacity: next.opacity, smooth: next.smooth, kind });
  };

  // Tool rail: paint bucket, Pen and Line use the brush colour; drawing turns them off.
  const [pick, setPick] = useState(null);
  pickRef.current = { pick, color: brushColor, setColor: changeBrushColor, size: brushSize, sides: shapeSides, colors: cfg.colors, final: locked };
  useEffect(() => { if (tool === 'draw') setPick(null); }, [tool]);
  useEffect(() => {
    setPickMode(pick, () => ({ color: pickRef.current.color, width: pickRef.current.size, sides: pickRef.current.sides }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick, setPickMode, cfg.garment, face]);

  // ── Keyboard shortcuts: Ctrl+Z undo, Ctrl+Y redo ────────────────────────
  // MUST be after useGarmentCanvas destructuring — undo/redo are declared there.
  // Moving it before caused "Cannot access 'undo' before initialization" (TDZ crash).
  // Delete/Backspace, Ctrl+D and arrow nudges act on the canvas selection only: never while typing in a field or editing text on the canvas.
  useEffect(() => {
    const handler = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (lockRef.current?.final) return;
      const t = e.target;
      // A text field (or Fabric's hidden textarea while editing canvas text) keeps its own Ctrl+Z; checkboxes and sliders do not.
      const typing = t?.isContentEditable || t?.tagName === 'TEXTAREA' || (t?.tagName === 'INPUT' && /^(text|search|email|number|tel|url|password)$/.test(t.type));
      if (typing) return;
      const field = t?.tagName === 'INPUT' || t?.tagName === 'SELECT';
      if (lockRef.current?.warn && mod && /^[zy]$/i.test(e.key)) { e.preventDefault(); setWarnAsk(true); return; }
      // A panel garment keeps its own timeline (artwork and part colours), so the keys go there.
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); if (bakedRef.current) panelApi.current?.undo(); else undo(); return; }
      if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); if (bakedRef.current) panelApi.current?.redo(); else redo(); return; }
      if (field || !selObj || selObj.__garmentBase || selObj.isEditing) return;
      if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSelected(); return; }
      // Ctrl+] / Ctrl+[ forward / backward, with Shift to the front / back; Ctrl+Shift+L lock; Ctrl+Shift+H hide.
      const z = { BracketRight: e.shiftKey ? 'front' : 'forward', BracketLeft: e.shiftKey ? 'back' : 'backward' }[e.code];
      if (mod && z) { e.preventDefault(); arrangeLayer(z); return; }
      if (mod && e.shiftKey && e.code === 'KeyL') { e.preventDefault(); toggleSelectedLock(); return; }
      if (mod && e.shiftKey && e.code === 'KeyH' && selObj.__layerId) { e.preventDefault(); toggleLayerVisibility(selObj.__layerId); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelected(); return; }
      const step = e.shiftKey ? 5 : 1; // grid steps
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (d) { e.preventDefault(); nudgeSelected(...d); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, redo, selObj, duplicateSelected, deleteSelected, nudgeSelected, arrangeLayer, toggleSelectedLock, toggleLayerVisibility]);

  // TASK O: save current face canvas JSON, then switch face + restore the other
  // Defined AFTER useGarmentCanvas so getCanvasJSON/loadCanvasJSON are in scope (no TDZ)
  // After loadCanvasJSON: waits (up to 2 s) until the canvas holds `want` overlays, so a snapshot never reads a half-loaded face.
  const settleOverlays = useCallback(async (want) => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(50); // the load clears the old objects first
    for (let i = 0; i < 200 && (getCanvasJSON() ?? []).length !== want.length; i++) await wait(50); // slow phones: a half-loaded canvas must not read as the design
  }, [getCanvasJSON]);
  // While a face or piece swap is mid-way the canvas is not the face in `face`: the save chip check and autosave wait for it to end.
  const swapping = useRef(0);
  // True while the canvas content is being replaced (a side switch, a draft load); the Layers list is dimmed and inert until it settles,
  // so rows from the previous side are never shown as live.
  const [swapBusy, setSwapBusy] = useState(false);
  const whileSwapping = useCallback(async (fn) => {
    swapping.current += 1; setSwapBusy(true);
    try { return await fn(); } finally { swapping.current -= 1; if (swapping.current === 0) setSwapBusy(false); }
  }, []);

  const switchFace = useCallback((newFace) => {
    if (newFace === face) return;
    faceJSON.current[face] = getCanvasJSON() ?? [];
    whileSwapping(async () => {
      setFace(newFace);
      await new Promise(r => setTimeout(r, 80));
      const want = faceJSON.current[newFace] ?? [];
      loadCanvasJSON(want, { side: { from: face, to: newFace } });
      await settleOverlays(want);
    });
  }, [face, getCanvasJSON, loadCanvasJSON, settleOverlays, whileSwapping]);

  // Skips the reload when we're already on the target face — calling
  // loadCanvasJSON() on a face whose content is already live and correct
  // kicks off a redundant async enlivenObjects() that can resolve late and
  // re-add objects onto whatever face we've since moved to. Real bug, caught
  // via screenshot: an emoji added on front leaked onto the back export.
  const exportFrontBack = useCallback(() => whileSwapping(async () => {
    // Baked-panel garment: the picture is drawn from the panels, so no face swap on the hidden silhouette canvas is needed.
    if (bakedRef.current) {
      const f = await renderBakedFaces(bakedRef.current, cfg.colors, (cfg as any).details ?? {}, panelArtRef.current, 1200, '#ffffff');
      return compositeFrontBack(f.front, f.back);
    }
    const originalFace = face;
    let activeFace = originalFace;
    faceJSON.current[activeFace] = getCanvasJSON() ?? [];

    const capture = async (target) => {
      if (target !== activeFace) {
        faceJSON.current[activeFace] = getCanvasJSON() ?? [];
        setFace(target);
        await new Promise(r => setTimeout(r, 150));
        loadCanvasJSON(faceJSON.current[target] ?? []);
        await new Promise(r => setTimeout(r, 250));
        await settleOverlays(faceJSON.current[target] ?? []);
        activeFace = target;
      }
      return exportPNG();
    };

    const frontUrl = await capture('front');
    // Photo-based garments have no rear photo: the export is front-only instead of a duplicated or invented back.
    const backUrl  = hasBackView(cfg.garment, cfg.sleeve, cfg.fit) ? await capture('back') : null;
    if (activeFace !== originalFace) await capture(originalFace);

    return compositeFrontBack(frontUrl, backUrl);
  }), [face, getCanvasJSON, loadCanvasJSON, settleOverlays, whileSwapping, exportPNG, cfg]);


  // ── Draft restore on mount ────────────────────────────────────────────────
  // REGRESSION FIX: this used to apply the saved draft's garment straight into
  // live cfg the moment the DB responded — a blank studio (garment:null, the
  // intended "new design" state) would silently pop back to whatever the user
  // was last working on, with only a 4s toast as explanation. It's now an
  // explicit, dismissible offer: the draft is held in `pendingDraft` and the
  // blank canvas stays blank until the user chooses "Restore".
  // Still skipped if sessionStorage already has a config (mid-OrderWizard /
  // came from My Designs "Continue editing" or "Order again", which already
  // set the config the caller wants — an unrelated older DB draft must not
  // override that on the very next mount).
  const [pendingDraft, setPendingDraft] = useState(null);
  const [draftState, setDraftState] = useState<'loading' | 'ready' | 'error'>('loading'); // Blank Builder: loading | ready | error
  const [hubHome, setHubHome] = useState(false); // the start screen shows its own draft panel, so the strip stays off it
  const loadDraft = useCallback(() => {
    if (sessionStorage.getItem('studio_config')) { setDraftState('ready'); return; }
    setDraftState('loading');
    axios.get('/api/customer/drafts/latest')
      .then(r => {
        const draft = r.data?.draft;
        if (draft?.studio_config?.garment) setPendingDraft(draft);
        setDraftState('ready');
      })
      .catch(() => setDraftState('error'));
  }, []);
  useEffect(() => { loadDraft(); }, [loadDraft]);

  // ── Restore canvas overlays when sessionStorage already has a config ─────
  // BUG FIX (this session): INIT_CFG (dsShared.js) restores cfg fields
  // (garment/colors/fit/sleeve/patterns) from sessionStorage's studio_config
  // via deserializeDesign — but that's only a useState lazy initializer, it
  // never touches the canvas. The DB-draft path (restoreDraft, above) DOES
  // reload frontOverlays/backOverlays onto the canvas, but pendingDraft is
  // explicitly skipped whenever sessionStorage already has a config (the
  // `if (sessionStorage.getItem('studio_config')) return;` guard right
  // above), so that path never ran for a sessionStorage-based restore.
  // Concrete repro this was verified against: MyDesigns' "Continue editing"
  // (line ~125 in MyDesigns.jsx), "Order again", "Order this design", and
  // OrderWizard's "Edit design" button (a full page reload to
  // /design-studio, OrderWizard.jsx lines ~185/261) all leave studio_config
  // sitting in sessionStorage — garment/colors came back correctly, but
  // every logo, text box, or drawing the customer had placed silently
  // vanished, even though the data was right there in sessionStorage the
  // whole time. Same 350ms delay as restoreDraft — the canvas needs a beat
  // to finish its own useLayoutEffect init (see useGarmentCanvas.js) before
  // loadCanvasJSON has anything to load onto.
  useEffect(() => {
    let raw = null;
    try { raw = sessionStorage.getItem('studio_config'); } catch { /* private mode */ }
    if (!raw) return;
    const { frontOverlays, backOverlays, panelArt } = deserializeDesign(raw);
    faceJSON.current = { front: frontOverlays, back: backOverlays };
    restorePanelArt(panelArt);
    const toLoad = faceJSON.current[face] ?? [];
    const loaded = whileSwapping(async () => {
      if (!toLoad.length) return;
      await new Promise(r => setTimeout(r, 350));
      loadCanvasJSON(toLoad);
      await settleOverlays(toLoad);
    });
    // "Continue editing" hands over the account draft itself: when it matches, an unchanged canvas reads "Saved".
    if (!lockRef.current?.designId) Promise.all([axios.get('/api/customer/drafts/latest'), loaded]).then(([r]) => {
      const acct = r.data?.draft?.studio_config;
      if (!acct || draftFingerprint(acct) !== draftFingerprint(JSON.parse(raw))) return;
      accountCopy.current = true;
      lastSavedFp.current = draftFingerprint(acct); // the account's copy is the baseline, not the half-loaded first snapshot
      const now = draftFingerprint(saveFns.current.snapshotDesign());
      setAutoState(s => (s === 'saving' ? s : now === lastSavedFp.current ? 'saved' : 'dirty'));
    }).catch(() => {});
    // Mount-once: this restores whatever sessionStorage held at the moment
    // Design Studio opened, not a live sync — re-running on `face` or
    // `loadCanvasJSON` identity changes would re-fire this on every face
    // switch and stomp whatever the customer is actively drawing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 3D-contract fix: this used to hand-pick name/category/garment/sleeve/colors/patterns
  // and drop `fit` and `patternParams` entirely, so restoring a draft silently reverted a
  // saved female fit back to male and lost custom stripe width/spacing in the 3D preview
  // (same class of bug INIT_CFG below now avoids by delegating to deserializeDesign).
  // Also now restores front AND back overlays instead of only whichever face was live at
  // save time (deserializeDesign falls back frontOverlays -> overlays for older drafts).
  const restoreDraft = useCallback(() => {
    if (!pendingDraft) return;
    const { cfg: restored, frontOverlays, backOverlays, panelArt } = deserializeDesign(pendingDraft.studio_config);
    setCfg(p => ({ ...p, ...restored }));
    setUset(normalizeSet(pendingDraft.studio_config?.uniformSet));
    faceJSON.current = { front: frontOverlays, back: backOverlays };
    restorePanelArt(panelArt);
    const toLoad = faceJSON.current[face] ?? [];
    if (toLoad.length > 0) whileSwapping(async () => {
      await new Promise(r => setTimeout(r, 350));
      loadCanvasJSON(toLoad);
      await settleOverlays(toLoad);
    });
    setPendingDraft(null);
    accountCopy.current = true;
    setToast('Design restored from your last session');
  }, [pendingDraft, loadCanvasJSON, settleOverlays, whileSwapping, face]);

  const dismissDraft = useCallback(() => setPendingDraft(null), []);
  const discardPending = useCallback(async () => {
    try { await discardDraft(); setPendingDraft(null); } catch { flashError('Could not discard the draft. Check your connection and try again.'); }
  }, [flashError]);
  // The offer is only for a fresh, empty canvas: picking a garment or placing anything retires it.
  useEffect(() => { if (cfg.garment || layers.length) setPendingDraft(null); }, [cfg.garment, layers.length]);

  // First run: open a gallery photo exactly like the Inspo gallery does (same target rules), then show the garment's properties.
  // "Use as template": the photo's garment and fit in the photo's colour; a reference set also opens its bottom as the other set piece.
  // A template whose garment has a flat-panel asset opens in the panel editor; the photo only supplies colours (the classic editor keeps the photo as its reference).
  const panelReady = (c) => !!uvBakedAssetFor(c.garment, c.sleeve, c.fit);
  const pickPhoto = useCallback((d, filters) => {
    const t = openTarget(d, filters);
    if (!t) return;
    setCfg(p => { const c = applyGarment(p, t.garment, { ...t, inspirationId: d.id }); return { ...c, inspirationId: panelReady(c) ? null : c.inspirationId, colors: withPhotoColour(c.colors, d.id, 0) }; });
    if (d.pieces?.bottom && !uset && pieceOf(t.garment) === 'top') {
      const b0 = applyGarment(cfg, d.pieces.bottom, { category: t.category, inspirationId: d.id });
      const b = { ...b0, inspirationId: panelReady(b0) ? null : b0.inspirationId };
      const bottom = serializeDesign({ ...b, colors: withPhotoColour(b.colors, d.id, 1) }, { overlays: [], frontOverlays: [], backOverlays: [] });
      setUset({ id: uid(), active: 'top', pieces: { top: null, bottom } });
    }
  }, [uset, cfg]);
  const prevGarment = useRef(cfg.garment);
  useEffect(() => {
    // With a reference guide, stay on the Garment panel, where its controls are.
    if (!prevGarment.current && cfg.garment && tool === 'type') { if (trace) setFlyOpen(true); else setTool('color'); }
    prevGarment.current = cfg.garment;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cfg.garment]);
  const leaveStudio = useCallback(() => nav('/dashboard'), [nav]);
  // "Start from a 3D model": the same garment selection as the picker, landing on the 3D view (panel garments open Split).
  const openModel = useCallback((card, category, fit) => {
    selectFamily(setCfg, FAMILY_BY_NAME[card.family], category, { sleeve: card.sleeve, fit });
    if (card.kind === 'panels') { setBakedMode('split'); return; }
    if (hasWebGL()) { keep3DRef.current = true; setHas3DLoaded(true); setViewMode('3d'); }
  }, []);
  // A full set from the start screen: the top opens on the canvas and the bottom waits as the other piece.
  const openSet = useCallback((s) => {
    if (uset) return;
    const b = applyGarment({ ...cfg, inspirationId: null, details: {} }, s.bottom.garment, { category: s.category, fit: s.bottom.fit });
    setUset({ id: uid(), active: 'top', pieces: { top: null, bottom: serializeDesign(b, { overlays: [], frontOverlays: [], backOverlays: [] }) } });
    selectFamily(setCfg, FAMILY_BY_NAME[s.top.garment], s.category, { fit: s.top.fit, sleeve: s.top.sleeve });
  }, [cfg, uset]);
  // "Start from a reference photo": a suggested garment, selected exactly like a picker choice.
  const pickMatch = useCallback((garment, category, sleeve) => selectFamily(setCfg, FAMILY_BY_NAME[garment], category, { sleeve }), []);
  // "Upload my design": the file waits until a garment is chosen, then goes through the normal upload as artwork.
  const [pendingArt, setPendingArt] = useState(null);
  const [artScope, setArtScope] = useState(null); // what the uploaded photo shows: 'top' | 'bottom' | 'set' | null (not said)
  const [artRefused, setArtRefused] = useState(null); // the reason shown when "Create a 2D garment" is refused
  const [artChecking, setArtChecking] = useState(false);
  const pendingArtRef = useRef(null);
  pendingArtRef.current = pendingArt;
  const startUpload = useCallback((file) => { logoUpload.setKind('artwork'); setArtScope(null); setArtRefused(null); setPendingArt(file); }, [logoUpload]);
  const uploadSketch = useRef(null); // set while a Custom Top exists only for a pending photo: { offer } is the draft offer it retired
  // From the picker: the photo is checked first, so a refused one never creates a garment. An accepted one opens a custom top for the review.
  const sketchPending = useCallback(async () => {
    setArtRefused(null); setArtChecking(true);
    const gate = personGate('sketch', await checkPerson(pendingArt));
    setArtChecking(false);
    if (pendingArtRef.current !== pendingArt) return; // cancelled or replaced during the check
    if (gate.blocked) { setArtRefused(gate.message); return; }
    if (!await analyzeImageFile(pendingArt).catch(() => null)) { setArtRefused(REF_NOT_FULL_SET); return; }
    uploadSketch.current = { offer: pendingDraft };
    logoUpload.preferUseAs('sketch'); setArtScope(null); openSketch({ garment: CUSTOM_TOP, sleeve: 'Short', custom: null });
  }, [logoUpload, openSketch, pendingArt, pendingDraft]);
  // A full-set photo: the picked piece becomes one half of a new set and the missing piece starts on its default garment.
  const artSetRef = useRef(null);
  artSetRef.current = () => {
    const role = pieceOf(cfg.garment);
    if (artScope !== 'set' || uset || !role) return;
    const other = otherRole(role);
    const o = applyGarment(cfg, DEFAULT_PIECE[other], { category: cfg.category });
    setUset({ id: uid(), active: role, pieces: { [role]: null, [other]: serializeDesign(o, { overlays: [], frontOverlays: [], backOverlays: [] }) } });
  };
  // The file is cleared only when the timer fires: clearing it first re-ran this effect, whose cleanup cancelled the upload.
  const onLogoFileRef = useRef(onLogoFile);
  onLogoFileRef.current = onLogoFile;
  useEffect(() => {
    if (!cfg.garment || !pendingArt) return undefined;
    const t = setTimeout(() => { artSetRef.current(); setPendingArt(null); onLogoFileRef.current(pendingArt); }, 450); // after the garment base has drawn
    return () => clearTimeout(t);
  }, [cfg.garment, pendingArt]);

  // Flush the live canvas for whichever face is on-screen right now into
  // faceJSON.current, then hand both faces to the one canonical serializer.
  // REGRESSION FIX: autosave, saveDesign and orderThis each used to build
  // their own inline studio_config object. Autosave and saveDesign only ever
  // called exportOverlays() (the CURRENTLY VISIBLE face) into a single
  // `overlays` field — draw on the back, then autosave fires (or the user
  // clicks Save) while still viewing the back, and the front face's content
  // was silently dropped from the save. orderThis was the only one of the
  // three that captured both faces, and even it duplicated the snapshot
  // shape designSerialization.js already exists to own (and had its own
  // fixed-later pocketType bug that the other two didn't get). One call site
  // now; every field this session's canonical DesignState is responsible for
  // goes through it, and no save can lose the face you're not looking at.
  const pieceSnapshot = useCallback((previewPng) => {
    faceJSON.current[face] = getCanvasJSON() ?? [];
    return serializeDesign({ ...cfg, panelArt: panelArtRef.current }, {
      overlays:      faceJSON.current.front,
      frontOverlays: faceJSON.current.front,
      backOverlays:  faceJSON.current.back,
    }, previewPng);
  }, [cfg, face, getCanvasJSON]);
  const snapshotDesign = useCallback((previewPng) => withSet(pieceSnapshot(previewPng), uset), [pieceSnapshot, uset]);

  // Put a piece (serialized snapshot, or a fresh default garment for that role) on the canvas, front view.
  const loadPiece = useCallback((snap, role) => {
    const { cfg: c, frontOverlays, backOverlays, panelArt } = deserializeDesign(snap ?? { garment: DEFAULT_PIECE[role], category: cfg.category });
    // The outgoing piece's baked-asset identity must not follow the design onto a different garment.
    setCfg(({ assetId, assetVersion, mappingHash, ...p }: any) => ({ ...p, ...c, name: p.name?.trim() ? p.name : c.name, inspirationId: c.inspirationId ?? null })); // eslint-disable-line @typescript-eslint/no-unused-vars
    faceJSON.current = { front: frontOverlays, back: backOverlays };
    restorePanelArt(panelArt);
    // Already on the front: swap the overlays at once (the base redraw keeps them), so the previous piece's
    // text and logos never sit on the new garment. A face change still waits for the front to draw.
    const want = faceJSON.current.front ?? [];
    whileSwapping(async () => {
      if (face !== 'front') { setFace('front'); await new Promise(r => setTimeout(r, 350)); }
      loadCanvasJSON(want);
      await settleOverlays(want);
    });
  }, [cfg.category, face, loadCanvasJSON, settleOverlays, whileSwapping]);

  // "Add a matching bottom/top" opens the picker's Pair section so the client chooses the other piece (it used to load a default one).
  const startSet = useCallback(() => {
    if (!pieceOf(cfg.garment) || uset) return;
    changeGarment();
  }, [cfg.garment, uset, changeGarment]);

  // "Pair with your top/bottom" (picker): the garment on the canvas becomes one piece of a new set and the picked family the other, in the
  // same colours. Nothing already designed is lost; the new piece opens on the canvas.
  const pairWith = useCallback((fam, category, pick = {}) => {
    const role = pieceOf(cfg.garment), other = role && otherRole(role);
    if (!role || uset || pieceOf(fam.id) !== other) return;
    if (swapping.current) { flashError(STILL_LOADING); return; }
    const piece = applyGarment({ ...cfg, inspirationId: null, details: {} }, fam.id, { ...(category ? { category } : {}), ...pick });
    setUset({ id: uid(), active: other, pieces: { [role]: pieceSnapshot(), [other]: null } });
    loadPiece(serializeDesign(piece, { overlays: [], frontOverlays: [], backOverlays: [] }), other);
  }, [cfg, uset, pieceSnapshot, loadPiece, flashError]);

  const switchPiece = useCallback((role) => {
    if (!uset || role === uset.active) return;
    if (swapping.current) { flashError(STILL_LOADING); return; } // mid-swap the canvas is not the active piece: snapshotting it now would overwrite that piece
    const target = uset.pieces[role];
    setUset({ ...uset, active: role, pieces: { ...uset.pieces, [uset.active]: pieceOf(cfg.garment) === uset.active ? pieceSnapshot() : uset.pieces[uset.active] } });
    loadPiece(target, role);
  }, [uset, cfg.garment, pieceSnapshot, loadPiece, flashError]);

  // "Apply to: Both": colour and pattern edits, and each logo or text added, also go onto the other piece's saved snapshot.
  // The first change after a piece switch is that piece loading, not an edit, so it only arms the mirror.
  const [applyBoth, setApplyBoth] = useState(false);
  const mirrorKey = useRef(null);
  useEffect(() => {
    const key = `${uset?.id}|${uset?.active}|${cfg.garment}`;
    if (mirrorKey.current !== key) { mirrorKey.current = key; return; }
    if (!applyBoth || !uset) return;
    const other = otherRole(uset.active), snap = uset.pieces[other];
    if (!snap?.garment) return;
    const zones = zonesFor(snap.garment, snap.sleeve ?? null, snap.fit ?? null);
    setUset(u => (u ? { ...u, pieces: { ...u.pieces, [other]: mirrorStyle(snap, cfg, zones, !assetFor(snap.garment, snap.sleeve, 'front', snap.fit)) } } : u));
  // eslint-disable-next-line react-hooks/exhaustive-deps -- mirrors only the colour and pattern edits themselves
  }, [cfg.colors, cfg.patterns, cfg.patternParams]);
  onAdded.current = (obj, src) => {
    if (!applyBoth || !uset) return;
    const other = otherRole(uset.active), snap = uset.pieces[other];
    if (!snap?.garment) return;
    setUset(u => (u ? { ...u, pieces: { ...u.pieces, [other]: mirrorOverlay(u.pieces[other], obj, src, getGarmentPaths(snap.garment, snap.sleeve ?? 'Short', face), face) } } : u));
  };

  // Uniform set preview: the other piece. 2D always draws both on one scale; 3D only while both pieces have their own model for
  // their sleeve and fit (each renders its own GLB with its own colours; no fused set model and no substitute).
  const companion = useMemo(() => {
    const snap = uset && uset.pieces[otherRole(uset.active)];
    if (!snap?.garment) return null;
    const other = deserializeDesign(snap);
    return { cfg: { ...other.cfg, panelArt: other.panelArt, frontOverlays: other.frontOverlays, backOverlays: other.backOverlays }, role: otherRole(uset.active) };
  }, [uset]);
  // The set preview needs the active piece's silhouette artwork too, to know which editor drew it.
  const setCompanion = uset && companion && pieceOf(cfg.garment) === uset.active ? { ...companion, activeFaces: baked ? null : { front: [...faceJSON.current.front, ...liveArtRef.current()], back: faceJSON.current.back } } : null;
  const railCompanion = uset && pieceOf(railCfg.garment) === uset.active ? companion : null;

  // Phones and tablets: More > View opens the stage's View menu.
  const [viewOpen, setViewOpen] = useState(false);
  // StudioHelp: null | 'tour' | 'keys' | 'howto' | 'tut:<id>'; ?help=howto (Settings > Help) opens the guide list.
  const [help, setHelp] = useState(() => (new URLSearchParams(location.search).get('help') === 'howto' ? 'howto' : null));

  // Uniform themes: colours go onto mapped zones only; opening a garment is refused while flat-panel artwork would be stranded.
  const [themesOpen, setThemesOpen] = useState(false);
  const themeOnto = (snap, theme) => ({ ...mirrorStyle(snap, { ...theme, colors: {} }, zonesFor(snap.garment, snap.sleeve ?? null, snap.fit ?? null), !assetFor(snap.garment, snap.sleeve, 'front', snap.fit)),
    colors: themeColors(snap.colors, theme.colors) });
  const applyTheme = (theme) => setCfg(c => themeOnto(c, theme));
  const applyThemeBoth = (theme) => {
    const other = uset && otherRole(uset.active), snap = uset?.pieces[other];
    mirrorKey.current = null; // the colour change below is this action, not an edit to mirror a second time
    applyTheme(theme);
    if (snap?.garment) setUset(u => (u ? { ...u, pieces: { ...u.pieces, [other]: themeOnto(snap, theme) } } : u));
  };
  // Design variants recolour parts of the current garment; "both" repeats it on the set's other piece with that piece's own main colour.
  const applyVariant = (keys, accent, both) => {
    const recolour = (s) => ({ ...s, colors: variantColors(s.colors, keys, accent) });
    if (both && uset) { mirrorKey.current = null; setUset(u => { const o = u && otherRole(u.active), snap = u?.pieces[o]; return snap?.garment ? { ...u, pieces: { ...u.pieces, [o]: recolour(snap) } } : u; }); }
    setCfg(recolour);
  };
  const openTheme = (theme) => {
    if (theme.garment !== cfg.garment && panelArtRef.current) { flashError('Delete the text and logos on the flat pieces first. They cannot move to another garment.'); return false; }
    setCfg(c => themeOnto(applyGarment(c, theme.garment, { ...(theme.category ? { category: theme.category } : {}), sleeve: theme.sleeve, fit: theme.fit, ...(theme.custom ? { custom: theme.custom } : {}) }), theme));
    return true;
  };
  const pieceProps = { onThemes: locked || colorOnly ? null : () => setThemesOpen(true), cfg: railCfg, uset, onSwitch: switchPiece, onStart: startSet, applyBoth, onApplyBoth: setApplyBoth,
    canSet: !!railCompanion, setView: viewMode === '2d', showSet: showSet && viewMode === '2d', onShowSet: setShowSet };
  // Phones: stage actions that left the stage go in the top bar's ⋯ menu.
  const fullRef = useRef(null);
  const addLabel = locked || colorOnly ? null : addPieceLabel(cfg, uset);
  const phoneItems = [
    viewMode !== '3d' && { label: face === 'back' ? 'Front view' : 'Back view', onClick: () => switchFace(face === 'back' ? 'front' : 'back'),
      disabled: face !== 'back' && !hasBackView(cfg.garment, cfg.sleeve, cfg.fit) },
    { label: 'Full screen', onClick: () => fullRef.current?.() },
    addLabel && { label: addLabel, onClick: startSet },
    !!railCompanion && { label: 'Preview the set', onClick: () => { setViewMode('2d'); setShowSet(true); } },
    cfg.garment && !locked && !colorOnly && { label: 'Uniform themes', onClick: () => setThemesOpen(true) },
  ];

  // ── Account draft write — the one payload for manual Save, autosave and Order ──
  // POST /drafts replaces every column of the single row, so a request without preview_dataurl
  // erases the stored thumbnail: each write sends a preview of the design it saves.
  const lastSavedFp = useRef(null);
  const saveInFlight = useRef(null);
  const writeDraft = useCallback(async (snap) => {
    const { previewPng, ...studio_config } = snap; // eslint-disable-line no-unused-vars
    const own = lockRef.current?.designId;
    if (own && !lockRef.current.final) { // an opened saved design or copy saves to its own row; the account draft is left alone
      const { data } = await axios.put(`/api/customer/designs/${own}`, { custom_builder_config: studio_config, design_name: studio_config.name?.trim()?.slice(0, 100) || undefined });
      if (!confirmedSave(data, 'id')) throw new Error('save not confirmed');
      lastSavedFp.current = draftFingerprint(studio_config);
      return;
    }
    const { data } = await axios.post('/api/customer/drafts', {
      studio_config,
      preview_dataurl: await fitDraftPreview(panelApi.current?.preview('front') ?? exportPNG()),
      label:           draftLabel(cfg),
    });
    if (!confirmedSave(data, 'draft_id')) throw new Error('save not confirmed'); // a 200 the server did not really store is a failure
    lastSavedFp.current = draftFingerprint(studio_config);
  }, [cfg, exportPNG]);
  const persistDraft = useCallback(snap => (saveInFlight.current = writeDraft(snap)), [writeDraft]);

  // ── Auto-save debounce — fires 30s after the last design or overlay change ──
  // Skipped when the account already holds exactly this design (e.g. right after a manual Save). autoState feeds the save status.
  const [autoState, setAutoState] = useState(null);
  const saveSoon = useRef(false); // a removed set piece must not come back from the draft if the customer leaves right away
  const baseFp = useRef(null); // the design as it opened, so merely opening one never reads "Unsaved"
  const accountCopy = useRef(false); // the design on the canvas came from the account (restored draft or saved design), so unchanged reads "Saved"
  const saveFns = useRef(null);
  saveFns.current = { snapshotDesign, persistDraft };
  const atRest = () => (lastSavedFp.current || accountCopy.current || lockRef.current?.designId ? 'saved' : null);
  useEffect(() => {
    clearTimeout(autoSaveTimer.current);
    if (!cfg.garment || locked) { baseFp.current = null; setAutoState(null); return undefined; } // a final design is never written back
    let dirtyCheck = null;
    const check = () => {
      if (swapping.current) { dirtyCheck = setTimeout(check, 200); return; } // a snapshot mid-swap would write the wrong face
      const fp = draftFingerprint(saveFns.current.snapshotDesign());
      if (baseFp.current === null && lastSavedFp.current === null) baseFp.current = fp;
      setAutoState(s => (s === 'saving' ? s : fp === (lastSavedFp.current ?? baseFp.current) ? atRest() : 'dirty'));
    };
    dirtyCheck = setTimeout(check, 400);
    const autosave = async () => {
      if (swapping.current) { autoSaveTimer.current = setTimeout(autosave, 1000); return; }
      saveSoon.current = false;
      const { snapshotDesign: snapNow, persistDraft: persist } = saveFns.current;
      const snap = snapNow();
      if (draftFingerprint(snap) === (lastSavedFp.current ?? baseFp.current)) { setAutoState(s => (s === 'saving' ? atRest() : s)); return; }
      // A reload restores the browser copy before the account draft, so an existing copy must not stay older than the autosave.
      let local = false;
      try { if (sessionStorage.getItem('studio_config')) { sessionStorage.setItem('studio_config', JSON.stringify(snap)); setStudioLock(lockRef.current); local = true; } } catch { /* quota: the account draft still saves */ }
      setAutoState('saving');
      try { await persist(snap); setSaveErr(false); setSaveWhy(''); setAutoState('saved'); }
      catch (e) { setSaveWhy(saveErrorReason(e)); setSaveErr(local ? 'local' : 'none'); setAutoState('dirty'); } // shown as a retry state, never silently dropped
    };
    autoSaveTimer.current = setTimeout(autosave, saveSoon.current ? 1500 : 30_000); // soon: after the kept piece has drawn, for the thumbnail
    return () => { clearTimeout(dirtyCheck); clearTimeout(autoSaveTimer.current); };
  }, [cfg, locked, editTick, panelTick]);
  const status = cfg.garment ? { ...saveStatus({ saving, saveErr, auto: autoState, draftSaved, saved }), why: saveErr ? saveWhy : '' } : null;

  // Back to a blank Studio: canvas, browser copy and, only when it holds this design, the account draft. A saved design's row is never touched.
  const [askRemove, setAskRemove] = useState(false);
  const clearDesign = useCallback(async ({ keepRef = false }: any = {}) => {
    clearTimeout(autoSaveTimer.current);
    faceJSON.current = { front: [], back: [] };
    setFace('front');
    whileSwapping(async () => { loadCanvasJSON([]); await settleOverlays([]); });
    setTrace(null);
    clearStudioHandoff({ keepRef });
    setCfg(INIT_CFG()); // the whole design, so its name and colours never carry onto the next garment
    setAutoState(null);
    await saveInFlight.current?.catch(() => {}); // a save still on the wire would recreate the draft after the delete
    const ownsDraft = !lockRef.current?.designId && (lastSavedFp.current || accountCopy.current);
    setLock(null); setStudioLock(null);
    lastSavedFp.current = baseFp.current = null; accountCopy.current = false;
    if (ownsDraft) await axios.delete('/api/customer/drafts/latest').catch(() => flashError('The garment was removed here, but your account draft could not be deleted. Discard it from My Designs.'));
  }, [whileSwapping, loadCanvasJSON, settleOverlays, setTrace, flashError]);
  const pieceLeft = uset && remainingPiece(uset);
  const removeGarment = useCallback(() => {
    setAskRemove(false); setUset(null); setShowSet(false); setApplyBoth(false);
    if (!pieceLeft) { clearDesign(); return; }
    saveSoon.current = true;
    setAutoState('saving'); // the account still holds the old set until the save below succeeds
    try { if (sessionStorage.getItem('studio_config')) { sessionStorage.setItem('studio_config', JSON.stringify(pieceLeft.snap)); setStudioLock(lockRef.current); } } catch { /* quota: the account save below still runs */ }
    loadPiece(pieceLeft.snap, pieceLeft.role);
  }, [pieceLeft, clearDesign, loadPiece]);
  // Cancel or a refusal in the review removes the garment the upload made, unless the customer has moved on to another one.
  abandonRef.current = () => {
    const made = uploadSketch.current;
    uploadSketch.current = null;
    if (!made || cfg.garment !== CUSTOM_TOP) return;
    clearDesign({ keepRef: true });
    if (made.offer) setPendingDraft(made.offer);
  };
  useEffect(() => { if (['trace', 'done'].includes(logoUpload.status.phase)) uploadSketch.current = null; }, [logoUpload.status.phase]);

  // ── Manual save: sessionStorage + DB ─────────────────────────────────────
  const saveDesign = useCallback(async () => {
    haptic('success');
    if (!cfg.garment || saving || locked) return;
    if (swapping.current) { flashError(STILL_LOADING); return; }
    setSaving(true); setSaveErr(false); setSaveWhy('');
    const snap = snapshotDesign();
    let local = false;
    try {
      sessionStorage.setItem('studio_config', JSON.stringify(snap));
      setStudioLock(lockRef.current); // the lock is tied to the stored config, so it follows the save
      local = true;
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* quota: large logos; the cloud draft below still runs */ }
    try {
      await persistDraft(snap);
      setAutoState('saved');
      setDraftSaved(true);
      setTimeout(() => setDraftSaved(false), 2500);
    } catch (e) {
      // The account copy is what My Designs and other devices read; a browser-only copy must not look like a full save.
      setSaveWhy(saveErrorReason(e)); setSaveErr(local ? 'local' : 'none'); // 'local': the browser copy exists, only the account save failed
      flashError(local ? 'Saved in this browser only: your account could not store the design. Try Save again.' : 'Could not save your design. Check your connection and try again.');
    } finally { setSaving(false); }
  }, [cfg, saving, locked, snapshotDesign, persistDraft, flashError]);

  // A set piece that is not on the canvas: draw it there just long enough to render it like the active piece (front, plus back
  // where the garment has one, same size as exportPNG), then put the active piece, its face and its undo history back.
  const renderOtherPiece = useCallback(piece => whileSwapping(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { cfg, face, faces: { ...faceJSON.current, [face]: getCanvasJSON() ?? [] } };
    const { cfg: c, frontOverlays, backOverlays, panelArt } = deserializeDesign(piece);
    const otherBaked = bakedAssetForDesign(c as any, { front: frontOverlays, back: backOverlays });
    if (otherBaked) {
      try { const f = await renderBakedFaces(otherBaked, c.colors, (c as any).details ?? {}, panelArt, 1200, '#ffffff'); return await compositeFrontBack(f.front, f.back); }
      catch { return null; }
    }
    const shoot = async (f, want) => {
      setFace(f);
      await wait(150);
      loadCanvasJSON(want, { keepHistory: true });
      await settleOverlays(want);
      return exportFace(f, getGarmentPaths(c.garment, c.sleeve ?? 'Short', f).h * 2);
    };
    try {
      keep3DRef.current = true; // a render pass is not a garment pick: the view mode stays as it is
      setRailCfg(keep.cfg); // the pieces rail keeps showing the active piece while the other one is drawn
      setCfg(p => ({ ...p, ...c, inspirationId: c.inspirationId ?? null }));
      const front = await shoot('front', frontOverlays ?? []);
      const back = hasBackView(c.garment, c.sleeve, c.fit) ? await shoot('back', backOverlays ?? []) : null;
      return front ? await compositeFrontBack(front, back) : null;
    } catch { return null; } finally {
      keep3DRef.current = true;
      setCfg(keep.cfg);
      faceJSON.current = keep.faces;
      setFace(keep.face);
      await wait(150);
      const back = keep.faces[keep.face] ?? [];
      loadCanvasJSON(back, { keepHistory: true });
      await settleOverlays(back);
      await exportFace(keep.face, 1); // waits for the active garment to finish drawing; the draft thumbnail is taken from it next
      setRailCfg(null);
    }
  }), [cfg, face, getCanvasJSON, loadCanvasJSON, settleOverlays, whileSwapping, exportFace]);

  // Print capture of the set's other piece: the same draw-swap-restore pass as renderOtherPiece, but it keeps each face's transparent
  // render, its overlay JSON and its metrics (what the print files are cut from) instead of one composite preview.
  const capturePieceForPrint = useCallback(piece => whileSwapping(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const keep = { cfg, face, faces: { ...faceJSON.current, [face]: getCanvasJSON() ?? [] } };
    const { cfg: c, frontOverlays, backOverlays } = deserializeDesign(piece);
    const out = { faces: [] as any[], facesJSON: { front: [...(frontOverlays ?? [])], back: [...(backOverlays ?? [])] }, metrics: {} as any };
    const shoot = async (f, want) => {
      setFace(f); await wait(150);
      loadCanvasJSON(want, { keepHistory: true }); await settleOverlays(want);
      const url = await exportFace(f, EXPORT_FACE_HEIGHT);
      out.metrics[f] = getFaceMetrics(f);
      return url;
    };
    try {
      keep3DRef.current = true; setRailCfg(keep.cfg);
      setCfg(p => ({ ...p, ...c, inspirationId: (c as any).inspirationId ?? null }));
      const fu = await shoot('front', frontOverlays ?? []);
      if (fu) out.faces.push({ face: 'front', label: 'Front', url: fu });
      if (fu && hasBackView(c.garment, c.sleeve, c.fit)) { const bu = await shoot('back', backOverlays ?? []); if (bu) out.faces.push({ face: 'back', label: 'Back', url: bu }); }
      return out.faces.length && out.faces.length === (hasBackView(c.garment, c.sleeve, c.fit) ? 2 : 1) ? { capture: out, printSizes: (c as any).printSizes ?? {}, garment: c.garment } : null;
    } catch { return null; } finally {
      keep3DRef.current = true; setCfg(keep.cfg); faceJSON.current = keep.faces; setFace(keep.face); await wait(150);
      const back = keep.faces[keep.face] ?? []; loadCanvasJSON(back, { keepHistory: true }); await settleOverlays(back);
      await exportFace(keep.face, 1); setRailCfg(null);
    }
  }), [cfg, face, getCanvasJSON, loadCanvasJSON, settleOverlays, whileSwapping, exportFace, getFaceMetrics]);

  // Order This → pass design to OrderWizard
  // Export files: each face is rendered at EXPORT_FACE_HEIGHT after it has fully drawn (exportFace), then the
  // live canvas returns to the face the customer was on. Photo bases have no back, so they export front only.
  const [exporting, setExporting] = useState(null);
  const captureExportFaces = useCallback(() => whileSwapping(async () => {
    if (bakedRef.current) { // the silhouette canvas holds none of a baked garment's part colours or artwork
      const f = await renderBakedFaces(bakedRef.current, cfg.colors, (cfg as any).details ?? {}, panelArtRef.current, EXPORT_FACE_HEIGHT);
      return [{ label: 'Front', url: f.front }, { label: 'Back', url: f.back }];
    }
    const originalFace = face;
    let activeFace = originalFace;
    faceJSON.current[activeFace] = getCanvasJSON() ?? [];
    const capture = async (target) => {
      if (target !== activeFace) {
        faceJSON.current[activeFace] = getCanvasJSON() ?? [];
        setFace(target);
        await new Promise(r => setTimeout(r, 150));
        const want = faceJSON.current[target] ?? [];
        loadCanvasJSON(want, { keepHistory: true });
        for (let i = 0; i < 40 && (getCanvasJSON() ?? []).length !== want.length; i++) await new Promise(r => setTimeout(r, 50));
        activeFace = target;
      }
      return exportFace(target, EXPORT_FACE_HEIGHT);
    };
    const faces = [{ label: 'Front', url: await capture('front') }];
    if (hasBackView(cfg.garment, cfg.sleeve, cfg.fit)) faces.push({ label: 'Back', url: await capture('back') });
    if (activeFace !== originalFace) {
      faceJSON.current[activeFace] = getCanvasJSON() ?? [];
      setFace(originalFace);
      await new Promise(r => setTimeout(r, 150));
      loadCanvasJSON(faceJSON.current[originalFace] ?? [], { keepHistory: true });
      await settleOverlays(faceJSON.current[originalFace] ?? []);
    }
    return faces.every(f => f.url) ? faces : null;
  }), [face, getCanvasJSON, loadCanvasJSON, settleOverlays, whileSwapping, exportFace, cfg]);

  const exportName = ext => `vfrb-${(cfg.name?.trim() || cfg.garment || 'design').replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${new Date().toLocaleDateString('en-CA')}.${ext}`; // local YYYY-MM-DD

  const downloadImage = useCallback(async () => {
    if (!cfg.garment || exporting) return;
    setExporting('png');
    try {
      const faces = await captureExportFaces();
      if (!faces) throw new Error('render');
      downloadBlobOrUrl(await designPng(faces), exportName('png'));
    } catch { flashError('Could not export the image. Please try again.'); }
    finally { setExporting(null); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureExportFaces, cfg, exporting, flashError]);

  const downloadPdf = useCallback(async () => {
    if (!cfg.garment || exporting) return;
    setExporting('pdf');
    try {
      const faces = await captureExportFaces();
      if (!faces) throw new Error('render');
      // Same zone list the dock shows: tipping only when the customer actually coloured it.
      const zones = zonesFor(cfg.garment, cfg.sleeve, cfg.fit).filter(z => (z !== 'tipping' || cfg.colors.tipping) && (z !== 'pocket' || cfg.details?.patchPocket?.show !== false));
      const photo = GALLERY.find(d => d.id === cfg.inspirationId);
      const placed = bakedRef.current ? (panelArtRef.current ?? { front: [], back: [] }) : faceJSON.current;
      const counts = { front: (placed.front ?? []).length, back: (placed.back ?? []).length };
      const rows = [
        ['Garment', [cfg.garment, cfg.sleeve && `${cfg.sleeve} sleeve`, cfg.fit && cfg.fit !== 'unisex' ? cfg.fit : null].filter(Boolean).join(', ')],
        ['Category', cfg.category],
        ['Colours', bakedRef.current ? partColourRow(bakedRef.current, cfg.colors, (cfg as any).details ?? {}) : zones.map(z => `${z}: ${cfg.colors[z] ?? '-'}`).join('  ')],
        ...(bakedRef.current ? [] : [['Patterns', describePatterns(cfg.patterns, cfg.patternParams, cfg.colors, id => PATTERNS.find(p => p.id === id)?.label ?? id).join('  ') || 'Solid']]), // sketch-only settings mean nothing on a panel garment
        ...(!bakedRef.current && isParametric(cfg.garment) ? [[isCustom(cfg.garment) ? 'Custom sketch' : 'Measurements', describeCustom(cfg.garment, cfg.custom).join('  ')]] : []),
        ...(bakedRef.current ? [] : [['Details', describeDetails(cfg.details).join('  ') || 'As the template']]),
        ...(describePockets(faceJSON.current).length ? [['Added pockets (2D)', describePockets(faceJSON.current).join('  ')]] : []),
        ['Placed items', `Front ${counts.front}${faces.length > 1 ? `, back ${counts.back}` : ''}`],
        ['Views', faces.map(f => f.label).join(', ') + (faces.length === 1 ? ' (no back view for this garment)' : '')],
        ['Template', bakedRef.current ? `${bakedRef.current.id} (not calibrated)` : templateIdFor(cfg.garment, cfg.sleeve, cfg.fit) ?? 'Vector template'],
        ...(photo ? [['Inspired by', photo.name]] : []),
      ];
      const pdf = await designPdf(faces, { name: cfg.name?.trim(), garment: cfg.garment, date: new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }), rows });
      downloadBlobOrUrl(pdf, exportName('pdf'));
    } catch { flashError('Could not export the PDF. Please try again.'); }
    finally { setExporting(null); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureExportFaces, cfg, exporting, flashError]);

  // Production print files (300 DPI PNGs + production sheet). The dialog edits cfg.printSizes (saved with the design); a final design
  // is read-only, so its sizes live only in this dialog.
  const [printDlg, setPrintDlg] = useState(null);
  const [localSizes, setLocalSizes] = useState({});
  const [otherPrint, setOtherPrint] = useState<null | { role: string; garment: string; capture: any; sizes: Record<string, number> }>(null);
  const openPrintFiles = useCallback(async () => {
    if (!cfg.garment || exporting) return;
    const otherSpec = uset && uset.pieces[otherRole(uset.active)];
    if (bakedRef.current || (otherSpec?.garment && bakedAssetForDesign(otherSpec, { front: otherSpec.frontOverlays, back: otherSpec.backOverlays }))) {
      flashError('Print files are not available for this garment: its panels are not calibrated to real sizes. Use PNG or PDF export.');
      return;
    }
    setExporting('print');
    try {
      const faces = await captureExportFaces();
      if (!faces) throw new Error('render');
      const tagged = faces.map((f, i) => ({ ...f, face: i === 0 ? 'front' : 'back' }));
      setLocalSizes((cfg as any).printSizes ?? {});
      setOtherPrint(null);
      const otherSnap = uset?.pieces?.[otherRole(uset.active)];
      if (otherSnap?.garment) {
        const cap = await capturePieceForPrint(otherSnap);
        if (!cap) throw new Error('render');
        setOtherPrint({ role: otherRole(uset.active), garment: cap.garment, capture: cap.capture, sizes: cap.printSizes });
      }
      setPrintDlg({
        faces: tagged,
        facesJSON: { front: [...(faceJSON.current.front ?? [])], back: [...(faceJSON.current.back ?? [])] },
        metrics: { front: getFaceMetrics('front'), back: getFaceMetrics('back') },
      });
    } catch { flashError('Could not prepare the print files. Please try again.'); }
    finally { setExporting(null); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [captureExportFaces, capturePieceForPrint, uset, cfg, exporting, flashError, getFaceMetrics]);
  const onPrintSizes = useCallback((role, fn) => {
    if (otherPrint && role === otherPrint.role) {
      // The other piece keeps its sizes inside the set snapshot, so they come back with the saved design.
      setOtherPrint(o => { if (!o) return o; const next = fn(o.sizes); if (!locked) setUset(u => (u ? { ...u, pieces: { ...u.pieces, [role]: u.pieces[role] && { ...u.pieces[role], printSizes: next } } } : u)); return { ...o, sizes: next }; });
      return;
    }
    setLocalSizes(prev => { const next = fn(prev); if (!locked) setCfg(p => ({ ...p, printSizes: next })); return next; });
  }, [locked, otherPrint]);

  const orderThis = useCallback(async () => {
    if (!cfg.garment || ordering || locked) return;
    if (swapping.current) { flashError(STILL_LOADING); return; } // the canvas is not the design yet: reading it now would drop layers
    // VFRB accepts full sets only (one top + one bottom); the Garment panel holds "Add a matching …".
    if (!orderQueue(snapshotDesign()) && !isCompleteOutfit(cfg.garment)) {
      const role = pieceOf(cfg.garment);
      setTool('type');
      if (role && !uset) changeGarment(); // opens the picker on the matching piece instead of only saying no
      flashError(role ? `VFRB takes full sets only: pick the matching ${otherRole(role)} to continue.` : 'VFRB takes full sets only: choose a top or a bottom to start a set.');
      return;
    }
    setOrdering(true); // instant feedback — see the state declaration above
    try {
      // exportFrontBack() captures both faces' PNGs and, as a side effect, leaves
      // faceJSON.current populated for both (then restores the live canvas to the
      // face the customer was on) — snapshotDesign's flush of the *current* face
      // below is then a no-op for whichever face was just captured, and picks up
      // the other one exactly as exportFrontBack left it.
      const previewPng = await exportFrontBack();
      const snap = snapshotDesign(previewPng);
      const set = snap.uniformSet;
      let shots = snap; // each other set piece gets its own render, so the Wizard and its order show its text and logos too
      if (set) for (const role of Object.keys(set.pieces).filter(r => r !== set.active && set.pieces[r]?.garment)) {
        const png = await renderOtherPiece(set.pieces[role]);
        if (png) shots = { ...shots, uniformSet: { ...shots.uniformSet, pieces: { ...shots.uniformSet.pieces, [role]: { ...set.pieces[role], previewPng: png } } } };
      }
      if (!stashStudioConfig(shots).ok && !stashStudioConfig(snap).ok) throw new Error('storage');
      // Keep the account draft until the order is actually placed: store exactly this design, so leaving or
      // failing in the Wizard still finds it in My Designs. OrderWizard retires it after a successful submit.
      await persistDraft(snap).catch(() => {}); // the browser handoff above already carries the design
      nav('/order/create');
    } catch {
      // Export failed (e.g. canvas mid-init) — un-stick the button so the
      // customer can retry instead of it staying disabled forever.
      setOrdering(false);
      flashError('Could not prepare your design for ordering. Try removing very large logos, then retry.');
    }
  }, [cfg, ordering, locked, snapshotDesign, exportFrontBack, renderOtherPiece, persistDraft, nav, flashError]);

  // My Designs "Order this" on a set comes here first: once the garment and its overlays have drawn, Review & order renders every
  // piece for its own order, exactly as if the customer had pressed it. The route state is cleared first, so Back never re-orders.
  const orderRef = useRef(orderThis);
  orderRef.current = orderThis;
  const autoOrder = useRef(!!location.state?.autoOrder);
  useEffect(() => {
    if (!autoOrder.current || !garmentRect || !cfg.garment) return;
    autoOrder.current = false;
    nav(location.pathname, { replace: true, state: null });
    (async () => {
      for (let i = 0; i < 130 && swapping.current; i++) await new Promise(r => setTimeout(r, 100));
      orderRef.current();
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once, when the opened design has drawn
  }, [garmentRect, cfg.garment]);


  // "Duplicate to edit": the account gets a copy (POST /copy) and the Studio switches to it, colours only; the ordered design stays as it is.
  const [copying, setCopying] = useState(false);
  const duplicateToEdit = useCallback(async () => {
    const id = lockRef.current?.designId;
    if (!id || copying) { if (!id) flashError('Open this design from My Designs to duplicate it.'); return; }
    setCopying(true);
    try {
      const copy = await duplicateDesign({ id, config: snapshotDesign(), label: cfg.name });
      const next = lockFor(copy);
      try { sessionStorage.setItem('studio_config', JSON.stringify(copy.config)); } catch { /* quota: the copy is on the account */ }
      setLock(next); setStudioLock(next);
      setCfg(p => ({ ...p, name: copy.config?.name ?? p.name }));
      lastSavedFp.current = draftFingerprint(copy.config);
      setToast('Copy saved to My Designs. You can change its colours.');
    } catch { flashError('Could not make a copy. Check your connection and try again.'); }
    finally { setCopying(false); }
  }, [copying, cfg.name, snapshotDesign, flashError]);
  const reorderThis = useCallback(() => {
    if (!reorderDesign({ config: snapshotDesign() }, nav)) flashError('Could not start the order in this browser. Try again.');
  }, [snapshotDesign, nav, flashError]);
  useEffect(() => { setOverlaysFrozen(colorOnly); }, [colorOnly, setOverlaysFrozen]);
  const confirmEdit = useCallback(() => {
    const keep = lockRef.current?.designId ? { designId: lockRef.current.designId } : null;
    setLock(keep); setStudioLock(keep); setWarnAsk(false);
  }, []);
  // Saved from an order, not final: the first press, click or tap inside the editor asks before anything changes. View-only controls ([data-view-only]) pass.
  const gateEdit = lock?.warn ? (e) => { if (e.target.closest?.('[data-view-only]')) return; e.preventDefault(); e.stopPropagation(); if (e.type !== 'keydown' || e.key === 'Enter' || e.key === ' ') setWarnAsk(true); } : undefined;

  // Optimistic UI for "Order This": exportFrontBack() below can take ~0.5-1s
  // (per-face canvas swap + capture, see its own comments), during which the
  // button previously gave zero feedback — a customer's second click while it
  // was still working would fire a second export+nav. `ordering` flips true
  // on the same tick as the click, before any await, so the button reflects
  // "in progress" immediately rather than waiting on the async work to resolve.


  // A baked-panel garment edits on its flat panels with the 3D beside them; the silhouette canvas stays mounted (hidden) so the rest of the Studio keeps its canvas.
  const setBakedColors = useCallback((fn) => setCfg(c => ({ ...c, colors: fn(c.colors) })), []);
  const setBakedDetails = useCallback((fn) => setCfg(c => ({ ...c, details: fn((c as any).details ?? {}) })), []);
  const onPanelArt = useCallback((art: PanelArt) => {
    panelArtRef.current = art.front.length || art.back.length ? art : null;
    setPanelTick(t => t + 1);
    return panelArtBytes(art) > PANEL_ART_MAX_BYTES ? 'full' as const : 'saved' as const;
  }, []);
  // The silhouette stage must keep ONE position in the tree: its Fabric canvas is created once on mount, so moving the stage (as a wrapper did) remounts a fresh <canvas>
  // the old Fabric instance is not bound to, and the next garment draws nothing. A baked garment shows the panel workspace and parks the stage off-screen at full size;
  // Preview the set swaps them back so the set view (which lives in the stage) is visible.
  const wrapStage = (stage) => {
    const stageAway = !!baked && !showSet, wsAway = showSet;
    return (
      <>
        {baked ? (
          <div className={`ds-panelws${wsAway ? ' ds-away' : ''}`} aria-hidden={wsAway || undefined} {...(wsAway ? ({ inert: '' } as object) : null)}>
            <Suspense fallback={<p className="ps-state">Loading the garment panels</p>}>
              <PanelWorkspace key={`${baked.id}:${panelKey}`} embedded persist="design" asset={baked} handleRef={panelApi} readOnly={locked}
                mode={bakedMode} onMode={setBakedMode} onHistory={setPanelCan} trace={trace} setTrace={setTrace}
                look={(cfg as any).fabricLook} onLook={(id: string) => setCfg((c: any) => ({ ...c, fabricLook: id }))}
                colors={cfg.colors} setColors={setBakedColors} details={(cfg as any).details ?? {}} setDetails={setBakedDetails}
                initialArt={panelArtRef.current} onArt={onPanelArt} title={garmentLabel(cfg.garment)} subtitle="Base-size preview only. Garment size is chosen separately in the bulk order."
                headerExtra={<PanelSleeveSwitch garment={cfg.garment} sleeve={cfg.sleeve} fit={cfg.fit} disabled={locked || colorOnly}
                  onPick={(sv: string) => { if (panelArtRef.current) flashError('Delete the text and logos on the flat pieces first. They cannot move to another sleeve.'); else setCfg((c: any) => withSleeve(c, sv, familyFor(c.garment), !!uvBakedAssetFor(c.garment, sv, c.fit))); }}/>}/>
            </Suspense>
          </div>
        ) : null}
        <div className={`ds-stage-host${stageAway ? ' ds-away' : ''}`} aria-hidden={stageAway || undefined} {...(stageAway ? ({ inert: '' } as object) : null)}>{stage}</div>
      </>
    );
  };

  return (
    <>
      <DesignStudioStyles/>
      {printDlg && <PrintFilesDialog pieces={[{ role: pieceOf(cfg.garment) === 'bottom' ? 'bottom' : 'top', garment: cfg.garment, capture: printDlg, sizes: localSizes } as any, ...(otherPrint ? [otherPrint as any] : [])].sort((a, b) => (a.role === 'top' ? -1 : 1) - (b.role === 'top' ? -1 : 1))} onSizes={onPrintSizes} onClose={() => { setPrintDlg(null); setOtherPrint(null); }}
        meta={{ name: cfg.name?.trim() ?? '', garment: cfg.garment, date: new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) }}
        fileBase={exportName('png').replace(/\.png$/, '')}/>}

      <div className="ds" data-immersive={immersive || undefined} data-locked={locked || undefined} data-first={!cfg.garment || undefined} style={{ position:'relative' }}>

        {/* ── TOP BAR ── */}
        <TopBar nav={nav} cfg={cfg} setCfg={locked ? () => {} : setCfg} undo={lock?.warn ? () => setWarnAsk(true) : baked ? () => panelApi.current?.undo() : undo} redo={lock?.warn ? () => setWarnAsk(true) : baked ? () => panelApi.current?.redo() : redo}
          canUndo={(baked ? panelCan.undo : canUndo) && !locked} canRedo={(baked ? panelCan.redo : canRedo) && !locked} status={locked ? null : status}
          panels={!!baked} viewMode={baked ? (bakedMode === 'pattern' ? '2d' : bakedMode) : viewMode} setViewMode={baked ? ((m: any) => setBakedMode(m === '2d' ? 'pattern' : m)) : setViewMode} setHas3DLoaded={setHas3DLoaded}
          showShowcase={showShowcase} setShowShowcase={toggleShowcase} showcaseCount={locked || colorOnly ? 0 : showcaseCount}
          onChangeGarment={changeGarment} saveDesign={saveDesign} saving={saving} saved={saved} draftSaved={draftSaved} orderThis={orderThis} ordering={ordering}
          downloadImage={downloadImage} downloadPdf={downloadPdf} openPrintFiles={openPrintFiles} exporting={exporting}
          lock={locked ? lock : null} onReorder={reorderThis} onDuplicate={duplicateToEdit} copying={copying} phoneItems={phoneItems}/>

        {/* ── DRAFT OFFER ── in the page flow under the bar, so it can never cover menus or stage controls */}
        {pendingDraft && !hubHome && !cfg.garment && layers.length === 0 && (
          <DraftStrip draft={pendingDraft} hasWork={!!cfg.name?.trim() || layers.length > 0} onRestore={restoreDraft} onDismiss={dismissDraft} onDiscard={discardPending}/>
        )}

        {/* ── COLOUR-ONLY COPY ── */}
        {colorOnly && (
          <div role="status" style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 16px', background:'var(--amber-50, #fffbeb)', borderBottom:'1px solid var(--border)', fontSize:13, color:'var(--ink)' }}>
            <NavIcon name="warning" size={15}/>
            <span><strong>Colour changes only on this copy.</strong> Garment, text, logos, shapes, drawing and AI are off. Saves go to the copy in My Designs.</span>
          </div>
        )}

        {immersive && (
          <div className="ds-exit3d">
            <button type="button" onClick={() => { setShowSet(false); setViewMode('2d'); }} autoFocus>
              <X size={18} aria-hidden="true"/><span>{set2DPreview ? 'Exit preview' : 'Exit 3D'}</span>
            </button>
            {!set2DPreview && cap3D(cfg) !== 'verified' && <Capability3D kind={cap3D(cfg)} className="ds-view-chip"/>}
          </div>
        )}

        {/* ── BODY ── the shell owns the grid; the three zones are slots */}
        <StudioLayout locked={locked} onGate={gateEdit} toast={toast} toastErr={toastErr} reduceMotion={reduceMotion}
          rail={
            <PiecesRail {...pieceProps} other={railCompanion} readOnly={colorOnly}
              dock={{ layers, selectedId: selObj?.__layerId, onSelect: selectLayer, onToggleVisibility: toggleLayerVisibility, onAdd: () => setTool('assets'), onOpenLayers: () => setTool('layers') }}
              help={{ onTour: () => setHelp('tour'), onKeys: () => setHelp('keys'), onHowTo: () => setHelp('howto') }}/>}
          drawer={baked ? null :
            <ToolDrawer layersBusy={swapBusy} face={face} onlyTools={colorOnly ? ['color'] : null} tool={tool} setTool={setTool} onOpenTool={setTool} cfg={cfg} setCfg={setCfg}
              flyOpen={flyOpen} setFlyOpen={setFlyOpen} drawing={tool === 'draw' || pick === 'pen' || pick === 'line'}
              optsOpen={tool === 'draw' || pick === 'pen' || pick === 'line' || BOX_TOOLS.includes(pick)} endOpts={() => { setPick(null); if (tool === 'draw') setTool('assets'); }}
              activeZone={zone} setActiveZone={setActiveZone} detailFocus={detailFocus}
              addText={addText} addShape={addShape} addPocket={addPocket} setPocketColor={setPocketColor} mirrorSelected={mirrorSelected} updateSelected={updateSelected} arrangeLayer={arrangeLayer}
              assetsTab={assetsTab} setAssetsTab={setAssetsTab} logoUpload={logoUpload}
              setShowInspo={openInspo} setShowShowcase={toggleShowcase} onChangeGarment={changeGarment}
              brushSize={brushSize} brushColor={brushColor} erasing={erasing} setErasing={setErasing} garmentRect={garmentRect}
              changeBrushSize={changeBrushSize} changeBrushColor={changeBrushColor} textItems={textItems} layers={layers} unmapped={unmapped} layoutList={layoutList} placeLayout={placeLayout} duplicateLayer={duplicateLayer} setLayerBlend={setLayerBlend} groupSelected={groupSelected} ungroupSelected={ungroupSelected} selectionState={selectionState} selectedLayerIds={selectedLayerIds} zoneChoices={zoneChoices} reassignUnmapped={reassignUnmapped} selObj={selObj} alignSelected={alignSelected}
              selectLayer={selectLayer} toggleLayerVisibility={toggleLayerVisibility}
              toggleLayerLock={toggleLayerLock} toggleSelectedLock={toggleSelectedLock} setLayerOpacity={setLayerOpacity}
              pushHistory={pushHistory} presetPos={presetPos} nudgeSelected={nudgeSelected}
              renameLayer={renameLayer} deleteLayer={deleteLayer} reorderLayers={reorderLayers} pieceRole={uset?.active ?? null} trace={trace} setTrace={setTrace} status={locked ? null : status} onRemoveGarment={() => setAskRemove(true)}
              garmentExtra={<PieceActions {...pieceProps} other={railCompanion} readOnly={colorOnly} inSheet/>} sheetPing={sheetPing}
              more={{ onView: () => setViewOpen(true), onCopy: duplicateToEdit, canCopy: !!lock?.designId, copying, onTour: () => setHelp('tour'), onHowTo: () => setHelp('howto') }}/>}
          canvas={wrapStage(
            <CanvasViewport panelArt={panelArtRef.current} updateSelected={updateSelected} pushHistory={pushHistory} cfg={cfg} setCfg={setCfg} canvasWrapRef={canvasWrapRef} canvasEl={canvasEl} initFailed={initFailed}
              aiPulse={aiPulse} face={face} switchFace={switchFace} fullRef={fullRef}
              selObj={selObj} deleteSelected={deleteSelected} duplicateSelected={duplicateSelected} alignSelected={alignSelected} spotsForSelected={spotsForSelected} placeAtSelected={placeAtSelected} arrangeSelected={arrangeSelected} arrangeLayer={arrangeLayer} mirrorSelected={mirrorSelected} toggleSelectedLock={toggleSelectedLock} toggleLayerVisibility={toggleLayerVisibility} garmentRect={garmentRect}
              viewMode={viewMode} has3DLoaded={has3DLoaded} onLogoFile={onLogoFile} onPickZone={setActiveZone}
              onUndo={locked ? null : lock?.warn ? () => setWarnAsk(true) : undo}
              rail={locked || baked ? null : { history: { undo: lock?.warn ? () => setWarnAsk(true) : undo, redo: lock?.warn ? () => setWarnAsk(true) : redo, canUndo, canRedo }, onShapes: () => setAssetsTab('shapes'), tool, setTool, flyTool: flyOpen && tool !== 'draw' ? tool : null, openFly, closeFly: () => setFlyOpen(false), pick, setPick, erasing, setErasing, color: brushColor, setColor: changeBrushColor, size: brushSize, setSize: changeBrushSize, opacity: brushOpacity, setOpacity: changeBrushOpacity, smooth: brushSmooth, setSmooth: changeBrushSmooth, brushKind, setBrushKind: changeBrushKind, sides: shapeSides, setSides: setShapeSides, colourOnly: colorOnly }}
              zoom={zoom} setZoom={setZoom} snapshot={snapshot} overlays={overlays}
              blank={<StartHub onPickSet={openSet} skip={!!pendingArt || !!uset} draft={pendingDraft} draftState={draftState} onRetryDraft={loadDraft} onDiscardDraft={discardPending} onHome={setHubHome} onRestore={restoreDraft} onExit={leaveStudio} trace={trace} setTrace={REF_PHOTO_TOOLS ? setTrace : undefined} onOpenModel={openModel} onPickGarment={pickMatch}
                renderPicker={(view, back) => <GarmentPicker key={view} tab={view} inline onExit={back} exitLabel={back === leaveStudio ? 'Back to dashboard' : 'Back to the ways to start'} cfg={cfg} pieceRole={uset?.active ?? (pendingArt && artScope ? (artScope === 'bottom' ? 'bottom' : 'top') : null)} onPickPhoto={pickPhoto}
                  onPick3D={(d, f) => { keep3DRef.current = true; pickPhoto(d, f); setHas3DLoaded(true); setViewMode('3d'); }}
                  onPickFamily={(fam, category, pick) => selectFamily(setCfg, fam, category, pick)}
                  onUpload={null} pendingArt={pendingArt} onCancelArt={() => { setPendingArt(null); setArtRefused(null); }} onSketchArt={REF_PHOTO_TOOLS ? sketchPending : null}
                  artRefused={artRefused} artChecking={artChecking}
                  artScope={artScope} onArtScope={uset ? null : setArtScope}/>}/>} setViewMode={setViewMode}
              viewOpen={viewOpen} setViewOpen={setViewOpen} setCompanion={setCompanion} showSet={showSet} setSnapOptions={setSnapOptions} trace={trace} clearSelection={clearSelection}/>)}/>

        {themesOpen && <ThemeDrawer cfg={cfg} uset={uset} onVariant={applyVariant} onApply={applyTheme} onApplyBoth={applyThemeBoth} onOpen={openTheme} onClose={() => setThemesOpen(false)}/>}

        <StudioHelp mode={help} setMode={setHelp} ready={!!cfg.garment && !locked && !initFailed && !showInspo && !showShowcase}/>

        {/* Click-away scrim behind whichever gallery is open (z-index sits under the galleries' 100). */}
        {(showInspo || showShowcase) && (
          <div aria-hidden="true" onClick={() => { setShowInspo(false); setShowShowcase(false); }}
            style={{ position:'absolute', inset:0, zIndex:'var(--cx-z-modal)', background:'var(--cx-scrim)' }}/>
        )}

        {/* ── GARMENT PICKER MODAL (Inspo / Change garment) ── */}
        <InspoGallery showInspo={showInspo} setShowInspo={toggleInspo} setCfg={setCfg} onPickPhoto={pickPhoto} onPairFamily={pairWith} tab={pickerTab} cfg={cfg} pieceRole={uset?.active ?? null}
          loadCanvasJSON={loadCanvasJSON} onOpen3D={() => { keep3DRef.current = true; setHas3DLoaded(true); setViewMode('3d'); }}
          onLoadArchived={d => setLock(lockFor(d))}/>

        <ConfirmDialog open={askRemove} title={pieceLeft ? `Remove the ${ROLE_LABEL[uset.active].toLowerCase()}?` : 'Remove this garment?'} confirmLabel="Remove"
          body={pieceLeft ? `${garmentLabel(pieceLeft.snap.garment)} stays as a single garment. Add a matching ${ROLE_LABEL[uset.active].toLowerCase()} before ordering: VFRB takes full sets only.`
            : 'This clears the garment, its layers, any attached reference photo and its unfinished draft. Saved designs and orders are not touched.'}
          onCancel={() => setAskRemove(false)} onConfirm={removeGarment}/>
        <ConfirmDialog open={warnAsk} title="Edit this saved design?"
          body="Changes replace your saved design when it saves. Continue to edit it?"
          confirmLabel="Edit design" onCancel={() => setWarnAsk(false)} onConfirm={confirmEdit}/>

        {/* ── SHOWCASE GALLERY OVERLAY ── */}
        <ShowcaseGallery showShowcase={showShowcase} setShowShowcase={toggleShowcase} setCfg={setCfg}/>

      </div>
    </>
  );
}