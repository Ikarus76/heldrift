import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh } from 'three';
import { MATERIALS as M } from './materials.ts'; // glow (MeshBasic) entries only
import { getHullMaterials } from '../materials/pbrLibrary.ts';
import { STATION_RING_RADIUS } from './stationLayout.ts';

const HALF_PI = Math.PI / 2;
const SPOKE_ANGLES = [0, 1, 2, 3].map((i) => Math.PI / 8 + (i * Math.PI) / 2);
const LIGHT_ANGLES = Array.from({ length: 8 }, (_, i) => Math.PI / 8 + (i * Math.PI) / 4);
/** Slot angles ± an offset: fins flank every docking anchor optically. */
const FIN_ANGLES = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4 + 0.16);

/*
 * Stage-5 commit B: optical segmentation. Everything below is decoration laid
 * AROUND the existing silhouette — radii grow by at most paint-layer depth
 * (≤ 0.005), so slot anchors, STATION_RING_RADIUS and getStationWorldPosition
 * semantics are untouched. Glow primitives intentionally stay MeshBasic so
 * they keep feeding bloom.
 */

/** One cosmetic fin hugging the outside of the docking ring per slot angle. */
function RingFin({ angle }: { angle: number }) {
  const r = STATION_RING_RADIUS;
  return (
    <mesh
      position={[
        Math.cos(angle) * (r + 0.012),
        -0.012,
        -Math.sin(angle) * (r + 0.012),
      ]}
      rotation={[0, angle, 0]}
      material={getHullMaterials('accent-rust')}
    >
      <boxGeometry args={[0.018, 0.055, 0.075]} />
    </mesh>
  );
}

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
      {/* Segmented sleeves — same silhouette, one dark band + window band */}
      <mesh position={[0, -0.32, 0]} material={P('hull-dark')}>
        <cylinderGeometry args={[0.184, 0.184, 0.06, 8]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} material={P('window-band')}>
        <cylinderGeometry args={[0.183, 0.183, 0.28, 8]} />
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

      {/* Micro-antennae on the top drum (optical garnish, no anchor impact) */}
      {[0.09, -0.13].map((x, i) => (
        <group key={`ant-${i}`} position={[x, 0.25, x > 0 ? -0.06 : 0.05]}>
          <mesh material={P('warm-grey')}>
            <cylinderGeometry args={[0.004, 0.006, 0.16, 5]} />
          </mesh>
          <mesh position={[0, 0.09, 0]} material={M.glowAmber}>
            <octahedronGeometry args={[0.012, 0]} />
          </mesh>
        </group>
      ))}

      {/* Docking ring */}
      <mesh rotation={[HALF_PI, 0, 0]} material={P('hull-light')}>
        <torusGeometry args={[STATION_RING_RADIUS, 0.03, 4, 32]} />
      </mesh>
      {/* Inner companion rail — reads as segmented track under the slots */}
      <mesh rotation={[HALF_PI, 0, 0]} material={P('hull-dark')}>
        <torusGeometry args={[STATION_RING_RADIUS - 0.05, 0.011, 3, 40]} />
      </mesh>
      {FIN_ANGLES.map((angle) => (
        <RingFin key={angle} angle={angle} />
      ))}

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
