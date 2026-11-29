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
import { OrbitControls, ContactShadows, Float, Bounds, useBounds } from '@react-three/drei';
import * as THREE from 'three';
import { realLength, SET_OVERLAP } from './design-studio/setScale';
import { LIGHT_PRESETS } from './design-studio/lightRig';
import { scannedEntryFor, patternsFor3D } from './design-studio/garmentMeshManifest';
import { DEFAULT_GARMENT_COLOR } from './design-studio/regionTexture';
import ScannedGarmentMesh from './design-studio/ScannedGarmentMesh';
import BakedWithArt from './design-studio/BakedWithArt';
import { bakedAssetForDesign } from './design-studio/studioAssets';
import GarmentMeshErrorBoundary from './design-studio/GarmentMeshErrorBoundary';

// Touch devices render at most 1.5x; retina laptops keep 2x.
const DPR = window.matchMedia('(pointer: coarse)').matches ? [1, 1.5] : [1, 2];

// FIX (3D never showed logo/pattern/text): added optional texture param —
// same pattern already proven in components/GarmentPreview3D.jsx. When a
// texture is supplied, color is forced to white so MeshStandardMaterial
// doesn't tint it (it multiplies map × color by default).
function mat(color, roughness = 0.72, metalness = 0.03, texture = null) {
  return new THREE.MeshStandardMaterial({
    color: texture ? '#ffffff' : color,
    map: texture ?? null,
    roughness, metalness,
  });
}
// A primitive part's material, rebuilt only when its inputs change; the previous one is freed from the GPU.
function useMat(color, roughness, metalness, texture) {
  const m = useMemo(() => mat(color, roughness, metalness, texture), [color, roughness, metalness, texture]);
  useEffect(() => () => m.dispose(), [m]);
  return m;
}

// Loads a data URL (snapshot of the live 2D Fabric canvas) as a Three.js
// texture. Data URLs need no CORS handling. Cancels cleanly if the URL
// changes or the component unmounts before loading finishes.
function useOverlayTexture(dataUrl) {
  const [texture, setTexture] = useState(null);
  useEffect(() => {
    if (!dataUrl) { setTexture(null); return; }
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.load(
      dataUrl,
      (tex) => {
        if (cancelled) { tex.dispose(); return; }
        tex.encoding = THREE.sRGBEncoding;
        // CylinderGeometry's UV seam faces the camera; shift half a turn so the design centre lands on the front.
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.offset.x = 0.5;
        setTexture(tex);
      },
      undefined,
      () => { if (!cancelled) setTexture(null); } // silently fall back to flat color
    );
    return () => { cancelled = true; };
  }, [dataUrl]);
  useEffect(() => () => texture?.dispose(), [texture]); // each snapshot is a fresh GPU upload; free the previous one
  return texture;
}

