import { Component, Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flatPanelNote } from './studioAssets';
import { createPortal } from 'react-dom';
import { AnimatePresence } from 'framer-motion';
import { Minus, Plus, Scan, Maximize2, Minimize2, Expand, Shrink, Lightbulb, RotateCw, FlipHorizontal2, Palette } from 'lucide-react';
import { NavIcon } from '../../../components/ui/icons';
import { familyFor, cap3D } from './garmentCatalog';
import Capability3D from './Capability3D';
import { get3DCapabilities, hemNote3D, detailParts3D, explodableFor } from './garmentCapabilities';
import { LIGHT_PRESETS } from './lightRig';
import { BACKDROPS, useScene, setScene } from './sceneStore';
import { ZONE_LABEL } from './dsShared';
import { ENTRIES as GALLERY } from './designGallery';
import { hasWebGL } from './webglSupport';
import { hasBackView, assetFor } from './garmentAssets';
import { isDerived } from './derivedFamilies';
import { isCustom, CUSTOM_BADGE, CUSTOM_3D_NOTE } from './customGarment';
import { photoMaxScale, claimOpening } from './studioView';
import { darkStageFor } from './colorRules';
import StageOpening, { CutLine } from './StageOpening';
import { getGarmentPaths } from './garmentPaths';
import { panLimits, clampPan } from './snapGuides';
import { readGuidePrefs, guidePrefsKey, metricsPct } from './canvasGuides';
import { PinnedRulers, GuideLine } from './StageRulers';
import StudioTip from './StudioTip';
import SetView2D from './SetView2D';
import FloatingToolbar from './FloatingToolbar';
import GuidesMenu, { ViewToggles } from './GuidesMenu';
import { viewKey } from './railTools';
import ToolRail from './ToolRail';
import Navigator from './Navigator';
import { panToFrac } from './navigatorView';
import TraceLayer from './TraceLayer';
import { uses2DOnlyEffects } from './overlayTools';
import './studioSplit.css';
import useMedia from '../../../hooks/useMedia';

// Guides are remembered per user in this browser (the browser-wide key seeds a user's first visit); on a phone they start off.
const guidesKey = () => { try { return guidePrefsKey(JSON.parse(localStorage.getItem('vfrb_user') || '{}')?.user_id); } catch { return guidePrefsKey(null); } };
const readGuides = () => {
  const phone = typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  try { return readGuidePrefs(JSON.parse(localStorage.getItem(guidesKey()) || localStorage.getItem('ds_guides') || 'null'), phone); } catch { return readGuidePrefs(null, phone); }
};
const ZOOM_MIN = 0.6, ZOOM_MAX = 1.8;
const clampZoom = z => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, +z.toFixed(3)));

const Scene3D = lazy(() => import('../DesignStudio3D'));
const CALM = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; // the turntable never spins under reduced motion
// 2D <-> 3D: a 200 ms crossfade; the hidden pane goes invisible only after its fade so neither view ever blinks out.
const paneFade = on => ({ opacity: on ? 1 : 0, transition: CALM ? 'none' : on ? 'opacity .2s ease-out' : 'opacity .2s ease-out, visibility 0s linear .2s' });

