import type { ColonizableBodyId, ResourceAmounts, SimSeconds } from '../types.ts';

export interface ColonyWorldProfile {
  bodyId: ColonizableBodyId;
  /** Base resource extraction per sim second at Colony Hub Level 1. */
  baseProduction: ResourceAmounts;
  /** Cost to upgrade from Level 1 -> Level 2 (scales per level). */
  baseUpgradeCost: ResourceAmounts;
  baseUpgradeDuration: SimSeconds;
}

export const COLONIZABLE_BODIES: readonly ColonizableBodyId[] = ['kessler', 'cinder', 'tethys', 'nyx'];

/**
 * Planetary extraction profiles for orbital colonies. Each world specializes in
 * distinct resources, rewarding multi-planet expansion and freighter logistics.
 */
export const COLONY_PROFILES: Record<ColonizableBodyId, ColonyWorldProfile> = {
  kessler: {
    bodyId: 'kessler',
    baseProduction: { alloys: 2.4, helium3: 0.35, quantumCores: 0.01, navData: 0.03 },
    baseUpgradeCost: { alloys: 260, helium3: 90, quantumCores: 8, navData: 6 },
    baseUpgradeDuration: 26,
  },
  cinder: {
    bodyId: 'cinder',
    baseProduction: { alloys: 1.4, helium3: 0.25, quantumCores: 0.18, navData: 0.04 },
    baseUpgradeCost: { alloys: 320, helium3: 130, quantumCores: 14, navData: 10 },
    baseUpgradeDuration: 30,
  },
  tethys: {
    bodyId: 'tethys',
    baseProduction: { alloys: 0.4, helium3: 2.7, quantumCores: 0.04, navData: 0.12 },
    baseUpgradeCost: { alloys: 360, helium3: 180, quantumCores: 18, navData: 14 },
    baseUpgradeDuration: 34,
  },
  nyx: {
    bodyId: 'nyx',
    baseProduction: { alloys: 0.6, helium3: 0.95, quantumCores: 0.14, navData: 0.36 },
    baseUpgradeCost: { alloys: 420, helium3: 220, quantumCores: 26, navData: 22 },
    baseUpgradeDuration: 40,
  },
};
