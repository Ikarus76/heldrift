import { Color } from 'three';
import type { BodyId } from '../simulation/index.ts';
import { BODY_ACCENTS } from '../theme.ts';
import type { PlanetSurfaceOptions } from './utils/planetGeometry.ts';

export interface BodyVisual {
  surface: PlanetSurfaceOptions;
  emissive?: string;
  emissiveIntensity?: number;
  atmosphere?: { color: string; scale: number; opacity: number };
  ring?: { inner: number; outer: number; color: string; opacity: number };
  /** Accent colour for labels, orbit lines and HUD markers. */
  accent: string;
}

const palette = (hex: string) => new Color(hex);
const C = {
  lava: palette('#ff7a26'),
  lavaCrust: palette('#5a2a1a'),
  basalt: palette('#2b1d1a'),
  deepOcean: palette('#17497f'),
  ocean: palette('#2a78c2'),
  sand: palette('#d8c58a'),
  grass: palette('#3f9a5a'),
  forest: palette('#2c7346'),
  rock: palette('#7d7a6a'),
  snow: palette('#eef4ff'),
  asteroidDark: palette('#4f4740'),
  asteroidLight: palette('#9a8f80'),
  bandA: palette('#d9a066'),
  bandB: palette('#f2d7a6'),
  bandC: palette('#b9774a'),
  bandD: palette('#8d5a3c'),
  iceDeep: palette('#6aa7d1'),
  ice: palette('#cfe6f5'),
  iceBright: palette('#ffffff'),
};

/** Visual-only configuration per body (kept out of the simulation layer). */
export const BODY_VISUALS: Record<BodyId, BodyVisual> = {
  cinder: {
    accent: BODY_ACCENTS.cinder,
    emissive: '#ff4a0a',
    emissiveIntensity: 0.25,
    surface: {
      detail: 3,
      seed: 17,
      noiseScale: 2.2,
      displacement: 0.18,
      colorize: ({ height }, target) => {
        if (height < 0.4) target.copy(C.lava);
        else if (height < 0.5) target.copy(C.lavaCrust);
        else target.copy(C.basalt);
      },
    },
  },
  aurora: {
    accent: BODY_ACCENTS.aurora,
    atmosphere: { color: '#5fc8ff', scale: 1.1, opacity: 0.16 },
    surface: {
      detail: 5,
      seed: 42,
      noiseScale: 1.6,
      displacement: 0.12,
      seaLevel: 0.5,
      colorize: ({ height, latitude, detail }, target) => {
        if (Math.abs(latitude) > 0.84) target.copy(C.snow);
        else if (height < 0.42) target.copy(C.deepOcean);
        else if (height < 0.5) target.copy(C.ocean);
        else if (height < 0.53) target.copy(C.sand);
        else if (height < 0.64) target.copy(detail > 0.5 ? C.grass : C.forest);
        else if (height < 0.72) target.copy(C.rock);
        else target.copy(C.snow);
      },
    },
  },
  kessler: {
    accent: BODY_ACCENTS.kessler,
    surface: {
      detail: 1,
      seed: 7,
      noiseScale: 1.4,
      displacement: 0.7,
      colorize: ({ height, detail }, target) => {
        target.copy(C.asteroidDark).lerp(C.asteroidLight, Math.min(1, height * 0.7 + detail * 0.4));
      },
    },
  },
  tethys: {
    accent: BODY_ACCENTS.tethys,
    ring: { inner: 1.45, outer: 2.25, color: '#d9b98a', opacity: 0.5 },
    surface: {
      detail: 4,
      seed: 99,
      noiseScale: 1.2,
      displacement: 0.02,
      colorize: ({ latitude, height }, target) => {
        const band = Math.sin(latitude * 13 + (height - 0.5) * 4);
        if (band > 0.55) target.copy(C.bandB);
        else if (band > 0) target.copy(C.bandA);
        else if (band > -0.6) target.copy(C.bandC);
        else target.copy(C.bandD);
      },
    },
  },
  nyx: {
    accent: BODY_ACCENTS.nyx,
    surface: {
      detail: 3,
      seed: 5,
      noiseScale: 2,
      displacement: 0.12,
      colorize: ({ height }, target) => {
        if (height < 0.44) target.copy(C.iceDeep);
        else if (height < 0.6) target.copy(C.ice);
        else target.copy(C.iceBright);
      },
    },
  },
};
