import { useMemo } from 'react';
import { Line } from '@react-three/drei';
import { Vector3 } from 'three';
import { BODIES, getSystemForBody, sampleOrbit, type BodyId } from '../../simulation/index.ts';
import { useUiStore } from '../../store/uiStore.ts';
import { BODY_VISUALS } from '../bodyVisuals.ts';

/** Static ellipse showing the body's orbit; highlighted when the body is selected. */
export function OrbitLine({ bodyId }: { bodyId: BodyId }) {
  const points = useMemo(() => {
    // Orbits live in the owning system's frame: translate by its world origin.
    const origin = getSystemForBody(bodyId).worldOrigin;
    return sampleOrbit(BODIES[bodyId].orbit, 256).map(
      (p) => new Vector3(p.x + origin.x, p.y + origin.y, p.z + origin.z),
    );
  }, [bodyId]);
  const isSelected = useUiStore((s) => s.selectedBodyId === bodyId);
  const isHovered = useUiStore((s) => s.hoveredBodyId === bodyId);
  const accent = BODY_VISUALS[bodyId].accent;

  return (
    <Line
      points={points}
      color={isSelected || isHovered ? accent : '#5c7a99'}
      lineWidth={isSelected ? 1.6 : 1}
      transparent
      opacity={isSelected ? 0.85 : isHovered ? 0.6 : 0.22}
      depthWrite={false}
    />
  );
}