// ── SHIRT / POLO MESH (BUG 3 FIX — CylinderGeometry) ─────────────────────────
function ShirtMesh({ colors, sleeveType, collarType, referenceTexture }: any) {
  const groupRef = useRef();

  const body   = colors?.body   ?? DEFAULT_GARMENT_COLOR;
  const collar = colors?.collar ?? colors?.body ?? '#02C39A';
  const sleeve = colors?.sleeve ?? colors?.body ?? DEFAULT_GARMENT_COLOR;
  const pocket = colors?.pocket ?? colors?.collar ?? colors?.body ?? '#016070';

  const matBody   = useMat(body, 0.72, 0.03, referenceTexture);
  const matCollar = useMat(collar);
  const matSleeve = useMat(sleeve);
  const matPocket = useMat(pocket, 0.6);
  const matNeck   = useMat('#0b1220', 1);

  const isLong      = /long/i.test(sleeveType ?? '');
  // 3/4-length sleeve — the 2D canvas (DesignStudio.jsx SLEEVE_VARIANTS)
  // already treats "3/4" as its own distinct length between Short and
  // Long. The 3D mesh never had a matching tier: any sleeveType that
  // wasn't "long" fell into the same 0.46 bucket as "Short", so Short
  // and 3/4 rendered identically (confirmed via screenshot — both showed
  // the same stubby sleeve while only Long looked different).
  const isThreeQuarter = /3\/4|three.?quarter/i.test(sleeveType ?? '');
  const isSleeveless= /sleeve.*less|none/i.test(sleeveType ?? '');
  const isVneck     = /v.*neck|scrub/i.test(collarType ?? '');
  const isMandarin  = /mandarin/i.test(collarType ?? '');

  // Three real length tiers now, matching the 2D proportions: Short is
  // the base cylinder, 3/4 sits partway between Short and Long, Long is
  // the longest. Radii taper slightly as sleeves get longer, same as
  // before. Raglan intentionally has no separate tier here — the 2D
  // SLEEVE_VARIANTS entry for 'Raglan' explicitly keeps the same shape
  // ("different material color zone in 3D" per its own comment), so it
  // correctly falls through to the Short-length default.
  const sleeveLen  = isLong ? 0.85 : isThreeQuarter ? 0.65 : 0.46;
  const sleeveTopR = isLong ? 0.11 : isThreeQuarter ? 0.12 : 0.13;
  const sleeveBotR = isLong ? 0.09 : isThreeQuarter ? 0.105 : 0.12;

  // Idle float handled by parent Float component — no useFrame needed
  return (
    <group ref={groupRef}>
      {/* ── Body: tapered cylinder (wider at hip, narrower at chest) ── */}
      <mesh position={[0, 0, 0]} material={matBody}>
        <cylinderGeometry args={[0.35, 0.40, 1.1, 16]}/>
      </mesh>

      {/* ── Hem ring at bottom ── */}
      <mesh position={[0, -0.55, 0]} material={matCollar}>
        <cylinderGeometry args={[0.40, 0.40, 0.04, 16]}/>
      </mesh>

      {/* ── Sleeves ── each group is a pivot AT the shoulder; the cylinder hangs
          below it (mesh offset -len/2) and swings ~11° outward, so arms rest
          at the sides instead of sticking up in a Y-pose. Rotation sign:
          left arm (-x) needs the free end to move toward -x. ── */}
      {!isSleeveless && [[-1, -0.2], [1, 0.2]].map(([side, rot]) => (
        <group key={side} position={[side * 0.40, 0.47, 0]} rotation={[0, 0, rot]}>
          <mesh position={[0, -sleeveLen / 2, 0]} material={matSleeve}>
            <cylinderGeometry args={[sleeveTopR, sleeveBotR, sleeveLen, 14]}/>
          </mesh>
          {/* Cuff */}
          <mesh position={[0, -sleeveLen, 0]} material={matCollar}>
            <cylinderGeometry args={[sleeveBotR + 0.01, sleeveBotR + 0.01, 0.04, 14]}/>
          </mesh>
        </group>
      ))}

      {/* ── Neck opening: dark disc so the collar reads as a neckline, not a lid ── */}
      <mesh position={[0, 0.553, 0]} rotation={[-Math.PI / 2, 0, 0]} material={matNeck}>
        <circleGeometry args={[0.155, 24]}/>
      </mesh>

      {/* ── Collar ── */}
      {isVneck ? (
        // V-neck / scrub: open V notch — two small cylinders angled
        <>
          <mesh position={[-0.06, 0.62, 0.1]} rotation={[0, 0, 0.45]} material={matCollar}>
            <cylinderGeometry args={[0.025, 0.02, 0.22, 8]}/>
          </mesh>
          <mesh position={[0.06, 0.62, 0.1]} rotation={[0, 0, -0.45]} material={matCollar}>
            <cylinderGeometry args={[0.025, 0.02, 0.22, 8]}/>
          </mesh>
        </>
      ) : isMandarin ? (
        // Mandarin: short upright cylinder band
        <mesh position={[0, 0.60, 0]} material={matCollar}>
          <cylinderGeometry args={[0.15, 0.16, 0.09, 18, 1, true]}/>
        </mesh>
      ) : (
        // Polo collar: torus ring
        <mesh position={[0, 0.556, 0]} rotation={[Math.PI / 2, 0, 0]} material={matCollar}>
          <torusGeometry args={[0.16, 0.035, 8, 24]}/>
        </mesh>
      )}

      {/* ── Pocket: placed ON the curved body surface (z from the cylinder
          radius at that height) and turned tangent to it, so it no longer
          floats in front of the shirt. ── */}
      {(() => {
        const px = -0.15, py = 0.14;
        const r = 0.35 + 0.05 * (0.55 - py) / 1.1;
        const z = Math.sqrt(r * r - px * px) * 0.985 + 0.006;
        return (
          <mesh position={[px, py, z]} rotation={[0, Math.asin(px / r), 0]} material={matPocket}>
            <planeGeometry args={[0.12, 0.10]}/>
          </mesh>
        );
      })()}

      {/* ── Shoulders: small sphere caps at sleeve joins — only needed to
          round the join where a sleeve cylinder meets the body. With no
          sleeve present (sleeveless), these floated as disconnected blobs —
          gate with !isSleeveless, same condition already used above. ── */}
      {!isSleeveless && (
        <>
          <mesh position={[-0.38, 0.5, 0]} material={matSleeve}>
            <sphereGeometry args={[0.14, 8, 8, 0, Math.PI]}/>
          </mesh>
          <mesh position={[0.38, 0.5, 0]} material={matSleeve}>
            <sphereGeometry args={[0.14, 8, 8, 0, Math.PI]}/>
          </mesh>
        </>
      )}
    </group>
  );
}

