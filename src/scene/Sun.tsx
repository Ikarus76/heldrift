import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BackSide, type Mesh } from 'three';
import { hdr } from './colors.ts';

export const SUN_RADIUS = 7;

const CORE_COLOR = hdr('#ffd08a', 4);
const SHELL_COLOR = hdr('#ff8a3d', 2.2);
const HALO_COLOR = hdr('#ff9a4a', 1);

/** Central star: emissive core (bloom), rotating low-poly corona and the system light. */
export function Sun() {
  const shellRef = useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (!shellRef.current) return;
    shellRef.current.rotation.y += delta * 0.05;
    shellRef.current.rotation.x += delta * 0.02;
  });

  return (
    <group>
      <mesh>
        <icosahedronGeometry args={[SUN_RADIUS, 2]} />
        <meshBasicMaterial color={CORE_COLOR} toneMapped={false} />
      </mesh>
      <mesh ref={shellRef} scale={1.18}>
        <icosahedronGeometry args={[SUN_RADIUS, 1]} />
        <meshBasicMaterial color={SHELL_COLOR} wireframe transparent opacity={0.35} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh scale={1.7}>
        <sphereGeometry args={[SUN_RADIUS, 24, 16]} />
        <meshBasicMaterial
          color={HALO_COLOR}
          transparent
          opacity={0.07}
          side={BackSide}
          blending={AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <pointLight color="#fff0d8" intensity={2.6} decay={0} />
    </group>
  );
}
