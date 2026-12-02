// src/pages/customer/DesignStudio3D.jsx
// BUG 3 FIX — replaced all BoxGeometry with CylinderGeometry per master prompt spec
// FF-1 FIX — removed Environment preset="studio" (fetches CDN HDR → crashes WebGL offline)
//             replaced with hemisphereLight + pointLight (no network calls)
//
// Master prompt geometry spec (locked):
//   Body:    CylinderGeometry(0.35, 0.40, 1.1, 16)  — tapered shirt
//   Sleeves: CylinderGeometry(0.12, 0.14, 0.5, 12)  rotated at shoulders
//   Collar:  TorusGeometry(0.18, 0.04, 8, 16)        at neck
//   Pocket:  PlaneGeometry(0.12, 0.10)               offset on body
//   Cuffs:   CylinderGeometry(0.13, 0.13, 0.04, 12)  at sleeve ends
//   Hem:     CylinderGeometry(0.40, 0.40, 0.04, 16)  at bottom
//   Pants:   two CylinderGeometry legs + TorusGeometry waistband
//
// Lazy-loaded from DesignStudio.jsx:
//   const Scene3D = lazy(() => import('./DesignStudio3D'))

import { useRef, useMemo, useState, useEffect, useLayoutEffect, useCallback, Suspense } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { resolveTarget } from './design-studio/garmentCatalog';
import { OrbitControls, ContactShadows, Float, Bounds, useBounds, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { realLength, SET_OVERLAP } from './design-studio/setScale';
import { LIGHT_PRESETS } from './design-studio/lightRig';
import { scannedEntryFor, patternsFor3D } from './design-studio/garmentMeshManifest';
import ScannedGarmentMesh from './design-studio/ScannedGarmentMesh';
import BakedWithArt from './design-studio/BakedWithArt';
import { bakedAssetForDesign } from './design-studio/studioAssets';
import GarmentMeshErrorBoundary from './design-studio/GarmentMeshErrorBoundary';
import ModelNotice, { type ModelProblem } from './design-studio/ModelNotice';
import { modelUrl } from '../../lib/modelUrl';

// Touch devices render at most 1.5x; retina laptops keep 2x.
const DPR = window.matchMedia('(pointer: coarse)').matches ? [1, 1.5] : [1, 2];

// ── Garment selector — picks the right mesh ───────────────────────────────────
function GarmentMesh({ cfg, overlays, exploded = false, onPickZone = null, onMeshReady = null, onModelError = null, attempt = 0 }: any) {
  const gt = cfg.garmentType ?? cfg.garment;
  if (!gt) return null; // nothing chosen yet: render no garment
  const colors = cfg.colors ?? {};
  const fit = cfg.fit ?? cfg.gender;
  const scanned = scannedEntryFor(String(gt).toLowerCase(), cfg.sleeve, fit);
  const scannedUrl = scanned ? modelUrl(scanned.models[String(fit ?? '').toLowerCase()] ?? Object.values(scanned.models)[0]) : null;
  const report = (url: string, kind: ModelProblem['kind']) => (failed: boolean) => onModelError?.({ url, kind, garment: gt }, failed);
  // A model that cannot load draws nothing: no generic or code-built shape ever stands in for a garment.
  const scannedMesh = scanned ? (
    <GarmentMeshErrorBoundary key={`${scannedUrl}-${attempt}`} onFail={report(scannedUrl, 'missing')}>
      <ScannedGarmentMesh manifest={scanned} colors={colors} patterns={patternsFor3D(scanned, cfg.patterns, { photoBase: !!resolveTarget(cfg.garment ?? cfg.garmentType, cfg.sleeve, fit)?.photo })} patternParams={cfg.patternParams} fit={fit} garment={cfg.garment} sleeve={cfg.sleeve} overlays={overlays} details={cfg.details}
        exploded={exploded} onPickZone={onPickZone}/>
    </GarmentMeshErrorBoundary>
  ) : null;
  // Tier 'uv-baked' (studioAssets.ts): a failed manifest or GLB load falls back to the approved scanned model, and the viewer says so.
  const baked = bakedAssetForDesign({ ...cfg, garment: cfg.garment ?? cfg.garmentType, fit }, overlays);
  if (baked) return (
    <GarmentMeshErrorBoundary key={`${baked.id}-${baked.version}-${attempt}`} fallback={scannedMesh} onFail={report(modelUrl(baked.glb), scanned ? 'substitute' : 'missing')}>
      <BakedWithArt asset={baked} colors={colors} details={cfg.details} art={cfg.panelArt ?? null} look={cfg.fabricLook} onPickZone={onPickZone}
        onReady={() => onMeshReady?.(baked.id)}/>
    </GarmentMeshErrorBoundary>
  );
  // No model for this exact selection: render nothing rather than a generic or different garment (the UI keeps the design in 2D).
  return scannedMesh;
}


// Uniform set preview: the top and the bottom each render their OWN model with their own colours (two separate pieces, never a
// fused set model). After both have loaded, each piece is scaled so its model height matches its real length (setScale.js, the
// same scale as the 2D set view; each model's own transform only frames it alone), the bottom's waist is tucked SET_OVERLAP under
// the top's hem, and the pair is scaled to the height of one garment so the existing camera frames it.
function SetStack({ top, bottom, topOverlays = null, bottomOverlays = null, meshes = '', onMeshReady = null, onModelError = null, attempt = 0 }: any) {
  const group = useRef(), topRef = useRef(), botRef = useRef();
  const key = [top.garment, top.sleeve, top.fit, JSON.stringify(top.custom ?? null), bottom.garment, bottom.sleeve, bottom.fit, JSON.stringify(bottom.custom ?? null), meshes].join('|');
  useLayoutEffect(() => {
    const fitSet = () => {
    const g = group.current, t = topRef.current, b = botRef.current;
    if (!g || !t || !b) return;
    g.scale.setScalar(1); g.position.set(0, 0, 0); t.scale.setScalar(1); b.scale.setScalar(1); b.position.set(0, 0, 0); g.updateMatrixWorld(true);
    const h0 = o => { const x = new THREE.Box3().setFromObject(o); return x.isEmpty() ? 0 : x.max.y - x.min.y; };
    const lt = realLength(top.garment, top.sleeve, top.custom)?.cm, lb = realLength(bottom.garment, bottom.sleeve, bottom.custom)?.cm;
    const ht = h0(t), hb = h0(b);
    if (!ht || !hb) return;
    if (lt && lb) { const unit = ht / lt; b.scale.setScalar((lb * unit) / hb); g.updateMatrixWorld(true); } // one world unit per cm for both
    const tb = new THREE.Box3().setFromObject(t), bb = new THREE.Box3().setFromObject(b);
    b.position.y = tb.min.y + (tb.max.y - tb.min.y) * SET_OVERLAP - bb.max.y;
    g.updateMatrixWorld(true);
    const all = new THREE.Box3().setFromObject(g), s = 1.25 / (all.max.y - all.min.y);
    g.scale.setScalar(s);
    g.position.y = -((all.max.y + all.min.y) / 2) * s - 0.05;
    };
    fitSet();
    const later = setTimeout(fitSet, 200);
    return () => clearTimeout(later);
  }, [key]);
  return (
    <group ref={group}>
      <group ref={topRef}><GarmentMesh cfg={top} overlays={topOverlays} onMeshReady={onMeshReady} onModelError={onModelError} attempt={attempt}/></group>
      <group ref={botRef}><GarmentMesh cfg={bottom} overlays={bottomOverlays} onMeshReady={onMeshReady} onModelError={onModelError} attempt={attempt}/></group>
    </group>
  );
}

// Portrait canvases (phones) frame tighter: with the same margin a tall bottom such as the Jogger uses only a small part of a narrow stage.
function FitBounds({ children }: { children: React.ReactNode }) {
  const aspect = useThree(s => s.size.width / Math.max(1, s.size.height));
  return <Bounds margin={aspect < 0.75 ? 1.25 : 1.5} maxDuration={0.3}>{children}</Bounds>;
}

// Frames whatever is on the stage once it has loaded (and again when it changes): the garment fills ~65% of the view height.
// Also reports the garment's lowest point so the contact shadow sits right under it.
function FitOnLoad({ dep, target, onFloor }: any) {
  const api = useBounds();
  useEffect(() => {
    api.refresh().clip().fit();
    const box = target.current ? new THREE.Box3().setFromObject(target.current) : null;
    if (box && Number.isFinite(box.min.y)) onFloor({ y: box.min.y - 0.02, w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) });
  }, [api, dep, target, onFloor]);
  return null;
}