// ── PANTS / SCRUB PANTS MESH ─────────────────────────────────────────────────
function PantsMesh({ colors, referenceTexture }: any) {
  const body   = colors?.body   ?? DEFAULT_GARMENT_COLOR;
  const collar = colors?.collar ?? colors?.body ?? '#02C39A';

  const matBody = useMat(body, 0.72, 0.03, referenceTexture);
  const matBand = useMat(collar, 0.6);

  return (
    <group position={[0, -0.1, 0]}>
      {/* ── Waistband: torus at top ── */}
      <mesh position={[0, 0.84, 0]} rotation={[Math.PI / 2, 0, 0]} material={matBand}>
        <torusGeometry args={[0.36, 0.055, 8, 24]}/>
      </mesh>

      {/* ── Hip section (single wider cylinder before legs split) ── */}
      <mesh position={[0, 0.52, 0]} material={matBody}>
        <cylinderGeometry args={[0.36, 0.34, 0.40, 14]}/>
      </mesh>

      {/* ── Left leg ── */}
      <mesh position={[-0.20, -0.38, 0]} material={matBody}>
        <cylinderGeometry args={[0.17, 0.14, 1.18, 12]}/>
      </mesh>
      {/* Left cuff */}
      <mesh position={[-0.20, -1.00, 0]} material={matBand}>
        <cylinderGeometry args={[0.145, 0.145, 0.045, 12]}/>
      </mesh>

      {/* ── Right leg ── */}
      <mesh position={[0.20, -0.38, 0]} material={matBody}>
        <cylinderGeometry args={[0.17, 0.14, 1.18, 12]}/>
      </mesh>
      {/* Right cuff */}
      <mesh position={[0.20, -1.00, 0]} material={matBand}>
        <cylinderGeometry args={[0.145, 0.145, 0.045, 12]}/>
      </mesh>
    </group>
  );
}

