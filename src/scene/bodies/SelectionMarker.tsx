import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { DoubleSide, type Mesh } from 'three';
import { GLOW } from '../colors.ts';

interface SelectionMarkerProps {
  radius: number;
  mode: 'selected' | 'hovered' | null;
}

/** Rotating hexagonal ring that always faces the camera. */
export function SelectionMarker({ radius, mode }: SelectionMarkerProps) {
  const ringRef = useRef<Mesh>(null);

  useFrame((_, delta) => {
    if (ringRef.current) ringRef.current.rotation.z += delta * 0.6;
  });

  if (!mode) return null;
  const selected = mode === 'selected';

  return (
    <Billboard>
      <mesh ref={ringRef}>
        <ringGeometry args={[radius * 1.45, radius * (selected ? 1.53 : 1.5), 6]} />
        <meshBasicMaterial
          color={selected ? GLOW.cyan : GLOW.amberSoft}
          transparent
          opacity={selected ? 0.95 : 0.6}
          side={DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </Billboard>
  );
}
