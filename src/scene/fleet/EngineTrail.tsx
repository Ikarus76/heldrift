import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector3,
  type Object3D,
} from 'three';

const TRAIL_POINTS = 56;
const BASE_SPACING = 0.22;

const vertexShader = /* glsl */ `
  attribute float aAge;
  uniform float uSize;
  uniform float uScale;
  varying float vAge;
  void main() {
    vAge = aAge;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = min(48.0, uSize * uScale * (1.0 - aAge * 0.85) * (10.0 / -mvPosition.z));
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColor;
  varying float vAge;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float alpha = smoothstep(0.5, 0.0, d) * pow(1.0 - vAge, 1.6);
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

/**
 * Glowing exhaust trail: a ring buffer of recent world positions rendered as
 * additive, fading point sprites (bloom turns them into a soft streak).
 */
export function EngineTrail({ targetRef, color }: { targetRef: RefObject<Object3D | null>; color: Color }) {
  const history = useRef<Vector3[]>([]);
  const current = useMemo(() => new Vector3(), []);

  const { points, geometry, material } = useMemo(() => {
    const geometry = new BufferGeometry();
    const ages = new Float32Array(TRAIL_POINTS);
    for (let i = 0; i < TRAIL_POINTS; i++) ages[i] = i / (TRAIL_POINTS - 1);
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(TRAIL_POINTS * 3), 3));
    geometry.setAttribute('aAge', new BufferAttribute(ages, 1));
    geometry.setDrawRange(0, 0);

    const material = new ShaderMaterial({
      uniforms: {
        uColor: { value: new Color() },
        uSize: { value: 60 },
        uScale: { value: 1 },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    const points = new Points(geometry, material);
    points.frustumCulled = false;
    return { points, geometry, material };
  }, []);

  useEffect(() => {
    (material.uniforms.uColor.value as Color).copy(color);
  }, [color, material]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const target = targetRef.current;
    if (!target) return;
    target.getWorldPosition(current);
    const scale = target.scale.x;
    const trail = history.current;

    if (trail.length === 0 || trail[0].distanceTo(current) > BASE_SPACING * scale) {
      trail.unshift(current.clone());
      if (trail.length > TRAIL_POINTS - 1) trail.pop();
    }

    const attribute = geometry.getAttribute('position') as BufferAttribute;
    attribute.setXYZ(0, current.x, current.y, current.z);
    trail.forEach((p, i) => attribute.setXYZ(i + 1, p.x, p.y, p.z));
    attribute.needsUpdate = true;
    geometry.setDrawRange(0, trail.length + 1);
    material.uniforms.uScale.value = scale;
  });

  return <primitive object={points} />;
}
