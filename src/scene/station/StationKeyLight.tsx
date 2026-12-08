import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DirectionalLight, Object3D, Vector3 } from 'three';
import type { BodyId } from '../../simulation/index.ts';
import { STAR_SYSTEMS } from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { getStationWorldPosition } from './stationLayout.ts';

const HOME_SYSTEM = STAR_SYSTEMS[0];

/**
 * Distance of the shadow light from the station. Small enough that a 1024²
 * ortho shadow map resolves cm-scale bolts, big enough to stay outside the
 * station's near-field clutter.
 */
const KEY_DISTANCE = 60;

const SUN_DIR = new Vector3();
const STATION_POS = new Vector3();

/**
 * A single cheap shadow-casting directional light that tracks the HOME sun
 * (system index 0): rendered as a child of the station group, whose outer
 * transform is translation-only, so a world-space sun direction doubles as a
 * local position. Remote systems get the existing non-shadow point lights.
 *
 * Renders station-grade self-shadowing (struts over panels, ring over core)
 * for one 1024² map — no cube-map shadow lights anywhere.
 */
export function StationKeyLight({ homeBodyId }: { homeBodyId: BodyId }) {
  const lightRef = useRef<DirectionalLight>(null);
  const target = useMemo(() => new Object3D(), []);

  useEffect(() => {
    const light = lightRef.current;
    if (!light) return;
    light.target = target;
    light.shadow.camera.updateProjectionMatrix();
  }, [target]);

  useFrame(() => {
    const light = lightRef.current;
    if (!light) return;
    getStationWorldPosition(homeBodyId, getRenderSimTime(), STATION_POS);
    SUN_DIR.set(HOME_SYSTEM.worldOrigin.x, HOME_SYSTEM.worldOrigin.y, HOME_SYSTEM.worldOrigin.z);
    SUN_DIR.sub(STATION_POS).normalize();
    // outer station group only translates → local == world offset
    light.position.copy(SUN_DIR).multiplyScalar(KEY_DISTANCE);
  });

  return (
    <>
      <primitive object={target} />
      <directionalLight
        ref={lightRef}
        castShadow
        color="#fff0d8"
        intensity={1.35}
        position={[KEY_DISTANCE, KEY_DISTANCE * 0.3, 0]}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-2.6}
        shadow-camera-right={2.6}
        shadow-camera-top={2.6}
        shadow-camera-bottom={-2.6}
        shadow-camera-near={KEY_DISTANCE - 10}
        shadow-camera-far={KEY_DISTANCE + 10}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
    </>
  );
}
