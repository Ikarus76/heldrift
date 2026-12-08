import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group, Mesh } from 'three';
import { MATERIALS as M } from '../materials.ts';
import { getHullMaterials } from '../../materials/pbrLibrary.ts';

/*
 * Production modules. Convention: the docking point is the local origin and
 * the module extends along +x (away from the station core).
 *
 * Stage-5 commit B: material-only pass — the existing geometries now carry
 * the procedural PBR finishes (panels, rust, PV cells). Teal tanks and all
 * glow primitives keep their originals.
 */

/** Stable option objects so the WeakMap variant cache is hit, not rebuilt. */
const PB = {
  hull: getHullMaterials('hull-light'),
  hullDark: getHullMaterials('hull-dark'),
  accent: getHullMaterials('accent-rust'),
  solar: getHullMaterials('solar-cell'),
} as const;

const ALONG_X: [number, number, number] = [0, 0, -Math.PI / 2];
const RING_AROUND_X: [number, number, number] = [0, Math.PI / 2, 0];

export function DockingCollar() {
  return (
    <mesh position={[0.04, 0, 0]} rotation={ALONG_X} material={PB.hullDark}>
      <cylinderGeometry args={[0.07, 0.07, 0.08, 8]} />
    </mesh>
  );
}

export function SolarArrayMesh() {
  const panelsRef = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (panelsRef.current) panelsRef.current.rotation.x = Math.sin(clock.elapsedTime * 0.3) * 0.35;
  });

  return (
    <group>
      <DockingCollar />
      <mesh position={[0.43, 0, 0]} material={PB.hull}>
        <boxGeometry args={[0.72, 0.035, 0.035]} />
      </mesh>
      <group ref={panelsRef}>
        {[0.28, 0.55].flatMap((x) =>
          [-1, 1].map((side) => (
            <mesh key={`${x}:${side}`} position={[x, 0, side * 0.17]} material={PB.solar}>
              <boxGeometry args={[0.24, 0.01, 0.27]} />
            </mesh>
          )),
        )}
      </group>
      <mesh position={[0.8, 0, 0]} material={M.glowCyan}>
        <octahedronGeometry args={[0.025, 0]} />
      </mesh>
    </group>
  );
}

export function AlloyRefineryMesh() {
  return (
    <group>
      <DockingCollar />
      <mesh position={[0.3, 0, 0]} rotation={ALONG_X} material={PB.accent}>
        <cylinderGeometry args={[0.11, 0.11, 0.36, 8]} />
      </mesh>
      {[0.19, 0.41].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={RING_AROUND_X} material={M.glowAmber}>
          <torusGeometry args={[0.12, 0.014, 4, 12]} />
        </mesh>
      ))}
      <mesh position={[0.3, 0.15, 0]} material={PB.hullDark}>
        <boxGeometry args={[0.06, 0.12, 0.06]} />
      </mesh>
      <mesh position={[0.3, 0.215, 0]} material={M.glowAmber}>
        <boxGeometry args={[0.045, 0.012, 0.045]} />
      </mesh>
      <mesh position={[0.53, 0, 0]} material={PB.hullDark}>
        <boxGeometry args={[0.09, 0.17, 0.17]} />
      </mesh>
    </group>
  );
}

export function HeliumExtractorMesh() {
  return (
    <group>
      <DockingCollar />
      <mesh position={[0.32, 0, 0]} rotation={ALONG_X} material={PB.hullDark}>
        <cylinderGeometry args={[0.03, 0.03, 0.5, 6]} />
      </mesh>
      {[0.26, 0.5].map((x) => (
        <mesh key={x} position={[x, 0, 0]} material={M.tank}>
          <icosahedronGeometry args={[0.105, 1]} />
        </mesh>
      ))}
      {[0.26, 0.5].map((x) => (
        <mesh key={`band-${x}`} position={[x, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.glowGreen}>
          <torusGeometry args={[0.108, 0.01, 3, 12]} />
        </mesh>
      ))}
      <mesh position={[0.64, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={PB.hull}>
        <coneGeometry args={[0.07, 0.12, 6]} />
      </mesh>
    </group>
  );
}

export function QuantumLabMesh() {
  const coreRef = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!coreRef.current) return;
    coreRef.current.rotation.y += delta * 1.4;
    coreRef.current.rotation.z += delta * 0.9;
  });

  return (
    <group>
      <DockingCollar />
      <mesh position={[0.18, 0, 0]} material={PB.hullDark}>
        <boxGeometry args={[0.18, 0.08, 0.08]} />
      </mesh>
      <mesh position={[0.38, 0, 0]} rotation={RING_AROUND_X} material={PB.hull}>
        <torusGeometry args={[0.16, 0.02, 4, 6]} />
      </mesh>
      <mesh position={[0.38, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={PB.hull}>
        <torusGeometry args={[0.16, 0.015, 4, 6]} />
      </mesh>
      <mesh ref={coreRef} position={[0.38, 0, 0]} material={M.glowViolet}>
        <octahedronGeometry args={[0.075, 0]} />
      </mesh>
    </group>
  );
}
