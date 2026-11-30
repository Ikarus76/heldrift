import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { MATERIALS as M } from '../station/materials.ts';

interface OutpostRingProps {
  planetRadius: number;
  level: number;
}

/**
 * Low-poly hostile orbital blockade sentinel + tactical ring rendered around
 * planets whose autonomous outpost is currently active.
 */
export function OutpostRing({ planetRadius, level }: OutpostRingProps) {
  const orbitRef = useRef<Group>(null);
  const orbitRadius = planetRadius * 1.55 + 0.55;

  useFrame((_, delta) => {
    if (orbitRef.current) orbitRef.current.rotation.y -= delta * (0.45 + level * 0.08);
  });

  return (
    <group rotation={[0.32, 0, -0.22]}>
      {/* Faint crimson blockade orbit */}
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[orbitRadius, 0.018, 4, 48]} />
        <meshBasicMaterial color="#ff5470" transparent opacity={0.35} depthWrite={false} />
      </mesh>

      {/* Orbiting hostile bastion satellite */}
      <group ref={orbitRef}>
        <group position={[orbitRadius, 0, 0]}>
          <mesh material={M.hullDark} raycast={() => null}>
            <octahedronGeometry args={[0.22 + level * 0.04, 0]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.glowRed} raycast={() => null}>
            <torusGeometry args={[0.32 + level * 0.04, 0.022, 4, 6]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
