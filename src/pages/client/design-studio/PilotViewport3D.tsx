import { Suspense, useEffect, useRef, useState, type MutableRefObject, type Ref } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import UvBakedGarmentMesh, { type UvBakedGarmentMeshProps } from './UvBakedGarmentMesh';
import GarmentMeshErrorBoundary from './GarmentMeshErrorBoundary';
import { LIGHT_PRESETS } from './lightRig';
import type { PanelSide } from './pilotPanels';
import { VIEW_ANGLES, type View3D } from './View3DButtons';
import TeeHanger from './TeeHanger';
import ViewerCapture from './ViewerCapture';
import { DEFAULT_PREVIEW } from './previewLook';
import type { Viewer3D } from './previewCapture';

const CALM = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const DPR: [number, number] = window.matchMedia('(pointer: coarse)').matches ? [1, 1.5] : [1, 2];

// Backs the camera off until the whole garment fits, however narrow the pane is. Re-runs on resize and on "Reset view".
function FitCamera({ width, height, resetKey }: { width: number; height: number; resetKey: number }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    const tan = Math.tan(THREE.MathUtils.degToRad((camera as THREE.PerspectiveCamera).fov / 2));
    const tall = size.width < 600 ? height + 0.2 : height; // narrow panes keep the hem clear of the view buttons
    const d = Math.max(2.5, Math.max(tall, width / (size.width / Math.max(1, size.height))) / (2 * tan));
    camera.position.set(0, d * 0.035, d); camera.lookAt(0, 0, 0); invalidate();
  }, [camera, size.width, size.height, width, height, resetKey, invalidate]);
  return null;
}

// Turns the garment to the side whose panel is being edited (eases in ~0.3 s; reduced motion jumps).
function Turn({ angle, spin, gref, children }: { angle: number; spin: MutableRefObject<number | null>; gref: MutableRefObject<THREE.Group | null>; children: React.ReactNode }) {
  const ref = gref as MutableRefObject<THREE.Group | null>;
  useFrame((_, dt) => {
    const g = ref.current; if (!g) return;
    if (spin.current != null) { g.rotation.y = spin.current; return; } // a recording drives the turn
    // The shortest way round, so a finished recording does not unwind.
    const target = g.rotation.y + Math.atan2(Math.sin(angle - g.rotation.y), Math.cos(angle - g.rotation.y));
    g.rotation.y = CALM ? target : THREE.MathUtils.damp(g.rotation.y, target, 9, dt);
  });
  return <group ref={ref} name="vfrb-turn">{children}</group>;
}

// Contact shadow under the garment's own lowest point (measured, re-checked while the model loads), so a short hem is not left floating above it.
function FloorShadow({ target }: { target: MutableRefObject<THREE.Group | null> }) {
  const [y, setY] = useState(-0.58), n = useRef(0);
  useFrame(() => {
    const g = target.current; if (!g || n.current++ % 15 !== 0 || n.current > 240) return;
    const low = new THREE.Box3().setFromObject(g).min.y - 0.01;
    if (Number.isFinite(low) && Math.abs(low - y) > 0.01) setY(low);
  });
  return <ContactShadows key={y.toFixed(2)} position={[0, y, 0]} opacity={0.35} scale={3} blur={2.4} far={1.2} frames={1} />;
}

export interface PilotViewport3DProps extends UvBakedGarmentMeshProps { side: PanelSide; view?: View3D | null; resetKey?: number; errorLabel: string; viewerRef?: Ref<Viewer3D> }

export default function PilotViewport3D({ side, view = null, resetKey = 0, errorLabel, viewerRef, ...mesh }: PilotViewport3DProps) {
  const preview = mesh.preview ?? DEFAULT_PREVIEW, L = LIGHT_PRESETS[preview.light], spin = useRef<number | null>(null), turn = useRef<THREE.Group | null>(null);
  const a = mesh.asset, span = (a.frames.front.x1 - a.frames.front.x0) * a.transform.scale, neckY = a.frames.front.y1 > 0.75 ? 0.664 * a.transform.scale + a.transform.position[1] : 0;
  return (
    <GarmentMeshErrorBoundary fallback={<div className="ps-3d-error" role="alert">{errorLabel}</div>}>
      <Canvas dpr={DPR} camera={{ position: [0, 0.1, 2.9], fov: 34 }} gl={{ antialias: true, alpha: true, toneMapping: THREE.LinearToneMapping }} style={{ width: '100%', height: '100%', background: 'transparent' }}>
        <FitCamera width={a.cloth ? span * 0.9 : 1.2} height={1.42} resetKey={resetKey} />
        <hemisphereLight intensity={L.fill} />
        <directionalLight position={L.keyPos as [number, number, number]} intensity={L.key} />
        <directionalLight position={L.rimPos as [number, number, number]} intensity={L.rim} />
        <Suspense fallback={null}>
          <Turn angle={VIEW_ANGLES[view ?? side]} spin={spin} gref={turn}><UvBakedGarmentMesh {...mesh} />{preview.hanger && a.cloth && <TeeHanger neckY={neckY} />}</Turn>
        </Suspense>
        <ViewerCapture handleRef={viewerRef} spinRef={spin} />
        <FloorShadow target={turn} />
        <OrbitControls key={resetKey} enablePan={false} minDistance={1.5} maxDistance={7} minPolarAngle={Math.PI / 3} maxPolarAngle={2.3} />
      </Canvas>
    </GarmentMeshErrorBoundary>
  );
}
