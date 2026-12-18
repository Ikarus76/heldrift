import { useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { StationModule } from '../../simulation/index.ts';
import { MODULE_MESHES } from './modules/index.ts';
import { SLOT_TRANSFORMS } from './stationLayout.ts';
import { MODULE_SCALE_FACTOR, MODULE_WALL_OFFSET } from './stationVisual.ts';

const MOUNT_DURATION = 0.9;

/** Ease-out with a slight overshoot – modules "snap" into their dock. */
function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function MountAnimation({ children }: { children: ReactNode }) {
  const groupRef = useRef<Group>(null);
  const startedAt = useRef<number | null>(null);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;
    startedAt.current ??= clock.elapsedTime;
    const progress = Math.min(1, (clock.elapsedTime - startedAt.current) / MOUNT_DURATION);
    group.scale.setScalar(Math.max(0.0001, easeOutBack(progress)));
  });

  return (
    <group ref={groupRef} scale={0.0001}>
      {children}
    </group>
  );
}

/** A completed module attached to its docking slot. */
export function DockedModule({ module }: { module: StationModule }) {
  const transform = SLOT_TRANSFORMS[module.slot];
  const ModuleMesh = MODULE_MESHES[module.type];
  if (!transform) return null;

  return (
    <group position={transform.position} rotation={transform.rotation} scale={transform.scale}>
      {/*
       * Commit B — GLB alignment: modules were authored against the old
       * primitive core; MODULE_SCALE_FACTOR (from the GLB bounding box, see
       * stationVisual.ts) keeps every module body smaller than the GLB tower
       * drum, and MODULE_WALL_OFFSET shifts the whole module outward along
       * its slot (+x) direction past the GLB ring lip so nothing clips.
       * Slot transforms themselves stay frozen in stationLayout.ts.
       */}
      <group position={[MODULE_WALL_OFFSET, 0, 0]} scale={MODULE_SCALE_FACTOR}>
        <MountAnimation>
          <ModuleMesh />
        </MountAnimation>
      </group>
    </group>
  );
}