// Context loss: preventDefault lets the browser restore it; not restored within 3 s hands control back via onLost. Listeners and timer are removed on unmount so a stale timer cannot fire into a remounted view.
function ContextWatch({ onLost }: any) {
  const { gl, invalidate } = useThree();
  const cb = useRef(onLost);
  cb.current = onLost;
  useEffect(() => {
    const el = gl.domElement;
    let giveUp = null;
    const lost = e => { e.preventDefault(); giveUp = setTimeout(() => cb.current?.(), 3000); };
    const restored = () => { clearTimeout(giveUp); invalidate(); };
    el.addEventListener('webglcontextlost', lost);
    el.addEventListener('webglcontextrestored', restored);
    return () => { clearTimeout(giveUp); el.removeEventListener('webglcontextlost', lost); el.removeEventListener('webglcontextrestored', restored); };
  }, [gl, invalidate]);
  return null;
}

// The Studio keeps this Canvas mounted (visibility:hidden) while the 2D view is active; stop rendering frames then.
function PauseWhenHidden() {
  const { gl, setFrameloop, invalidate } = useThree();
  useEffect(() => {
    let last;
    const tick = () => {
      const hidden = getComputedStyle(gl.domElement).visibility === 'hidden' || document.hidden;
      if (hidden === last) return;
      last = hidden;
      setFrameloop(hidden ? 'never' : 'always');
      if (!hidden) invalidate();
    };
    tick();
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, [gl, setFrameloop, invalidate]);
  return null;
}

// Hands the parent a one-shot PNG capture of the current view (renders a fresh frame first, so no preserveDrawingBuffer cost).
function Capture({ target }: any) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (!target) return undefined;
    target.current = () => { gl.render(scene, camera); return gl.domElement.toDataURL('image/png'); };
    return () => { target.current = null; };
  }, [target, gl, scene, camera]);
  return null;
}

