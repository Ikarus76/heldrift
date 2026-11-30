import { useMemo } from 'react';
import { BackSide, ShaderMaterial } from 'three';

const vertexShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vDirection;
  void main() {
    vec3 d = normalize(vDirection);
    // Faint galactic band plus two soft nebula glows.
    float band = exp(-pow(d.y * 3.2 + sin(d.x * 2.3 + d.z * 1.7) * 0.45, 2.0));
    float nebulaA = pow(max(0.0, dot(d, normalize(vec3(-0.6, 0.25, -0.75)))), 5.0);
    float nebulaB = pow(max(0.0, dot(d, normalize(vec3(0.7, -0.15, 0.5)))), 7.0);
    vec3 color = vec3(0.006, 0.009, 0.02);
    color += vec3(0.035, 0.03, 0.07) * band;
    color += vec3(0.0, 0.06, 0.09) * nebulaA;
    color += vec3(0.09, 0.03, 0.08) * nebulaB;
    gl_FragColor = vec4(color, 1.0);
  }
`;

/** Procedural sky sphere behind the star field (no textures). */
export function SpaceBackdrop() {
  const material = useMemo(
    () => new ShaderMaterial({ vertexShader, fragmentShader, side: BackSide, depthWrite: false }),
    [],
  );
  return (
    <mesh material={material} renderOrder={-1} raycast={() => null}>
      <sphereGeometry args={[1600, 32, 16]} />
    </mesh>
  );
}
