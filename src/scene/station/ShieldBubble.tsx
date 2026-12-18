import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, type MeshBasicMaterial } from 'three';
import { GLOW } from '../colors.ts';
import { createFresnelSkin } from '../materials/fresnelMaterial.ts';
import { SHIELD_RADIUS } from './stationLayout.ts';
import { STATION_ENVELOPE_RADIUS } from './stationVisual.ts';

/*
 * Commit B — GLB alignment: the station grew to the Tripo GLB silhouette
 * (tower 1.60 tall, ring 0.62, module tips ~1.34 out). The bubble radius is
 * now the larger of the frozen SHIELD_RADIUS and the measured station
 * envelope (see stationVisual.ts) so it wraps the WHOLE station, not just
 * the old primitive core. Both currently resolve to SHIELD_RADIUS = 1.6 —
 * kept as an explicit max() so future GLB/metric changes re-derive safely.
 */
const BUBBLE_RADIUS = Math.max(SHIELD_RADIUS, STATION_ENVELOPE_RADIUS);

/**
 * Energy shield around the station (visible once a Shield Generator is
 * online). Stage-5 commit B: the soft inner dome now uses the fresnel skin
 * (rim-bright, alpha ramps toward grazing angles) while the hex-wireframe
 * overlay and slow rotation stay as before. Pulse amplitude kept subtle.
 */
export function ShieldBubble() {
  const groupRef = useRef<Group>(null);
  const wireRef = useRef<MeshBasicMaterial>(null);
  const skinMaterial = useRef(
    createFresnelSkin({ color: '#3ee8ff', opacity: 0.05, rimStrength: 0.55, power: 2.9 }),
  );

  useEffect(() => () => skinMaterial.current.dispose(), []);

  useFrame(({ clock }, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.1;
    if (wireRef.current) wireRef.current.opacity = 0.16 + Math.sin(clock.elapsedTime * 1.8) * 0.06;
    skinMaterial.current.opacity = 0.045 + Math.sin(clock.elapsedTime * 1.8) * 0.015;
  });

  return (
    <group ref={groupRef}>
      <mesh raycast={() => null}>
        <icosahedronGeometry args={[BUBBLE_RADIUS, 1]} />
        <meshBasicMaterial
          ref={wireRef}
          color={GLOW.cyanSoft}
          wireframe
          transparent
          opacity={0.18}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <mesh raycast={() => null} material={skinMaterial.current}>
        <icosahedronGeometry args={[BUBBLE_RADIUS * 0.99, 2]} />
      </mesh>
    </group>
  );
}
