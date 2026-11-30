import { BufferAttribute, Color, IcosahedronGeometry, type BufferGeometry } from 'three';
import { fbm3 } from './noise.ts';

export interface SurfaceSample {
  /** Raw terrain noise in [0, 1]. */
  height: number;
  /** -1 (south pole) .. 1 (north pole). */
  latitude: number;
  /** Secondary detail noise in [0, 1]. */
  detail: number;
}

export interface PlanetSurfaceOptions {
  detail: number;
  seed: number;
  noiseScale: number;
  /** Relative radial displacement amplitude. */
  displacement: number;
  /** Heights below this value are flattened (oceans). */
  seaLevel?: number;
  octaves?: number;
  colorize: (sample: SurfaceSample, target: Color) => void;
}

/**
 * Builds a flat-shaded, vertex-coloured low-poly planet. IcosahedronGeometry is
 * non-indexed, so every face owns its vertices: displacement is a pure function
 * of the vertex direction (no cracks) and each face gets one solid colour.
 */
export function createPlanetGeometry(radius: number, options: PlanetSurfaceOptions): BufferGeometry {
  const geometry = new IcosahedronGeometry(1, options.detail);
  const position = geometry.getAttribute('position') as BufferAttribute;
  const count = position.count;

  const heights = new Float32Array(count);
  const latitudes = new Float32Array(count);
  const details = new Float32Array(count);
  const seaLevel = options.seaLevel ?? 0;

  for (let i = 0; i < count; i++) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const s = options.noiseScale;
    const height = fbm3(x * s + 11.3, y * s + 7.1, z * s + 3.7, options.seed, options.octaves ?? 4);
    heights[i] = height;
    latitudes[i] = y;
    details[i] = fbm3(x * s * 3.1, y * s * 3.1, z * s * 3.1, options.seed + 999, 2);

    const effective = Math.max(height, seaLevel);
    const r = radius * (1 + (effective - 0.5) * options.displacement);
    position.setXYZ(i, x * r, y * r, z * r);
  }

  const colors = new Float32Array(count * 3);
  const color = new Color();
  for (let face = 0; face < count; face += 3) {
    options.colorize(
      {
        height: (heights[face] + heights[face + 1] + heights[face + 2]) / 3,
        latitude: (latitudes[face] + latitudes[face + 1] + latitudes[face + 2]) / 3,
        detail: (details[face] + details[face + 1] + details[face + 2]) / 3,
      },
      color,
    );
    for (let v = 0; v < 3; v++) {
      colors[(face + v) * 3] = color.r;
      colors[(face + v) * 3 + 1] = color.g;
      colors[(face + v) * 3 + 2] = color.b;
    }
  }

  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}