// ── Full scene ─────────────────────────────────────────────────────────────────
// `companion` (optional): the other piece of a uniform set, shown with this one when both have their own model. `companionRole` says
// which half `cfg` is ('top' or 'bottom'). Overlays (logos, text) stay on the piece being edited.
// Linear tone mapping keeps the chosen hue; ACES at these levels lifted every colour by 10-17 L* and washed out reds. The rig is shared.
export { LIGHT } from './design-studio/lightRig';
// exploded / onPickZone / lighting: set by CanvasViewport only for explodable models (explodableFor); others get the defaults.
const CALM = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export default function DesignStudio3D({ cfg = {}, overlays = null, onContextLost = null, companion = null, companionRole = null, companionOverlays = null,
  exploded = false, onPickZone = null, lighting = 'studio', turntable = null, captureRef = null }: any) {
  const garmentRef = useRef(null);
  // Baked meshes appear after Suspense resolves, so each one asks for one more framing pass once it is on screen.
  const [meshes, setMeshes] = useState('');
  const onMeshReady = useCallback((id: string) => { setTimeout(() => setMeshes(m => (m.includes(id) ? m : `${m}|${id}`)), 80); }, []);
  const [floor, setFloor] = useState({ y: -1.55, w: 2.5 });
  // Model files that failed to load, by URL. Retry drops the cached failure and remounts the boundaries.
  const [problems, setProblems] = useState<ModelProblem[]>([]);
  const [attempt, setAttempt] = useState(0);
  const onModelError = useCallback((p: ModelProblem, failed: boolean) => setProblems(list => {
    const rest = list.filter(x => x.url !== p.url);
    return failed ? [...rest, p] : rest;
  }), []);
  const retry = () => { problems.forEach(p => useGLTF.clear(p.url)); setProblems([]); setAttempt(n => n + 1); };
  // Auto-rotate stops for good once the customer drags (damping keeps the inertia) and never runs under reduced motion.
  const [ownSpin, setSpin] = useState(!CALM);
  // `turntable` (bool) makes spinning a parent-controlled toggle; null keeps the stop-on-drag default.
  const spin = !CALM && (turntable ?? ownSpin);
  const L = LIGHT_PRESETS[lighting] ?? LIGHT_PRESETS.studio;

  return (
    <div style={{ position:'relative', width:'100%', height:'100%' }}>
    <Canvas
      dpr={DPR}
      camera={{ position:[0, 0.15, 3.8], fov:40 }}
      gl={{ antialias:true, alpha:true, toneMapping:THREE.LinearToneMapping, toneMappingExposure:1 }}
      style={{ width:'100%', height:'100%', background:'transparent' }}>

      <PauseWhenHidden/>
      <ContextWatch onLost={onContextLost}/>
      <Capture target={captureRef}/>

      {/* Local lights only (no HDRI, no network), calibrated so a front-facing panel receives ~1x its colour (measured dE, see logic checks): fill + key, rim from behind for the edge */}
      <hemisphereLight intensity={L.fill}/>
      <directionalLight position={L.keyPos} intensity={L.key}/>
      <directionalLight position={L.rimPos} intensity={L.rim}/>

      {/* BUG FIX (3D doesn't render): ScannedGarmentMesh calls useGLTF(), which
          suspends on first load. react-three-fiber's <Canvas> renders its own
          reconciler tree — the <Suspense> in CanvasViewport.jsx wraps only the
          React.lazy() import of this module from OUTSIDE the Canvas, so it
          never catches a suspend thrown from INSIDE the Canvas tree. With no
          Suspense boundary in here, GarmentMeshErrorBoundary (a plain error
          boundary, not a Suspense) had nothing to hand the pending promise to,
          so any scanned garment (currently T-Shirt, Polo Shirt/School Polo —
          Lab Coverall was removed from SCANNED_GARMENTS, see garmentCapabilities.js)
          whose GLB hadn't already resolved from the manifest's useGLTF.preload() would blank
          the whole 3D pane instead of showing a fallback. fallback={null} is
          correct here (not a spinner) because CanvasViewport already shows its
          own "Loading 3D engine…" state for the lazy import; this only covers
          the brief GLB-parse window after that. */}
      {/* Margin 1.5: the framed garment spans ~65% of the stage height */}
      <FitBounds>
        <Float speed={CALM ? 0 : 1.4} rotationIntensity={CALM ? 0 : 0.12} floatIntensity={CALM ? 0 : 0.22}>
          <Suspense fallback={null}>
            <group ref={garmentRef}>{companion
              // Each piece carries its own overlays; a model without decal support simply shows none (its capability says so).
              ? (companionRole === 'top' ? <SetStack top={companion} bottom={cfg} topOverlays={companionOverlays} bottomOverlays={overlays} meshes={meshes} onMeshReady={onMeshReady} onModelError={onModelError} attempt={attempt}/>
                : <SetStack top={cfg} bottom={companion} topOverlays={overlays} bottomOverlays={companionOverlays} meshes={meshes} onMeshReady={onMeshReady} onModelError={onModelError} attempt={attempt}/>)
              : <GarmentMesh cfg={cfg} overlays={overlays} exploded={exploded} onPickZone={onPickZone} onMeshReady={onMeshReady} onModelError={onModelError} attempt={attempt}/>}</group>
            <FitOnLoad dep={`${cfg.garment}|${cfg.sleeve}|${cfg.fit}|${companion?.garment ?? ''}${meshes}`} target={garmentRef} onFloor={setFloor}/>
          </Suspense>
        </Float>
      </FitBounds>

      {/* ── Ground shadow ── */}
      <ContactShadows key={`${floor.y.toFixed(3)}`}
        frames={2}
        position={[0, floor.y, 0]}
        opacity={0.42} scale={Math.max(2, floor.w * 1.8)}
        blur={2.4} far={Math.max(1.2, floor.w)}
      />

      {/* ── Camera controls ── */}
      <OrbitControls
        makeDefault
        enablePan={false}
        enableDamping dampingFactor={0.08}
        autoRotate={spin && !exploded} autoRotateSpeed={1.6} onStart={() => setSpin(false)}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={Math.PI * 0.75}
        minDistance={1.2} maxDistance={8}
      />
    </Canvas>
    <ModelNotice problems={problems} attempt={attempt} onRetry={retry}/>
    </div>
  );
}

// Dev only: a hot update remounts the Canvas and force-loses its WebGL context; enough of those and Chrome blocks the tab ("caused context loss and was blocked"). Full reload instead.
if (import.meta.hot) import.meta.hot.decline();