// ── SHORTS MESH ───────────────────────────────────────────────────────────────
function ShortsMesh({ colors, referenceTexture }: any) {
  const body   = colors?.body   ?? DEFAULT_GARMENT_COLOR;
  const collar = colors?.collar ?? colors?.body ?? '#02C39A';

  const matBody = useMat(body, 0.72, 0.03, referenceTexture);
  const matBand = useMat(collar, 0.6);

  return (
    <group position={[0, 0.2, 0]}>
      <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={matBand}>
        <torusGeometry args={[0.36, 0.055, 8, 24]}/>
      </mesh>
      <mesh position={[0, 0.36, 0]} material={matBody}>
        <cylinderGeometry args={[0.36, 0.34, 0.35, 14]}/>
      </mesh>
      {/* Short legs — only 0.45 long */}
      <mesh position={[-0.20, -0.04, 0]} material={matBody}>
        <cylinderGeometry args={[0.17, 0.16, 0.45, 12]}/>
      </mesh>
      <mesh position={[0.20, -0.04, 0]} material={matBody}>
        <cylinderGeometry args={[0.17, 0.16, 0.45, 12]}/>
      </mesh>
      {/* Hem at each leg bottom */}
      <mesh position={[-0.20, -0.28, 0]} material={matBand}>
        <cylinderGeometry args={[0.165, 0.165, 0.04, 12]}/>
      </mesh>
      <mesh position={[0.20, -0.28, 0]} material={matBand}>
        <cylinderGeometry args={[0.165, 0.165, 0.04, 12]}/>
      </mesh>
    </group>
  );
}

// ── SKIRT MESH ────────────────────────────────────────────────────────────────
// Single flared cone (no leg split) — wider at hem than at waist, matching
// the trapezoid silhouette used by the 2D GarmentSVG/Fabric.js skirt asset.
function SkirtMesh({ colors, referenceTexture }: any) {
  const body  = colors?.body   ?? DEFAULT_GARMENT_COLOR;
  const band  = colors?.collar ?? colors?.body ?? '#02C39A';

  const matBody = useMat(body, 0.72, 0.03, referenceTexture);
  const matBand = useMat(band, 0.6);

  return (
    <group position={[0, 0.1, 0]}>
      {/* ── Waistband: torus at top ── */}
      <mesh position={[0, 0.64, 0]} rotation={[Math.PI / 2, 0, 0]} material={matBand}>
        <torusGeometry args={[0.36, 0.055, 8, 24]}/>
      </mesh>
      {/* ── Flared body — narrow at waist, wide at hem ── */}
      <mesh position={[0, 0.1, 0]} material={matBody}>
        <cylinderGeometry args={[0.38, 0.62, 1.05, 20]}/>
      </mesh>
      {/* ── Hem ring ── */}
      <mesh position={[0, -0.42, 0]} material={matBand}>
        <cylinderGeometry args={[0.62, 0.62, 0.03, 20]}/>
      </mesh>
    </group>
  );
}

