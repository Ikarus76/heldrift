import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MeshBasicMaterial, type Mesh } from 'three';
import { getConstructionProgress, type ConstructionJob } from '../../simulation/index.ts';
import { getRenderSimTime } from '../../store/simClock.ts';
import { GLOW } from '../colors.ts';
import { createFresnelSkin } from '../materials/fresnelMaterial.ts';
import { SLOT_TRANSFORMS } from './stationLayout.ts';

const LENGTH = 0.7;
const START_X = 0.06;

/**
 * Holographic placeholder for a module under construction (fills up with
 * progress). Stage-5 commit B: the solid fill became a fresnel-skinned
 * physical material (bright grazing edges, alpha ramp) — still additive and
 * depth-write-free, so it stays readable as a hologram.
 */
export function ConstructionHologram({ job, active }: { job: ConstructionJob; active: boolean }) {
  const transform = SLOT_TRANSFORMS[job.slot];
  const fillRef = useRef<Mesh>(null);

  const frameMaterial = useMemo(
    () =>
      new MeshBasicMaterial({
        color: active ? GLOW.cyanSoft : GLOW.amberSoft,
        wireframe: true,
        transparent: true,
        opacity: 0.5,
        toneMapped: false,
        depthWrite: false,
      }),
    [active],
  );
  const fillMaterial = useMemo(
    () => createFresnelSkin({ color: GLOW.cyanSoft, opacity: 0.22, rimStrength: 0.75, power: 2.4 }),
    [],
  );
  useEffect(() => () => frameMaterial.dispose(), [frameMaterial]);
  useEffect(() => () => fillMaterial.dispose(), [fillMaterial]);

  useFrame(({ clock }) => {
    frameMaterial.opacity = (active ? 0.45 : 0.2) + Math.sin(clock.elapsedTime * 4) * 0.15;
    const fill = fillRef.current;
    if (!fill) return;
    const progress = active ? getConstructionProgress(job, getRenderSimTime()) : 0;
    fill.visible = progress > 0.001;
    fill.scale.x = Math.max(0.001, progress);
    fill.position.x = START_X + (LENGTH * progress) / 2;
  });

  if (!transform) return null;
  return (
    <group position={transform.position} rotation={transform.rotation} scale={transform.scale}>
      <mesh position={[START_X + LENGTH / 2, 0, 0]} material={frameMaterial}>
        <boxGeometry args={[LENGTH, 0.22, 0.22, 3, 1, 1]} />
      </mesh>
      <mesh ref={fillRef} material={fillMaterial}>
        <boxGeometry args={[LENGTH, 0.2, 0.2]} />
      </mesh>
    </group>
  );
}
