// A plain wooden hanger drawn in code, shown through the neck opening. Decoration only.
import { useMemo } from 'react';
import * as THREE from 'three';

export default function TeeHanger({ neckY }: { neckY: number }) {
  const geo = useMemo(() => {
    const tube = (pts: [number, number, number][], r: number) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), 48, r, 12);
    return {
      bar: tube([[-0.165, -0.082, 0], [-0.085, -0.046, 0], [0, -0.03, 0], [0.085, -0.046, 0], [0.165, -0.082, 0]], 0.011),
      hook: tube([[0, -0.03, 0], [0, 0.07, 0], [0.034, 0.108, 0], [0.026, 0.148, 0], [-0.012, 0.15, 0], [-0.028, 0.122, 0]], 0.0055),
    };
  }, []);
  return (
    <group position={[0, neckY - 0.012, 0]}>
      <mesh geometry={geo.bar} scale={[1, 1, 0.55]}><meshStandardMaterial color="#a8794f" roughness={0.55} /></mesh>
      <mesh geometry={geo.hook}><meshStandardMaterial color="#b9bec4" roughness={0.3} metalness={0.8} /></mesh>
    </group>
  );
}