// Fit the artboard so the garment fills ~72% of the visible stage (above any bottom sheet), never past the fit area between the lanes or its width.
// The artboard holds the garment with a margin: the garment's measured share of it (GARMENT_SHARE until the base has drawn) converts
// garment height to artboard height; MAX_FIT keeps the raster canvas crisp.
const STAGE_FILL = 0.72, GARMENT_SHARE = 0.9, MAX_FIT = 2, PHOTO_UPSCALE = 1.5; // low-res photos may show up to 1.5x native before they soften
function useFit(paneRef, wrapRef, garmentH = 0) {
  const [fit, setFit] = useState(1);
  useEffect(() => {
    const pane = paneRef.current, wrap = wrapRef.current;
    if (!pane || !wrap) return undefined;
    const stage = pane.closest('.ds-cv');
    const measure = () => {
      if (!wrap.offsetWidth || !wrap.offsetHeight) return;
      const w = window.innerWidth, gutter = w >= 1280 ? 48 : w >= 600 ? 16 : 0; // phones: the artboard's own margin is the gutter
      const stageH = stage ? stage.clientHeight - (parseFloat(getComputedStyle(stage).paddingBottom) || 0) : pane.clientHeight;
      const share = garmentH > 0 ? Math.min(1, garmentH / wrap.offsetHeight) : GARMENT_SHARE;
      const byH = Math.min(stageH * STAGE_FILL / share, pane.clientHeight) / wrap.offsetHeight;
      setFit(Math.max(0.3, Math.min(MAX_FIT, (pane.clientWidth - gutter) / wrap.offsetWidth, byH)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(pane);
    ro.observe(wrap);
    if (stage) ro.observe(stage);
    return () => ro.disconnect();
  }, [paneRef, wrapRef, garmentH]);
  return fit;
}

// Screen anchor of the selected object inside the pane, tracked every frame while selected (moves, scales and zooms included).
function useSelectionAnchor(selObj, canvasEl, paneRef) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (!selObj) { setAt(null); return undefined; }
    let raf = 0, last = '';
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const c = canvasEl.current, pane = paneRef.current;
      if (!c || !pane || !selObj.canvas || !c.offsetWidth) return;
      const act = selObj.canvas.getActiveObject() ?? selObj, n = selObj.canvas.getActiveObjects().length || 1; // a multi-selection anchors on its whole box
      const r = act.getBoundingRect(), cr = c.getBoundingClientRect(), pr = pane.getBoundingClientRect(), k = cr.width / c.offsetWidth;
      const next = { x: Math.round(cr.left - pr.left + (r.left + r.width / 2) * k), top: Math.round(cr.top - pr.top + r.top * k),
        bottom: Math.round(cr.top - pr.top + (r.top + r.height) * k), w: Math.round(pr.width), h: Math.round(pr.height), k: +k.toFixed(3), n };
      const key = `${next.x},${next.top},${next.bottom},${next.w},${next.h},${next.k},${n}`;
      if (key !== last) { last = key; setAt(next); }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [selObj, canvasEl, paneRef]);
  return at;
}

class ThreeEB extends Component {
  constructor(p) { super(p); this.state = { err: false, key: 0, fails: 0 }; }
  static getDerivedStateFromError() { return { err: true }; }
  componentDidCatch(e) { this.setState(s => ({ fails: s.fails + 1, load: /dynamically imported|Loading chunk|Importing a module/i.test(String(e?.message)) })); }
  retry = () => this.setState(s => ({ err: false, key: s.key + 1 }));
  render() {
    if (this.state.err) return (
      <div style={{ width:'100%',height:'100%',display:'flex',flexDirection:'column',
        alignItems:'center',justifyContent:'center',gap:12 }}>
        <NavIcon name="warning" size={32} color="var(--cx-stage-ink-2)"/>
        <p style={{ color:'var(--cx-stage-ink-2)',fontSize:13,textAlign:'center',
          padding:'0 24px',lineHeight:1.6 }}>
          {this.state.load ? 'The 3D preview could not load.' : 'The 3D preview is not available on this device right now.'}<br/>{this.state.load ? 'Check your connection and try again. Your design is safe in 2D.' : 'Your design is safe; switch to 2D to keep working.'}
        </p>
        <button onClick={() => (this.state.fails >= 2 ? window.location.reload() : this.retry())}
          className="ds-btn ds-btn--primary">
          {this.state.fails >= 2 ? 'Reload page' : 'Retry 3D'}
        </button>
      </div>
    );
    return <div key={this.state.key} style={{ width:'100%',height:'100%' }}>
      {this.props.children}
    </div>;
  }
}

export default function CanvasViewport({ panelArt = null,
  cfg, setCfg, canvasWrapRef, canvasEl, aiPulse, face, switchFace, initFailed,
  selObj, deleteSelected, duplicateSelected, alignSelected, spotsForSelected = null, placeAtSelected = null, arrangeSelected, arrangeLayer = null, mirrorSelected = null, toggleSelectedLock = null, toggleLayerVisibility = null, updateSelected = null, pushHistory = null, garmentRect = null, viewMode, has3DLoaded, onLogoFile, zoom, setZoom, snapshot, overlays,
  blank = null, setViewMode, viewOpen, setViewOpen, setCompanion = null, showSet = false, setSnapOptions = null, trace = null, clearSelection = null, onPickZone = null, rail = null, onUndo = null, fullRef = null,
}: any) {
  const paneRef = useRef(null);
  const [webglOk, setWebglOk] = useState(hasWebGL);
  const show3D = has3DLoaded && webglOk;
  // WebGL lost mid-session: back to 2D with a short notice, so the switch is never silent.
  const [lostNote, setLostNote] = useState(false);
  const on3DLost = () => { setWebglOk(false); setViewMode?.('2d'); setLostNote(true); };
  useEffect(() => { if (!lostNote) return undefined; const t = setTimeout(() => setLostNote(false), 8000); return () => clearTimeout(t); }, [lostNote]);
  // Exploded view, part picking and lighting presets: explodable models only.
  // A set shows in 3D only when both pieces have their own model; otherwise the active piece shows alone and the note says why.
  // A full set is 2D only (SetView2D). 3D always shows the one piece being edited, never a companion model.
  const canExplode = explodableFor(cfg);
  const { explode, lighting, backdrop, spin } = useScene(); // one source of truth shared with the Scene tab
  const nextBackdrop = () => setScene({ backdrop: (backdrop + 1) % BACKDROPS.length });
  useEffect(() => { setScene({ has3D: show3D, canExplode: show3D && canExplode, ...(show3D && canExplode ? null : { explode: false }) }); }, [show3D, canExplode]);
  const [picked, setPicked] = useState(null);
  const pickZone = useCallback(z => { setPicked(z); onPickZone?.(z); }, [onPickZone]);
  useEffect(() => { setScene({ explode: false }); setPicked(null); }, [cfg.garment, cfg.sleeve, cfg.fit]);
  const fit = useFit(paneRef, canvasWrapRef, garmentRect?.height ?? 0);
  const at = useSelectionAnchor(selObj, canvasEl, paneRef);
  // The artboard's real logical size, read from the Fabric canvas (photo bases and templates differ), not assumed.
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = canvasEl.current;
    if (!el) return undefined;
    const m = () => setCanvasSize(s => (s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }));
    m();
    const ro = new ResizeObserver(m);
    ro.observe(el);
    return () => ro.disconnect();
  }, [canvasEl, initFailed]);
  // A raster photo base is capped at PHOTO_UPSCALE x its native resolution: fit x zoom never exceeds it.
  const photo = cfg.garment ? assetFor(cfg.garment, cfg.sleeve, face, cfg.fit) : null;
  const cap = photoMaxScale(photo, canvasSize) * PHOTO_UPSCALE;
  const base = Math.min(fit, cap); // the fitted size, never above the photo's native resolution; zoom scales from here
  const scale = Math.min(zoom * base, cap); // canvas logical px -> screen px
  const atCap = zoom * base >= cap - 1e-6;
  useEffect(() => { setZoom(1); }, [cfg.garment, cfg.sleeve, cfg.fit, setZoom]); // a new garment starts at the fitted size
  // Guides (Grid, size, Rulers, Snap, Guides, Smart guides): per-user convenience, remembered in this browser.
  const [guides, setGuides] = useState(readGuides);
  useEffect(() => {
    setSnapOptions?.({ snap: guides.snap, gridPct: guides.size, smart: guides.smart, scale });
    try { localStorage.setItem(guidesKey(), JSON.stringify(guides)); } catch { /* storage blocked */ }
  }, [guides, scale, setSnapOptions]);
  // Shift+G grid, R rulers (2D only; never while typing).
  useEffect(() => {
    const key = (e) => {
      const a = document.activeElement, k = viewKey(e);
      if (!k || e.defaultPrevented || !cfg.garment || viewMode === '3d' || (a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable))) return;
      e.preventDefault();
      setGuides(g => ({ ...g, [k]: !g[k] }));
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [cfg.garment, viewMode]);
  const [stagePick, setStagePick] = useState(null); // null until the customer uses the Dark stage switch
  const dark = stagePick ?? darkStageFor(cfg.colors?.body);

  // ── Pan + pinned rulers ──
  // The wrapper is flex-centred in the pane's content box and transformed by translate(pan) scale(scale) about its centre, so
  // canvas (0, 0) lands at content centre + pan - size * scale / 2. Computed, not measured, so rulers never lag the canvas.
  const split = show3D && viewMode === 'split';
  const view3D = show3D && (viewMode === '3d' || split);
  const wideSplit = useMedia('(min-width:1280px)'); // side by side; below it the panes stack and rulers step aside
  const show2D = viewMode !== '3d' || !show3D;
  // The set view shows both pieces (2D only; 3D shows one piece at a time); rulers, guides and grid step aside while it is open.
  const set2D = showSet && !!setCompanion && viewMode !== '3d';
  const flat = cfg.garment && !photo && show2D && !set2D ? getGarmentPaths(cfg.garment, cfg.sleeve, face) : null;
  const [opening, setOpening] = useState(false);
  const endOpening = useCallback(() => setOpening(false), []);
  const canOpen = !!flat?.body;
  useEffect(() => {
    if (!canOpen) return;
    let store = null;
    try { store = window.sessionStorage; } catch { /* blocked storage: claimOpening keeps it in memory */ }
    if (claimOpening(store, window.matchMedia('(prefers-reduced-motion: reduce)').matches)) setOpening(true);
  }, [canOpen]);
  const rulersOn = guides.rulers && !!cfg.garment && show2D && !initFailed && !!garmentRect && !set2D && (!split || wideSplit);
  // Grid and guides are painted on the live 2D canvas only (canvasLayers.js), never in the saved JSON, exports or thumbnails.
  const stage2D = !!cfg.garment && show2D && !initFailed && !set2D;
  const gridOn = guides.grid && stage2D, guidesOn = guides.guides && stage2D;
  useEffect(() => { setSnapOptions?.({ showGrid: gridOn, guides: guidesOn }); }, [gridOn, guidesOn, setSnapOptions]);
  // Ruler guides: pulled out of a ruler, kept for this session only (never saved); they snap while the rulers are shown.
  const [rulerGuides, setRulerGuides] = useState([]);
  useEffect(() => { setSnapOptions?.({ rulerGuides: rulersOn ? rulerGuides : [] }); }, [rulersOn, rulerGuides, setSnapOptions]);
  const fitRef = useRef(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const panRef = useRef(pan);
  const limits = useRef({ x: 0, y: 0 });
  const prevScale = useRef(scale);
  const zoomNow = useRef(zoom); // the latest zoom for handlers and observers that must not re-subscribe on every zoom step
  zoomNow.current = zoom;
  const [view, setView] = useState(null);
  const applyPan = useCallback(p => { panRef.current = p; setPan(p); }, []);
  const measure = useCallback(() => {
    const pane = paneRef.current;
    if (!pane || !canvasSize.w) return;
    const cs = getComputedStyle(pane), padL = parseFloat(cs.paddingLeft) || 0, padT = parseFloat(cs.paddingTop) || 0;
    const viewW = pane.clientWidth - padL - (parseFloat(cs.paddingRight) || 0), viewH = pane.clientHeight - padT - (parseFloat(cs.paddingBottom) || 0);
    limits.current = panLimits({ w: canvasSize.w, h: canvasSize.h, scale, viewW, viewH });
    // Zooming keeps the point at the viewport centre where it was, then the pan is clamped to the new limits.
    const k = prevScale.current > 0 ? scale / prevScale.current : 1;
    prevScale.current = scale;
    const p = clampPan({ x: panRef.current.x * k, y: panRef.current.y * k }, limits.current);
    if (p.x !== panRef.current.x || p.y !== panRef.current.y) applyPan(p);
    const next = { ox: padL + viewW / 2 + p.x - canvasSize.w * scale / 2, oy: padT + viewH / 2 + p.y - canvasSize.h * scale / 2, s: scale,
      pw: pane.clientWidth, ph: pane.clientHeight, canPan: limits.current.x > 0 || limits.current.y > 0 };
    setView(v => (v && Object.keys(next).every(key => v[key] === next[key]) ? v : next));
  }, [canvasSize, scale, applyPan]);
  useLayoutEffect(() => { measure(); }, [measure, pan, rulersOn, selObj]);
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return undefined;
    // At the fitted zoom the garment is meant to sit centred, so a stale pan offset (the pane changed size, a tool panel opened) is dropped.
    // Above the fitted zoom the customer's own zoom and position are kept; zoom itself is never touched here.
    const ro = new ResizeObserver(() => {
      if (zoomNow.current <= 1 && (panRef.current.x !== 0 || panRef.current.y !== 0)) applyPan({ x: 0, y: 0 });
      measure();
    });
    ro.observe(pane);
    return () => ro.disconnect();
  }, [measure, applyPan]);
  // Zooming back out to the fitted size recentres, so the garment is never left shifted at the zoom that is meant to show all of it.
  const prevZoom = useRef(zoom);
  useEffect(() => {
    if (prevZoom.current > 1 && zoom <= 1 && (panRef.current.x !== 0 || panRef.current.y !== 0)) applyPan({ x: 0, y: 0 });
    prevZoom.current = zoom;
  }, [zoom, applyPan]);
  const canPan = !!view?.canPan && show2D;
  // The Navigator renders here (it needs the stage's pan and zoom) but shows in the Pieces column's slot (desktop only).
  const [toolSlot, setToolSlot] = useState(null);
  const [desk, setDesk] = useState(() => window.matchMedia('(min-width:1024px)').matches);
  useEffect(() => { const m = window.matchMedia('(min-width:1024px)'), f = () => setDesk(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  useEffect(() => { const el = document.getElementById('ds-tool-slot'); if (el !== toolSlot) setToolSlot(el); });
  const [navSlot, setNavSlot] = useState(null);
  useEffect(() => { const el = document.getElementById('ds-navigator-slot'); if (el !== navSlot) setNavSlot(el); });

  // Scroll / trackpad pans; Ctrl+wheel (and trackpad pinch, which arrives as Ctrl+wheel) zooms.
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return undefined;
    const onWheel = (e) => {
      if (!cfg.garment) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? pane.clientHeight : 1;
      if (e.ctrlKey) { e.preventDefault(); setZoom(z => clampZoom(z * Math.exp(-e.deltaY * unit * 0.002))); return; }
      const sideways = e.shiftKey && !e.deltaX;
      const p = clampPan({ x: panRef.current.x - (sideways ? e.deltaY : e.deltaX) * unit, y: panRef.current.y - (sideways ? 0 : e.deltaY) * unit }, limits.current);
      if (p.x === panRef.current.x && p.y === panRef.current.y) return; // nothing to scroll: leave the event alone
      e.preventDefault();
      applyPan(p);
    };
    pane.addEventListener('wheel', onWheel, { passive: false });
    return () => pane.removeEventListener('wheel', onWheel);
  }, [cfg.garment, setZoom, applyPan]);

  // Drag to pan: the empty stage, the middle button anywhere, or anywhere while the Pan tool or Space is held.
  const [hand, setHand] = useState(false);
  const [space, setSpace] = useState(false);
  useEffect(() => { if (!canPan) setHand(false); }, [canPan]);
  useEffect(() => {
    if (!canPan) return undefined;
    // A button keeps Space only when it was reached by keyboard; one focused by a click or tap still lets Space pan.
    let keyboardFocus = !!document.activeElement?.matches?.(':focus-visible');
    const pointer = () => { keyboardFocus = false; };
    const typing = () => {
      const a = document.activeElement;
      if (!a) return false;
      if (a.tagName === 'BUTTON') return keyboardFocus;
      return /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable;
    };
    const down = (e) => {
      if (e.key === 'Tab') keyboardFocus = true;
      // preventDefault also stops a click-focused button from firing on Space
      if (e.code === 'Space' && !typing()) { e.preventDefault(); if (!e.repeat) setSpace(true); }
    };
    const up = (e) => { if (e.code === 'Space') { if (!typing()) e.preventDefault(); setSpace(false); } };
    const blur = () => setSpace(false);
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', blur);
    window.addEventListener('pointerdown', pointer, true);
    return () => {
      window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur);
      window.removeEventListener('pointerdown', pointer, true); setSpace(false);
    };
  }, [canPan]);
  const drag = useRef(null);
  const startPan = (e) => {
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, p: panRef.current };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    e.preventDefault(); e.stopPropagation();
  };
  const movePan = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    applyPan(clampPan({ x: d.p.x + e.clientX - d.x, y: d.p.y + e.clientY - d.y }, limits.current));
  };
  const endPan = (e) => { if (drag.current?.id === e.pointerId) drag.current = null; };
  // Touch: two fingers pinch to zoom and drag to pan together; a quick two-finger tap undoes. The pan limits are re-applied by
  // measure() at the new scale. Double-tap (or double-click) the empty stage: Fit, or zoom in when already fitted.
  const fingers = useRef(new Map()), pinch = useRef(null), lastTap = useRef(null);
  const pts = () => [...fingers.current.values()];
  const dist = () => { const [a, b] = pts(); return Math.hypot(a.x - b.x, a.y - b.y); };
  const mid = () => { const [a, b] = pts(); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  // A short confirmation on the stage for a gesture that has no button (undo, fit), read out politely.
  const [gesture, setGesture] = useState(null);
  const gestureTimer = useRef(null);
  const flash = (text) => { setGesture(text); clearTimeout(gestureTimer.current); gestureTimer.current = setTimeout(() => setGesture(null), 900); };
  useEffect(() => () => clearTimeout(gestureTimer.current), []);
  const onPaneDownCapture = (e) => {
    if (e.pointerType === 'touch' && cfg.garment && show2D) {
      fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.current.size === 2) { const d = dist(); pinch.current = { d, dNow: d, z: zoomNow.current, m: mid(), moved: 0, t: performance.now() }; e.stopPropagation(); e.preventDefault(); return; }
    }
    if (e.button === 0 && e.target === paneRef.current && cfg.garment && show2D) {
      const now = performance.now(), l = lastTap.current;
      if (l && now - l.t < 320 && Math.hypot(e.clientX - l.x, e.clientY - l.y) < 24) {
        lastTap.current = null;
        if (zoomNow.current === 1) { setZoom(ZOOM_MAX); flash(`Zoomed in`); } else { fitView(); flash('Fit'); }
        return;
      }
      lastTap.current = { t: now, x: e.clientX, y: e.clientY };
    }
    if (e.button === 0 && e.target === paneRef.current && !hand && !space) clearSelection?.(); // the empty stage, outside the artboard
    if (!canPan) return;
    if (e.button === 1 || (e.button === 0 && e.target === paneRef.current)) startPan(e); // stopPropagation keeps Fabric out of it
  };
  const onPaneMoveCapture = (e) => {
    if (!fingers.current.has(e.pointerId)) return;
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && fingers.current.size === 2) {
      e.stopPropagation();
      const p = pinch.current, m = mid(), d = dist();
      p.moved += Math.hypot(m.x - p.m.x, m.y - p.m.y);
      p.dNow = d;
      applyPan(clampPan({ x: panRef.current.x + m.x - p.m.x, y: panRef.current.y + m.y - p.m.y }, limits.current));
      p.m = m;
      setZoom(clampZoom(p.z * d / (p.d || 1)));
    }
  };
  const onPaneUpCapture = (e) => {
    const p = pinch.current;
    if (p && fingers.current.size === 2 && fingers.current.has(e.pointerId)) {
      pinch.current = null;
      // Both fingers down and up within a moment, barely moving: a two-finger tap, which undoes (the tiny zoom it caused is put back).
      if (onUndo && performance.now() - p.t < 260 && p.moved < 12 && Math.abs(p.dNow - p.d) < 12) { setZoom(p.z); onUndo(); flash('Undone'); }
    }
    fingers.current.delete(e.pointerId);
    if (fingers.current.size < 2) pinch.current = null;
  };
  // Fit: back to the fitted size, centred (Ctrl+0 or the zoom readout).
  // Fit reads as pressed only while the design really sits at the fitted size and position.
  const fitted = zoom === 1 && pan.x === 0 && pan.y === 0;
  const fitView = useCallback(() => { setZoom(1); applyPan({ x: 0, y: 0 }); }, [setZoom, applyPan]);

  // Fullscreen: the whole Studio (stage, its toolbars and the panel) through the browser Fullscreen API. Where that API is missing or
  // the request is refused (iPhone Safari, an embedded view), an app-level expanded stage instead: the top bar and the sheet step aside
  // and the canvas takes the screen. Leaving restores the zoom and pan the customer had; the design and selection are untouched.
  const [full, setFull] = useState(null); // null | 'native' | 'app'
  const before = useRef(null);
  const studioRoot = useCallback(() => paneRef.current?.closest('.ds') ?? null, []);
  const restoreView = useCallback(() => {
    const b = before.current;
    before.current = null;
    if (!b) return;
    setZoom(b.zoom);
    // After the layout has settled at its old size (the fit is re-measured first), put the pan back.
    requestAnimationFrame(() => requestAnimationFrame(() => applyPan(clampPan(b.pan, limits.current))));
  }, [setZoom, applyPan]);
  const toggleFull = useCallback(async () => {
    if (full) {
      if (full === 'native' && document.fullscreenElement) { await document.exitFullscreen?.().catch(() => {}); return; } // fullscreenchange restores
      setFull(null); restoreView(); return;
    }
    before.current = { zoom, pan: panRef.current };
    const el = studioRoot();
    if (el?.requestFullscreen && document.fullscreenEnabled) {
      try { await el.requestFullscreen({ navigationUI: 'hide' }); setFull('native'); return; } catch { /* refused: fall back below */ }
    }
    setFull('app');
  }, [full, zoom, studioRoot, restoreView]);
  useEffect(() => {
    const on = () => { if (!document.fullscreenElement) setFull(f => { if (f === 'native') { restoreView(); return null; } return f; }); };
    document.addEventListener('fullscreenchange', on);
    return () => document.removeEventListener('fullscreenchange', on);
  }, [restoreView]);
  useEffect(() => {
    const el = studioRoot();
    if (!el) return undefined;
    if (full) el.dataset.expanded = full; else delete el.dataset.expanded;
    if (full !== 'app') return undefined;
    const key = (e) => { if (e.key === 'Escape') { setFull(null); restoreView(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [full, studioRoot, restoreView]);
  useEffect(() => () => { delete studioRoot()?.dataset.expanded; }, [studioRoot]);
  useEffect(() => { if (fullRef) fullRef.current = toggleFull; }, [fullRef, toggleFull]); // phones: Full screen sits in the top bar's ⋯ menu
  useEffect(() => {
    if (!cfg.garment || !show2D) return undefined;
    const key = (e) => { if ((e.ctrlKey || e.metaKey) && (e.key === '0' || e.code === 'Digit0' || e.code === 'Numpad0')) { e.preventDefault(); fitView(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [cfg.garment, show2D, fitView]);

  // Cross-fade on the artboard when the face or the garment changes. The <canvas> itself never remounts (Fabric owns it),
  // so this is an opacity dip on the existing wrapper (CSS, --cx-dur-2) while the new face or garment draws.
  const [faceFading, setFaceFading] = useState(false);
  const backOk = hasBackView(cfg.garment, cfg.sleeve, cfg.fit);
  useEffect(() => { if (!backOk && face === 'back') switchFace('front'); }, [backOk, face, switchFace]);
  const firstFace = useRef(true);
  useEffect(() => {
    if (firstFace.current) { firstFace.current = false; return undefined; }
    setFaceFading(true);
    const t = setTimeout(() => setFaceFading(false), 200);
    return () => clearTimeout(t);
  }, [face, cfg.garment, cfg.sleeve, cfg.fit]);

  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) onLogoFile(f);
  };

  const ctrl = (label, icon, onClick, extra = {}) => (
    <button type="button" className="ds-ctrl" onClick={onClick} {...extra}>{icon}<span>{label}</span></button>
  );


  const status = isCustom(cfg.garment) ? { label: CUSTOM_BADGE, title: CUSTOM_3D_NOTE }
    : photo ? { label: 'Photo', title: 'A recoloured photo of the real garment' }
    : isDerived(cfg.garment) ? { label: 'Derived', title: 'Outline and shading traced from the 3D model of a VFRB reference photo; pending VFRB confirmation' }
    : { label: 'Sketch', title: 'A flat VFRB template drawing; no photo base exists for this garment, sleeve and fit' };

  // 3D honesty notes, said in the top lane (never over the model).
  const modeNote = flatPanelNote(cfg as any, overlays as any);
  const notes3DOnly = view3D ? [
    !webglOk && { id: 'nogl', text: '3D preview is not available on this device. Showing the 2D design.' },
    show3D && setCompanion && { id: 'set3d', text: `3D shows ${cfg.garment} only, one piece at a time. Use Preview the set in 2D to see both pieces together.` },
    show3D && canExplode && picked && { id: 'zone', text: `Selected in the editor: ${ZONE_LABEL[picked] ?? picked}` },
    ...(show3D && cfg.garment ? (() => {
      const status = familyFor(cfg.garment)?.status3D;
      const approx = GALLERY.find(d => d.id === cfg.inspirationId)?.familyApprox3D;
      // The plain "approx." status is the chip under the 2D | 3D toggle (TopBar.jsx); only the stand-in model note stays here.
      const label = status === 'none' ? null : approx ? `3D shows the generic ${cfg.garment} model, not the photo` : null;
      const c3 = get3DCapabilities(cfg.garment, cfg.fit, cfg.sleeve);
      const hem = hemNote3D(c3);
      const placed = [...(overlays?.front ?? []), ...(overlays?.back ?? [])];
      return [label && { id: 'approx', text: label, warn: true }, hem && { id: 'hem', text: hem, warn: true },
        placed.some(o => o?.__pocket) && { id: 'pockets', text: 'Pockets are shown in 2D only' },
        uses2DOnlyEffects(placed, cfg.patterns) && { id: 'fx2d', text: 'Some effects appear in 2D only' },
        placed.some(o => o && !o.__pocket) && c3.supported && !(c3.logo && c3.text) && { id: 'decals', text: 'Logos and text show in 2D and in the order only; this 3D model has no verified print area' },
        Object.keys(cfg.details ?? {}).length > 0 && { id: 'details', text: detailParts3D(cfg.garment, cfg.sleeve, cfg.fit) ? 'Button and closure colours are shown in 2D only' : 'Pocket, button and closure changes are shown in 2D only' }];
    })() : []),
  ].filter(Boolean) : lostNote ? [{ id: 'gllost', text: '3D stopped working on this device. Showing the 2D design.', warn: true }] : [];
  const notes3D = modeNote ? [{ id: 'mode', text: modeNote }, ...notes3DOnly] : notes3DOnly;

  return (
    <div className="ds-cv" role="main" data-stage={dark && cfg.garment ? 'dark' : undefined} data-rulers={rulersOn ? '1' : undefined} data-first={!cfg.garment ? '1' : undefined}
      onDragOver={e=>e.preventDefault()}
      onDrop={onDrop}>

      {/* Lane contract: guides, the stage light and 3D notes sit in the top lane and stage controls in the bottom lane; the garment
          is fitted into the area between them, so nothing on the stage overlays it (only the selection toolbar, inside that area). */}
      {cfg.garment && (
        <div className="ds-lane ds-lane-top" data-notes={notes3D.length ? '1' : undefined}>
          {!initFailed && <GuidesMenu guides={guides} setGuides={setGuides} showGuides={show2D} base={show2D ? status : null} dark={dark} setDark={setStagePick}
            open={viewOpen} onOpenChange={setViewOpen}/>}
          {show2D && !initFailed && !set2D && <ViewToggles guides={guides} setGuides={setGuides}/>}
          {show2D && rail && !initFailed && (() => {
            const tools = <ToolRail rail={rail} readOnly={set2D} hand={hand} setHand={setHand} canPan={canPan} zoomBy={f => setZoom(z => clampZoom(z * f))}/>;
            return desk && toolSlot ? createPortal(tools, toolSlot) : tools;
          })()}
          <Capability3D short kind={cap3D(cfg)} className="ds-lane-cap"/>
          {notes3D.map(n => <div key={n.id} role="status" className="ds-stage-note" data-tone={n.warn ? 'warn' : undefined}>{n.text}</div>)}
        </div>
      )}

      <div ref={fitRef} className="ds-stage-fit" data-split={split ? '1' : undefined}>
        {gesture && <div className="ds-gesture" role="status">{gesture}</div>}
        {/* Skeleton until the garment base has drawn, so the stage is never blank while a photo or template loads. */}
        {show2D && cfg.garment && !garmentRect && !initFailed && <div className="ds-ref3d-skel" role="status"><span aria-hidden="true"/>Loading your design…</div>}
        {/* Set view: both pieces on one scale (2D). */}
        {set2D && <SetView2D top={setCompanion.role === 'top' ? setCompanion.cfg : { ...cfg, panelArt, frontOverlays: setCompanion.activeFaces?.front, backOverlays: setCompanion.activeFaces?.back }} bottom={setCompanion.role === 'top' ? { ...cfg, panelArt, frontOverlays: setCompanion.activeFaces?.front, backOverlays: setCompanion.activeFaces?.back } : setCompanion.cfg}/>}
        {/* Both panes stay mounted and only toggle visibility, so Fabric and WebGL keep their state; show2D also covers
            viewMode==='3d' before the 3D pane exists, so the workspace is never blank. Rulers are pinned outside the scaled wrapper. */}
        <StudioTip/>
        {rulersOn && view && <PinnedRulers view={view} g={garmentRect} fitRef={fitRef} gridPct={gridOn ? guides.size : 0} sel={metricsPct(selObj, garmentRect)} onGuide={gd => setRulerGuides(l => [...l.filter(x => !(x.axis === gd.axis && x.pct === gd.pct)), gd])}/>}
        {rulersOn && view && rulerGuides.map(gd => <GuideLine key={gd.axis + gd.pct} guide={gd} view={view} g={garmentRect} onRemove={() => setRulerGuides(l => l.filter(x => x !== gd))}/>)}
        <div ref={paneRef} className="ds-pane ds-pane--2d" data-pan={canPan ? '1' : undefined} data-sel={selObj ? '1' : undefined} data-garment={cfg.garment && show2D ? '1' : undefined}
          onPointerDownCapture={onPaneDownCapture} onPointerMoveCapture={onPaneMoveCapture} onPointerUpCapture={onPaneUpCapture} onPointerCancelCapture={onPaneUpCapture}
          onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan} style={{
            display:'flex', alignItems:'center', justifyContent:'center',
            visibility: show2D ? 'visible' : 'hidden',
            pointerEvents: show2D ? 'auto' : 'none',
            zIndex: show2D ? 1 : 0, ...paneFade(show2D),
          }}>
          {/* Pan tool / Space held: a layer over the artboard takes the drag so Fabric never starts a selection or a move. */}
          {canPan && (hand || space) && (
            <div className="ds-pan-layer" aria-hidden="true" onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan} onPointerCancel={endPan}/>
          )}
          {/* No transform transition: rulers are computed from the same zoom and pan, so an animated canvas would drift from them. */}
          <div ref={canvasWrapRef} className="ds-artboard" data-opening={opening ? '1' : undefined} data-fading={faceFading ? '1' : undefined} data-empty={!cfg.garment ? '1' : undefined} style={{
              position:'relative', transform:`translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            }}>
            {initFailed ? (
              // A failed 2D init (e.g. a stale cached 'fabric' chunk) is never silent: say so and offer a reload.
              <div style={{ width:320,height:320,display:'flex',flexDirection:'column',
                alignItems:'center',justifyContent:'center',gap:12,textAlign:'center',padding:24 }}>
                <NavIcon name="warning" size={32} color="var(--cx-stage-ink-2)"/>
                <p style={{ color:'var(--cx-stage-ink-2)',fontSize:13,lineHeight:1.6 }}>
                  The design canvas failed to load.<br/>This is usually a stale cached
                  version, and reloading the page fixes it.
                </p>
                <button type="button" onClick={()=>window.location.reload()} className="ds-btn ds-btn--primary">Reload</button>
              </div>
            ) : (
              <>
                {/* Always mounted: Fabric moves the <canvas> into its own wrapper, so React must never insert a sibling before it later. */}
                <div className="ds-trace-slot" aria-hidden="true">{cfg.garment && <TraceLayer trace={trace} face={face} w={canvasSize.w} h={canvasSize.h}/>}{flat?.body && <CutLine paths={flat}/>}</div>
                <canvas ref={canvasEl} role="img" aria-label="Your garment design. Use the Layers list to select items with the keyboard." style={{ display:'block' }}/>
                {opening && flat?.body && <StageOpening paths={flat} colors={cfg.colors} onEnd={endOpening}/>}
                {aiPulse && <div className="ai-pulse"/>}
                {cfg.garment && <div className="ds-stage-floor" aria-hidden="true"/>}
              </>
            )}
          </div>

          {/* First run: the gallery takes the stage. It lives outside the zoom-scaled wrapper so its text stays readable. */}
          {!cfg.garment && !initFailed && blank}

          {split && <span className="ds-pane-tag" aria-hidden="true">Edit · 2D</span>}
          <AnimatePresence>
            {selObj && at && show2D && cfg.garment && <FloatingToolbar key="ftb" selObj={selObj} at={at} duplicateSelected={duplicateSelected} deleteSelected={deleteSelected}
              alignSelected={alignSelected} spotsForSelected={spotsForSelected} placeAtSelected={placeAtSelected} arrangeSelected={arrangeSelected}
              arrangeLayer={arrangeLayer} mirrorSelected={mirrorSelected} toggleSelectedLock={toggleSelectedLock} toggleLayerVisibility={toggleLayerVisibility} garmentRect={garmentRect} updateSelected={updateSelected} pushHistory={pushHistory}/>}
          </AnimatePresence>
        </div>

        {show3D && (
          <div className="ds-pane ds-pane--3d" style={{
              visibility: view3D ? 'visible' : 'hidden',
              pointerEvents: view3D ? 'auto' : 'none',
              zIndex: view3D ? 1 : 0, ...paneFade(view3D),
              ...(BACKDROPS[backdrop].bg ? { background: BACKDROPS[backdrop].bg } : null),
            }}>
            <ThreeEB>
              <Suspense fallback={<div className="ds-ref3d-skel" role="status"><span aria-hidden="true"/>Loading the 3D preview…</div>}>
                <Scene3D cfg={cfg} overlayDataUrl={snapshot} overlays={overlays} onContextLost={on3DLost}
                  exploded={canExplode && explode} lighting={canExplode ? lighting : 'studio'} onPickZone={canExplode ? pickZone : null} turntable={spin}/>
              </Suspense>
            </ThreeEB>
            {split && <span className="ds-pane-tag">3D preview, approximate</span>}
            {!cfg.garment && (
              <p className="ds-stage-text" style={{ position:'absolute', top:'46%', left:0, right:0, textAlign:'center', pointerEvents:'none' }}>
                Pick a garment to see it in 3D.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom lane: one bar of at most five labelled controls, then the zoom level and hints on their own row (never inside the bar) */}
      {cfg.garment && (
        <div className="ds-lane ds-lane-bottom" data-split={split ? '1' : undefined}>
          <Capability3D short kind={cap3D(cfg)} className="ds-stage-badge"/>
          <div className="ds-ctrlbar" role="toolbar" aria-label="Stage controls" data-view-only>
            {show2D && (<>
              {ctrl('Zoom out', <Minus size={16} aria-hidden="true"/>, () => setZoom(z => Math.max(ZOOM_MIN, +(z - 0.15).toFixed(2))))}
              {ctrl('Zoom in', <Plus size={16} aria-hidden="true"/>, () => setZoom(z => Math.min(ZOOM_MAX, +(z + 0.15).toFixed(2))),
                { disabled: atCap, title: atCap ? 'Full photo resolution: zooming further would blur it' : undefined })}
              {ctrl('Fit', <Scan size={15} aria-hidden="true"/>, fitView, { 'aria-pressed': fitted, title: 'Fit to the stage (Ctrl+0)' })}
              {ctrl('Back view', <FlipHorizontal2 size={16} aria-hidden="true"/>, () => switchFace(face === 'back' ? 'front' : 'back'),
                { 'aria-pressed': face === 'back', disabled: face !== 'back' && !backOk, title: !backOk ? 'No back photo for this garment yet' : undefined, 'data-act': 'back' })}
            </>)}
            {split && <span className="ds-ctrl-sep" aria-hidden="true"/>}
            {view3D && (<>
              {ctrl(spin ? 'Stop turning' : 'Turntable', <RotateCw size={16} aria-hidden="true"/>, () => setScene({ spin: !spin }),
                { 'data-pane': '3d', 'aria-pressed': spin, disabled: CALM, title: CALM ? 'Off while your device asks for reduced motion; drag to rotate' : undefined })}
              {canExplode && ctrl(explode ? 'Assemble' : 'Explode', explode ? <Shrink size={16} aria-hidden="true"/> : <Expand size={16} aria-hidden="true"/>, () => setScene({ explode: !explode }),
                { 'data-pane': '3d', 'aria-pressed': explode, title: explode ? 'Put the parts back together' : 'Pull the collar, sleeves and pockets apart' })}
              {ctrl(`Backdrop: ${BACKDROPS[backdrop].label}`, <Palette size={16} aria-hidden="true"/>, nextBackdrop,
                { 'data-pane': '3d', title: 'Change the 3D backdrop (the design and exports are not affected)' })}
              {canExplode && ctrl(LIGHT_PRESETS[lighting].label, <Lightbulb size={16} aria-hidden="true"/>, () => setScene({ lighting: lighting === 'studio' ? 'daylight' : 'studio' }),
                { 'data-pane': '3d', title: 'Switch the 3D lighting (colours stay calibrated in both)' })}
            </>)}
            {ctrl(full ? 'Exit full screen' : 'Full screen', full ? <Minimize2 size={16} aria-hidden="true"/> : <Maximize2 size={16} aria-hidden="true"/>, toggleFull,
              { 'aria-pressed': !!full, title: full ? 'Exit full screen (Esc)' : 'The design takes the whole screen', 'data-act': 'full' })}
          </div>
          <p className="ds-stage-hint" role="status">
            {show2D && <><output aria-label="Zoom level" title={photo ? 'A photo base never goes above its full resolution' : undefined}>{Math.round(scale * 100)}%</output>{!split && <span>Tap a part to colour it</span>}</>}
            {split && <span>Edit in 2D, drag the 3D view to rotate</span>}
            {view3D && !split && <span>{canExplode ? 'Drag to rotate, tap a part to select it' : 'Drag to rotate, pinch or scroll to zoom'}</span>}
            {rulersOn && <span className="ds-stage-scale">Rulers are template units, not cm</span>}
          </p>
        </div>
      )}
      {navSlot && stage2D && view && canvasSize.w > 0 && createPortal(
        <Navigator source={canvasEl} size={canvasSize} view={view} zoom={zoom} shown={Math.round(scale * 100)} min={ZOOM_MIN} max={ZOOM_MAX}
          setZoom={z => setZoom(typeof z === 'function' ? p => clampZoom(z(p)) : clampZoom(z))} onFit={fitView} fitted={fitted}
          onPanTo={(fx, fy) => applyPan(clampPan(panToFrac(fx, fy, canvasSize, scale), limits.current))}/>, navSlot)}
    </div>
  );
}
