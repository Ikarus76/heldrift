import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { MATERIALS as M } from './materials.ts'; // glow (MeshBasic) entries only
import { getHullMaterials } from '../materials/pbrLibrary.ts';
import { STATION_RING_RADIUS } from './stationLayout.ts';

const HALF_PI = Math.PI / 2;
const SPOKE_ANGLES = [0, 1, 2, 3].map((i) => Math.PI / 8 + (i * Math.PI) / 2);
const LIGHT_ANGLES = Array.from({ length: 8 }, (_, i) => Math.PI / 8 + (i * Math.PI) / 4);

/*
 * Stage-5 commit A: every flat base colour of the station exterior resolves
 * through the procedural PBR library; the silhouette (Commit B) is untouched.
 * Glow primitives intentionally stay MeshBasic so they keep feeding bloom.
 */

/** Central hub of the station: core column, docking ring, spokes and lights. */
export function StationCore() {
  const beaconRef = useRef<Mesh>(null);
  const P = getHullMaterials;

  useFrame(({ clock }) => {
    if (beaconRef.current) beaconRef.current.visible = Math.sin(clock.elapsedTime * 3) > 0.6;
  });

  return (
    <group>
      {/* Core column */}
      <mesh material={P('hull-light')}>
        <cylinderGeometry args={[0.18, 0.18, 0.9, 8]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} material={P('hull-dark')}>
        <cylinderGeometry args={[0.26, 0.26, 0.1, 8]} />
      </mesh>
      <mesh position={[0, -0.2, 0]} material={P('hull-dark')}>
        <cylinderGeometry args={[0.26, 0.26, 0.1, 8]} />
      </mesh>
      <mesh position={[0, 0.2, 0]} material={M.glowCyan} scale={[1, 0.15, 1]}>
        <cylinderGeometry args={[0.265, 0.265, 0.1, 8]} />
      </mesh>

      {/* Docking ring */}
      <mesh rotation={[HALF_PI, 0, 0]} material={P('hull-light')}>
        <torusGeometry args={[STATION_RING_RADIUS, 0.03, 4, 32]} />
      </mesh>

      {SPOKE_ANGLES.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * 0.4, 0, -Math.sin(angle) * 0.4]}
          rotation={[0, angle, 0]}
          material={P('hull-dark')}
        >
          <boxGeometry args={[0.44, 0.03, 0.03]} />
        </mesh>
      ))}

      {LIGHT_ANGLES.map((angle) => (
        <mesh
          key={angle}
          position={[Math.cos(angle) * STATION_RING_RADIUS, 0.04, -Math.sin(angle) * STATION_RING_RADIUS]}
          material={M.glowAmber}
        >
          <boxGeometry args={[0.025, 0.025, 0.025]} />
        </mesh>
      ))}

      <mesh
        ref={beaconRef}
        position={[Math.cos(Math.PI / 8) * STATION_RING_RADIUS, 0.09, -Math.sin(Math.PI / 8) * STATION_RING_RADIUS]}
        material={M.glowRed}
      >
        <octahedronGeometry args={[0.03, 0]} />
      </mesh>
    </group>
  );
}
