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

  /* ----- Outer systems (reachable once star systems unlock) ---------- */
  hephaest: {
    bodyId: 'hephaest',
    baseProduction: { alloys: 1.8, helium3: 0.2, quantumCores: 0.2, navData: 0.03 },
    baseUpgradeCost: { alloys: 340, helium3: 140, quantumCores: 15, navData: 10 },
    baseUpgradeDuration: 30,
  },
  typhon: {
    bodyId: 'typhon',
    baseProduction: { alloys: 2.6, helium3: 0.3, quantumCores: 0.01, navData: 0.03 },
    baseUpgradeCost: { alloys: 280, helium3: 100, quantumCores: 9, navData: 7 },
    baseUpgradeDuration: 27,
  },
  phlegethon: {
    bodyId: 'phlegethon',
    baseProduction: { alloys: 0.5, helium3: 3.0, quantumCores: 0.04, navData: 0.1 },
    baseUpgradeCost: { alloys: 380, helium3: 200, quantumCores: 19, navData: 14 },
    baseUpgradeDuration: 34,
  },
  boreas: {
    bodyId: 'boreas',
    baseProduction: { alloys: 0.5, helium3: 1.2, quantumCores: 0.1, navData: 0.2 },
    baseUpgradeCost: { alloys: 400, helium3: 210, quantumCores: 22, navData: 18 },
    baseUpgradeDuration: 32,
  },
  nivalis: {
    bodyId: 'nivalis',
    baseProduction: { alloys: 0.7, helium3: 1.1, quantumCores: 0.16, navData: 0.4 },
    baseUpgradeCost: { alloys: 430, helium3: 230, quantumCores: 27, navData: 23 },
    baseUpgradeDuration: 35,
  },
  calyx: {
    bodyId: 'calyx',
    baseProduction: { alloys: 1.2, helium3: 0.4, quantumCores: 0.12, navData: 0.15 },
    baseUpgradeCost: { alloys: 390, helium3: 160, quantumCores: 20, navData: 12 },
    baseUpgradeDuration: 31,
  },
  vesper: {
    bodyId: 'vesper',
    baseProduction: { alloys: 0.4, helium3: 2.5, quantumCores: 0.05, navData: 0.1 },
    baseUpgradeCost: { alloys: 370, helium3: 190, quantumCores: 17, navData: 13 },
    baseUpgradeDuration: 33,
  },
};
