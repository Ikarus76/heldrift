import { useLayoutEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D, type Group, type InstancedMesh } from 'three';
import { BODIES } from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { createRng, gaussian } from '../utils/noise.ts';

const ASTEROID_COUNT = 900;
const BELT_HALF_WIDTH = 3.2;
const BELT_HALF_HEIGHT = 0.7;

/**
 * Decorative instanced asteroid field around the Kessler orbit. It co-rotates
 * with the Kessler anchor body, which is the actual (clickable) game target.
 */
export function AsteroidBelt() {
  const orbit = BODIES.kessler.orbit;
  const meshRef = useRef<InstancedMesh>(null);
  const spinRef = useRef<Group>(null);

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const rng = createRng(1337);
    const dummy = new Object3D();
    const color = new Color();

    for (let i = 0; i < ASTEROID_COUNT; i++) {
      const angle = rng() * Math.PI * 2;
      const radius = orbit.semiMajorAxis + gaussian(rng) * BELT_HALF_WIDTH * 0.5;
      dummy.position.set(Math.cos(angle) * radius, gaussian(rng) * BELT_HALF_HEIGHT * 0.5, Math.sin(angle) * radius);
      dummy.rotation.set(rng() * Math.PI * 2, rng() * Math.PI * 2, rng() * Math.PI * 2);
      const size = 0.12 + rng() ** 3 * 0.8;
      dummy.scale.set(size * (0.7 + rng() * 0.6), size * (0.6 + rng() * 0.5), size);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.setHSL(0.07 + rng() * 0.04, 0.12 + rng() * 0.1, 0.22 + rng() * 0.2);
      mesh.setColorAt(i, color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [orbit.semiMajorAxis]);

  useFrame(() => {
    if (spinRef.current) spinRef.current.rotation.y = -(getRenderSimTime() / orbit.period) * Math.PI * 2;
  });

  return (
    <group rotation={[orbit.inclination, 0, 0]}>
      <group ref={spinRef}>
        <instancedMesh ref={meshRef} args={[undefined, undefined, ASTEROID_COUNT]} raycast={() => null}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial flatShading roughness={0.95} metalness={0.05} />
        </instancedMesh>
      </group>
    </group>
  );
}
