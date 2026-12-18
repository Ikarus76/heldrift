import { useEffect, useState } from 'react';
import type { Material, Object3D } from 'three';
import type { ShipType } from '../../simulation/index.ts';
import { MATERIALS as M } from '../station/materials.ts';
import { SHIP_ASSETS, loadShipInstance } from './shipAssets.ts';

/* Ship models face +z (Object3D.lookAt convention). */

const NOSE_FORWARD: [number, number, number] = [Math.PI / 2, 0, 0];

/*
 * GLB ship instance (probe / freighter / corvette). Renders the cached GLB
 * clone once loaded; renders `null` (caller falls back to the primitive
 * model) while loading or on failure. NOTE (framerate sanity): each
 * instance is a full GLB mesh set — with many fleet markers on screen this
 * multiplies draw calls and the 300k+ tri assets are re-rasterised every
 * frame. Fine for MVP; if frametimes suffer later, consider instancing or
 * a decimated LOD pass — deliberately not forced here.
 */
function GlbShipModel({ type }: { type: ShipType }) {
  const asset = SHIP_ASSETS[type];
  const [model, setModel] = useState<Object3D | null>(null);

  useEffect(() => {
    if (!asset) return;
    let cancelled = false;
    loadShipInstance(asset.url).then((instance) => {
      if (!cancelled) setModel(instance);
    });
    return () => {
      cancelled = true;
    };
  }, [asset]);

  if (!asset || !model) return null;
  return (
    <group rotation={[0, asset.yaw, 0]} scale={asset.scale} position={[0, asset.offsetY, 0]}>
      <primitive object={model} />
    </group>
  );
}

export function ShipModel({ type, engineMaterial }: { type: ShipType; engineMaterial: Material }) {
  switch (type) {
    case 'probe':
    case 'freighter':
    case 'corvette':
      return <GlbShipModel type={type} />;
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
    case 'colonyShip':
      return (
        <group>
          {/* Central habitat spine */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={M.hull}>
            <cylinderGeometry args={[0.16, 0.2, 0.95, 8]} />
          </mesh>
          {/* Biodome core */}
          <mesh position={[0, 0.04, 0.08]} material={M.tank}>
            <icosahedronGeometry args={[0.22, 1]} />
          </mesh>
          <mesh position={[0, 0.04, 0.08]} rotation={[Math.PI / 2, 0, 0]} material={M.glowGreen}>
            <torusGeometry args={[0.23, 0.018, 4, 12]} />
          </mesh>
          {/* Solar / radiator sails */}
          {[-0.32, 0.32].map((x) => (
            <mesh key={`sail-${x}`} position={[x, 0, -0.05]} material={M.solarPanel}>
              <boxGeometry args={[0.3, 0.015, 0.42]} />
            </mesh>
          ))}
          {/* Forward command prow */}
          <mesh position={[0, 0, 0.56]} rotation={NOSE_FORWARD} material={M.hullAccent}>
            <coneGeometry args={[0.13, 0.24, 6]} />
          </mesh>
          {/* Triple ark thrusters */}
          {[-0.11, 0, 0.11].map((x) => (
            <mesh key={`ark-eng-${x}`} position={[x, 0, -0.52]} material={engineMaterial}>
              <octahedronGeometry args={[0.075, 0]} />
            </mesh>
          ))}
        </group>
      );
  }
}