// ── Garment selector — picks the right mesh ───────────────────────────────────
function GarmentMesh({ cfg, referenceTexture, overlays, exploded = false, onPickZone = null, onMeshReady = null }: any) {
  const gt = (cfg.garmentType ?? cfg.garment ?? '').toLowerCase();
  if (!gt) return null; // nothing chosen yet: render no garment instead of a generic shirt
  const colors = cfg.colors ?? {};
  const sleeve = cfg.sleeveType ?? cfg.sleeve ?? 'short';
  // No dedicated collar-style field exists on cfg — "collar" there is only
  // ever a color-zone key (colors.collar). Confirmed by reading dsShared.js:
  // every real garment already names its own collar style ("V-Neck Shirt",
  // "Mandarin Collar", "Scrub Top"), so read style from the garment name
  // instead of a field that was never populated. Was silently always
  // falling back to 'polo' — every garment showed the same torus collar
  // in 3D no matter what was actually selected.
  const collar = cfg.collarType ?? cfg.collar ?? gt;

  const isSkirt    = /skirt/i.test(gt);
  const isPants    = /pant|scrub.?p|trouser/i.test(gt);
  const isShorts   = /short/i.test(gt);
  const scanned    = scannedEntryFor(gt, cfg.sleeve, cfg.fit ?? cfg.gender);
  const target = resolveTarget(cfg.garment ?? cfg.garmentType, cfg.sleeve, cfg.fit ?? cfg.gender);

  const shirt = <ShirtMesh colors={colors} sleeveType={sleeve} collarType={collar} referenceTexture={referenceTexture}/>;
  // A failed GLB load falls back to the matching primitive, never a shirt for a skirt/pants/shorts.
  const primitive = isSkirt ? <SkirtMesh colors={colors} referenceTexture={referenceTexture}/>
    : isPants ? <PantsMesh colors={colors} referenceTexture={referenceTexture}/>
    : isShorts ? <ShortsMesh colors={colors} referenceTexture={referenceTexture}/> : shirt;
  const fit = cfg.fit ?? cfg.gender;
  const scannedMesh = scanned ? (
    <GarmentMeshErrorBoundary key={`${gt}-${fit}`} fallback={primitive}>
      <ScannedGarmentMesh manifest={scanned} colors={colors} patterns={patternsFor3D(scanned, cfg.patterns, { photoBase: !!target?.photo })} patternParams={cfg.patternParams} fit={fit} garment={cfg.garment} sleeve={cfg.sleeve} overlays={overlays} details={cfg.details}
        exploded={exploded} onPickZone={onPickZone}/>
    </GarmentMeshErrorBoundary>
  ) : null;
  // Tier 'uv-baked' (studioAssets.ts): a failed manifest or GLB load falls back to the scanned model, never to an empty stage.
  const baked = bakedAssetForDesign({ ...cfg, garment: cfg.garment ?? cfg.garmentType, fit }, overlays);
  if (baked) return (
    <GarmentMeshErrorBoundary key={`${baked.id}-${baked.version}`} fallback={scannedMesh}>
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
function SetStack({ top, bottom, topOverlays = null, bottomOverlays = null, meshes = '', onMeshReady = null }: any) {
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
      <group ref={topRef}><GarmentMesh cfg={top} overlays={topOverlays} onMeshReady={onMeshReady}/></group>
      <group ref={botRef}><GarmentMesh cfg={bottom} overlays={bottomOverlays} onMeshReady={onMeshReady}/></group>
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
export default function DesignStudio3D({ cfg = {}, overlayDataUrl = null, overlays = null, onContextLost = null, companion = null, companionRole = null, companionOverlays = null,
  exploded = false, onPickZone = null, lighting = 'studio', turntable = null, captureRef = null }: any) {
  // FIX (3D never showed logo/pattern/text): loads the live 2D canvas
  // snapshot (refreshed by DesignStudio.jsx each time "3D" is clicked) as
  // a texture for the body mesh. Falls back to flat color if there's no
  // snapshot yet or it fails to load — same safe fallback as
  // GarmentPreview3D's reference-image texture.
  const referenceTexture = useOverlayTexture(overlayDataUrl);
  const garmentRef = useRef(null);
  // Baked meshes appear after Suspense resolves, so each one asks for one more framing pass once it is on screen.
  const [meshes, setMeshes] = useState('');
  const onMeshReady = useCallback((id: string) => { setTimeout(() => setMeshes(m => (m.includes(id) ? m : `${m}|${id}`)), 80); }, []);
  const [floor, setFloor] = useState({ y: -1.55, w: 2.5 });
  // Auto-rotate stops for good once the customer drags (damping keeps the inertia) and never runs under reduced motion.
  const [ownSpin, setSpin] = useState(!CALM);
  // `turntable` (bool) makes spinning a parent-controlled toggle; null keeps the stop-on-drag default.
  const spin = !CALM && (turntable ?? ownSpin);
  const L = LIGHT_PRESETS[lighting] ?? LIGHT_PRESETS.studio;

  return (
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
              ? (companionRole === 'top' ? <SetStack top={companion} bottom={cfg} topOverlays={companionOverlays} bottomOverlays={overlays} meshes={meshes} onMeshReady={onMeshReady}/>
                : <SetStack top={cfg} bottom={companion} topOverlays={overlays} bottomOverlays={companionOverlays} meshes={meshes} onMeshReady={onMeshReady}/>)
              : <GarmentMesh cfg={cfg} referenceTexture={referenceTexture} overlays={overlays} exploded={exploded} onPickZone={onPickZone} onMeshReady={onMeshReady}/>}</group>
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
  );
}

// Dev only: a hot update remounts the Canvas and force-loses its WebGL context; enough of those and Chrome blocks the tab ("caused context loss and was blocked"). Full reload instead.
if (import.meta.hot) import.meta.hot.decline();
