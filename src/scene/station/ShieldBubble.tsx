import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, type MeshBasicMaterial } from 'three';
import { GLOW } from '../colors.ts';
import { createFresnelSkin } from '../materials/fresnelMaterial.ts';
import { SHIELD_RADIUS } from './stationLayout.ts';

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
        <icosahedronGeometry args={[SHIELD_RADIUS, 1]} />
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
        <icosahedronGeometry args={[SHIELD_RADIUS * 0.99, 2]} />
      </mesh>
    </group>
  );
}
