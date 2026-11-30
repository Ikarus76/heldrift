import type { Material } from 'three';
import type { ShipType } from '../../simulation/index.ts';
import { MATERIALS as M } from '../station/materials.ts';

/* Ship models face +z (Object3D.lookAt convention). */

const NOSE_FORWARD: [number, number, number] = [Math.PI / 2, 0, 0];

export function ShipModel({ type, engineMaterial }: { type: ShipType; engineMaterial: Material }) {
  switch (type) {
    case 'scout':
      return (
        <group>
          <mesh rotation={NOSE_FORWARD} material={M.hull}>
            <coneGeometry args={[0.14, 0.55, 4]} />
          </mesh>
          <mesh position={[0, 0, -0.3]} material={engineMaterial}>
            <octahedronGeometry args={[0.07, 0]} />
          </mesh>
        </group>
      );
    case 'freighter':
      return (
        <group>
          <mesh material={M.hullAccent}>
            <boxGeometry args={[0.3, 0.22, 0.6]} />
          </mesh>
          <mesh position={[0, 0.07, 0.34]} material={M.hull}>
            <boxGeometry args={[0.16, 0.1, 0.12]} />
          </mesh>
          {[-0.08, 0.08].map((x) => (
            <mesh key={x} position={[x, 0, -0.33]} material={engineMaterial}>
              <octahedronGeometry args={[0.06, 0]} />
            </mesh>
          ))}
        </group>
      );
    case 'corvette':
      return (
        <group>
          <mesh scale={[0.6, 0.35, 1.4]} material={M.hullDark}>
            <octahedronGeometry args={[0.3, 0]} />
          </mesh>
          <mesh position={[0, 0, -0.08]} material={M.hull}>
            <boxGeometry args={[0.7, 0.03, 0.18]} />
          </mesh>
          <mesh position={[0, 0, 0.42]} material={M.glowRed}>
            <octahedronGeometry args={[0.03, 0]} />
          </mesh>
          <mesh position={[0, 0, -0.43]} material={engineMaterial}>
            <octahedronGeometry args={[0.08, 0]} />
          </mesh>
        </group>
      );
  }
}
