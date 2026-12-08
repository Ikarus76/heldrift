import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MeshBasicMaterial, type Mesh } from 'three';
import { useGameStore } from '../../../store/gameStore.ts';
import { GLOW } from '../../colors.ts';
import { MATERIALS as M } from '../materials.ts';
import { getHullMaterials } from '../../materials/pbrLibrary.ts';
import { DockingCollar } from './ProductionModules.tsx';

/*
 * Stage-5 commit B: material-only pass. The nav dish gets a polished
 * antenna-metal variant (stable options object → WeakMap variant cache);
 * structural parts ride the standard PBR hulls.
 */
const ANTENNA_METAL = { metalness: 0.85, roughness: 0.3, repeatU: 2, repeatV: 1, doubleSide: true } as const;
const NAV_DISH_MATERIAL = getHullMaterials('warm-grey', ANTENNA_METAL);
const PB = {
  hull: getHullMaterials('hull-light'),
  hullDark: getHullMaterials('hull-dark'),
  accent: getHullMaterials('accent-rust'),
} as const;

const ALONG_X: [number, number, number] = [0, 0, -Math.PI / 2];

export function NavArrayMesh() {
  const lightRef = useRef<Mesh>(null);
  const dishRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (lightRef.current) lightRef.current.visible = Math.sin(clock.elapsedTime * 5) > 0;
    if (dishRef.current) dishRef.current.rotation.x = clock.elapsedTime * 0.4;
  });

  return (
    <group>
      <DockingCollar />
      <mesh position={[0.22, 0, 0]} rotation={ALONG_X} material={PB.hull}>
        <cylinderGeometry args={[0.03, 0.04, 0.32, 6]} />
      </mesh>
      <group position={[0.42, 0, 0]}>
        <mesh ref={dishRef} rotation={[0, 0, Math.PI / 2]} material={NAV_DISH_MATERIAL}>
          <coneGeometry args={[0.2, 0.1, 10, 1, true]} />
        </mesh>
        <mesh position={[0.1, 0, 0]} rotation={ALONG_X} material={PB.hullDark}>
          <cylinderGeometry args={[0.008, 0.008, 0.2, 4]} />
        </mesh>
        <mesh ref={lightRef} position={[0.21, 0, 0]} material={M.glowGreen}>
          <octahedronGeometry args={[0.022, 0]} />
        </mesh>
      </group>
    </group>
  );
}

const SHIPYARD_LENGTH = 0.7;
const SHIPYARD_HALF = 0.17;
const BEAM_OFFSETS: [number, number][] = [
  [SHIPYARD_HALF, SHIPYARD_HALF],
  [SHIPYARD_HALF, -SHIPYARD_HALF],
  [-SHIPYARD_HALF, SHIPYARD_HALF],
  [-SHIPYARD_HALF, -SHIPYARD_HALF],
];
const hologramMaterial = new MeshBasicMaterial({
  color: new Color().copy(GLOW.cyanSoft),
  wireframe: true,
  transparent: true,
  opacity: 0.7,
  toneMapped: false,
  depthWrite: false,
});

export function ShipyardMesh() {
  const isBuilding = useGameStore((s) => s.game.shipyardQueue.length > 0);
  const hologramRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!hologramRef.current) return;
    hologramRef.current.rotation.x = clock.elapsedTime * 0.8;
    hologramMaterial.opacity = 0.45 + Math.sin(clock.elapsedTime * 6) * 0.25;
  });

  const centerX = 0.12 + SHIPYARD_LENGTH / 2;
  return (
    <group>
      <DockingCollar />
      {BEAM_OFFSETS.map(([y, z]) => (
        <mesh key={`${y}:${z}`} position={[centerX, y, z]} material={PB.accent}>
          <boxGeometry args={[SHIPYARD_LENGTH, 0.025, 0.025]} />
        </mesh>
      ))}
      {[0.12, 0.35, 0.58, 0.82].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          {[-1, 1].map((side) => (
            <mesh key={`v${side}`} position={[0, 0, side * SHIPYARD_HALF]} material={PB.hullDark}>
              <boxGeometry args={[0.025, SHIPYARD_HALF * 2, 0.025]} />
            </mesh>
          ))}
          {[-1, 1].map((side) => (
            <mesh key={`h${side}`} position={[0, side * SHIPYARD_HALF, 0]} material={PB.hullDark}>
              <boxGeometry args={[0.025, 0.025, SHIPYARD_HALF * 2]} />
            </mesh>
          ))}
        </group>
      ))}
      {BEAM_OFFSETS.map(([y, z]) => (
        <mesh key={`light-${y}:${z}`} position={[0.83, y, z]} material={M.glowAmber}>
          <boxGeometry args={[0.03, 0.03, 0.03]} />
        </mesh>
      ))}
      {isBuilding && (
        <mesh ref={hologramRef} position={[centerX, 0, 0]} rotation={ALONG_X} material={hologramMaterial}>
          <coneGeometry args={[0.08, 0.36, 4]} />
        </mesh>
      )}
    </group>
  );
}

export function ShieldGeneratorMesh() {
  const emitterRef = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (emitterRef.current) emitterRef.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 2.5) * 0.15);
  });

  return (
    <group>
      <DockingCollar />
      <mesh position={[0.22, 0, 0]} rotation={ALONG_X} material={PB.hull}>
        <cylinderGeometry args={[0.035, 0.05, 0.3, 6]} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <group key={i} position={[0.26, 0, 0]} rotation={[(i * Math.PI * 2) / 3, 0, 0]}>
          <mesh position={[0, 0.08, 0]} material={PB.hullDark}>
            <boxGeometry args={[0.18, 0.1, 0.015]} />
          </mesh>
        </group>
      ))}
      <mesh ref={emitterRef} position={[0.44, 0, 0]} material={M.glowCyan}>
        <icosahedronGeometry args={[0.07, 0]} />
      </mesh>
    </group>
  );
}
