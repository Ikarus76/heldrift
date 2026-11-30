import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BackSide, type Group, type MeshBasicMaterial } from 'three';
import { GLOW } from '../colors.ts';
import { SHIELD_RADIUS } from './stationLayout.ts';

/** Low-poly energy shield around the station (visible once a Shield Generator is online). */
export function ShieldBubble() {
  const groupRef = useRef<Group>(null);
  const wireRef = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }, delta) => {
    if (groupRef.current) groupRef.current.rotation.y += delta * 0.1;
    if (wireRef.current) wireRef.current.opacity = 0.16 + Math.sin(clock.elapsedTime * 1.8) * 0.06;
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
      <mesh raycast={() => null}>
        <icosahedronGeometry args={[SHIELD_RADIUS * 0.99, 2]} />
        <meshBasicMaterial
          color="#3ee8ff"
          transparent
          opacity={0.05}
          side={BackSide}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
