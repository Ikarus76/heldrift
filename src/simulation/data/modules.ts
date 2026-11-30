import { STATION_SLOT_COUNT } from '../constants.ts';
import type { ModuleDefinition, ModuleType } from '../types.ts';

/*
 * Station docking slots:
 *   0-7  radial ports on the main ring (every 45°)
 *   8    top axial port     9  bottom axial port
 *   10   upper collar port  11 lower collar port
 * Max counts sum up to exactly STATION_SLOT_COUNT, so a free slot always exists.
 */
const ALL_SLOTS = Array.from({ length: STATION_SLOT_COUNT }, (_, i) => i);
const withFallback = (preferred: number[]): readonly number[] => [
  ...preferred,
  ...ALL_SLOTS.filter((slot) => !preferred.includes(slot)),
];

export const MODULES: Record<ModuleType, ModuleDefinition> = {
  solarArray: {
    type: 'solarArray',
    baseCost: { alloys: 60, helium3: 0, quantumCores: 0, navData: 0 },
    baseBuildTime: 12,
    energy: 32,
    production: {},
    shieldStrength: 0,
    maxCount: 3,
    slotPreference: withFallback([0, 4, 2]),
  },
  alloyRefinery: {
    type: 'alloyRefinery',
    baseCost: { alloys: 90, helium3: 25, quantumCores: 0, navData: 0 },
    baseBuildTime: 18,
    energy: -10,
    production: { alloys: 2.5 },
    shieldStrength: 0,
    maxCount: 2,
    slotPreference: withFallback([1, 5]),
  },
  heliumExtractor: {
    type: 'heliumExtractor',
    baseCost: { alloys: 110, helium3: 10, quantumCores: 0, navData: 0 },
    baseBuildTime: 20,
    energy: -12,
    production: { helium3: 1.4 },
    shieldStrength: 0,
    maxCount: 2,
    slotPreference: withFallback([3, 7]),
  },
  quantumLab: {
    type: 'quantumLab',
    baseCost: { alloys: 180, helium3: 80, quantumCores: 0, navData: 0 },
    baseBuildTime: 35,
    energy: -18,
    production: { quantumCores: 0.2 },
    shieldStrength: 0,
    maxCount: 2,
    slotPreference: withFallback([10, 11]),
  },
  navArray: {
    type: 'navArray',
    baseCost: { alloys: 120, helium3: 40, quantumCores: 5, navData: 0 },
    baseBuildTime: 25,
    energy: -8,
    production: { navData: 0.35 },
    shieldStrength: 0,
    maxCount: 1,
    slotPreference: withFallback([8]),
  },
  shipyard: {
    type: 'shipyard',
    baseCost: { alloys: 220, helium3: 90, quantumCores: 10, navData: 0 },
    baseBuildTime: 40,
    energy: -10,
    production: {},
    shieldStrength: 0,
    maxCount: 1,
    slotPreference: withFallback([6]),
  },
  shieldGenerator: {
    type: 'shieldGenerator',
    baseCost: { alloys: 300, helium3: 120, quantumCores: 30, navData: 10 },
    baseBuildTime: 50,
    energy: -25,
    production: {},
    shieldStrength: 500,
    maxCount: 1,
    slotPreference: withFallback([9]),
  },
};
