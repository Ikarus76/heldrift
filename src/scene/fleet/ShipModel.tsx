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
    case 'frigate':
      return (
        <group>
          {/* Main armoured spine */}
          <mesh material={M.hullDark}>
            <boxGeometry args={[0.28, 0.2, 0.92]} />
          </mesh>
          {/* Twin forward plasma prongs */}
          {[-0.12, 0.12].map((x) => (
            <mesh key={`prong-${x}`} position={[x, -0.02, 0.55]} material={M.hull}>
              <boxGeometry args={[0.08, 0.1, 0.34]} />
            </mesh>
          ))}
          {/* Elevated command bridge */}
          <mesh position={[0, 0.16, -0.08]} material={M.hull}>
            <boxGeometry args={[0.18, 0.12, 0.28]} />
          </mesh>
          <mesh position={[0, 0.19, 0.07]} material={M.glowCyan}>
            <boxGeometry args={[0.12, 0.03, 0.03]} />
          </mesh>
          {/* Broadside weapon sponsons */}
          {[-0.26, 0.26].map((x) => (
            <group key={`pod-${x}`} position={[x, 0, 0.05]}>
              <mesh material={M.hullAccent}>
                <boxGeometry args={[0.24, 0.08, 0.36]} />
              </mesh>
              <mesh position={[0, 0, 0.2]} material={M.glowViolet}>
                <octahedronGeometry args={[0.04, 0]} />
              </mesh>
            </group>
          ))}
          {/* Twin heavy thrusters */}
          {[-0.1, 0.1].map((x) => (
            <mesh key={`eng-${x}`} position={[x, 0, -0.5]} material={engineMaterial}>
              <octahedronGeometry args={[0.09, 0]} />
            </mesh>
          ))}
        </group>
      );
  }
}
