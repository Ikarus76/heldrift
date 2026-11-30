import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { MATERIALS as M } from '../station/materials.ts';

interface ColonyRingProps {
  planetRadius: number;
  level: number;
}

/**
 * Low-poly orbital colony hub rendered around player-colonized worlds.
 * Additional habitat pods appear around the hub as `level` increases (1..5).
 */
export function ColonyRing({ planetRadius, level }: ColonyRingProps) {
  const orbitRef = useRef<Group>(null);
  const hubSpinRef = useRef<Group>(null);
  const orbitRadius = planetRadius * 1.5 + 0.5;
  const podCount = Math.min(4, Math.max(0, level - 1));

  useFrame((_, delta) => {
    if (orbitRef.current) orbitRef.current.rotation.y += delta * 0.35;
    if (hubSpinRef.current) hubSpinRef.current.rotation.y += delta * 0.5;
  });

  return (
    <group rotation={[-0.24, 0, 0.18]}>
      {/* Emerald orbital trajectory */}
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
        <torusGeometry args={[orbitRadius, 0.018, 4, 48]} />
        <meshBasicMaterial color="#5dffa8" transparent opacity={0.38} depthWrite={false} />
      </mesh>

      {/* Orbiting modular colony hub */}
      <group ref={orbitRef}>
        <group position={[orbitRadius, 0, 0]} ref={hubSpinRef} scale={0.95 + level * 0.06}>
          <mesh material={M.hull} raycast={() => null}>
            <cylinderGeometry args={[0.12, 0.12, 0.45, 8]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.hullDark} raycast={() => null}>
            <torusGeometry args={[0.3, 0.025, 4, 16]} />
          </mesh>
          <mesh position={[0, 0.14, 0]} material={M.glowGreen} scale={[1, 0.2, 1]} raycast={() => null}>
            <cylinderGeometry args={[0.13, 0.13, 0.1, 8]} />
          </mesh>
          {/* Twin solar wings */}
          {[-0.42, 0.42].map((x) => (
            <mesh key={x} position={[x, 0, 0]} material={M.solarPanel} raycast={() => null}>
              <boxGeometry args={[0.26, 0.012, 0.16]} />
            </mesh>
          ))}
          {/* Extra radial storage/extractor pods unlocked per colony upgrade level */}
          {Array.from({ length: podCount }, (_, i) => {
            const angle = (i * Math.PI) / 2 + Math.PI / 4;
            return (
              <mesh
                key={i}
                position={[Math.cos(angle) * 0.3, 0, Math.sin(angle) * 0.3]}
                material={M.tank}
                raycast={() => null}
              >
                <icosahedronGeometry args={[0.075, 0]} />
              </mesh>
            );
          })}
        </group>
      </group>
    </group>
  );
}
