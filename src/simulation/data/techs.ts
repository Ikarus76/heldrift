import type { TechDefinition, TechId } from '../types.ts';

/**
 * Phase 2 technology tree.
 * Early tiers require only starter/survey resources; advanced military and
 * shield technologies require dedicated station infrastructure.
 */
export const TECHS: Record<TechId, TechDefinition> = {
  ionDrives: {
    id: 'ionDrives',
    maxLevel: 5,
    baseCost: { alloys: 80, helium3: 60, quantumCores: 5, navData: 12 },
    costGrowth: 1.65,
    baseDuration: 18,
    durationGrowth: 1.4,
  },
  fusionContainment: {
    id: 'fusionContainment',
    maxLevel: 5,
    baseCost: { alloys: 100, helium3: 80, quantumCores: 8, navData: 10 },
    costGrowth: 1.65,
    baseDuration: 20,
    durationGrowth: 1.4,
  },
  miningLasers: {
    id: 'miningLasers',
    maxLevel: 5,
    baseCost: { alloys: 130, helium3: 45, quantumCores: 8, navData: 8 },
    costGrowth: 1.65,
    baseDuration: 22,
    durationGrowth: 1.4,
  },
  /*
   * NOTE (stage 2): maxLevel intentionally stays at 4. Hyperlane charting only
   * consumes Astrocartography levels 1-3 (one per system tier, see
   * data/systems.ts SYSTEM_UNLOCK_REQUIREMENTS); the surplus level 4 keeps its
   * existing rewards (survey bonus + fleet capacity) as an endgame perk.
   */
  astrocartography: {
    id: 'astrocartography',
    maxLevel: 4,
    baseCost: { alloys: 90, helium3: 50, quantumCores: 10, navData: 22 },
    costGrowth: 1.75,
    baseDuration: 24,
    durationGrowth: 1.45,
    requiredModule: 'navArray',
  },
  plasmaWeapons: {
    id: 'plasmaWeapons',
    maxLevel: 5,
    baseCost: { alloys: 200, helium3: 90, quantumCores: 18, navData: 15 },
    costGrowth: 1.7,
    baseDuration: 28,
    durationGrowth: 1.45,
    requiredModule: 'quantumLab',
  },
  harmonicShields: {
    id: 'harmonicShields',
    maxLevel: 5,
    baseCost: { alloys: 180, helium3: 100, quantumCores: 20, navData: 15 },
    costGrowth: 1.7,
    baseDuration: 28,
    durationGrowth: 1.45,
    requiredModule: 'quantumLab',
    prerequisiteTech: { techId: 'fusionContainment', level: 1 },
  },
};

/* Bonus factors per level (shared by economy, fleets and combat). */
export const ION_DRIVE_SPEED_BONUS = 0.15;
export const FUSION_FUEL_DISCOUNT = 0.1;
export const FUSION_ENERGY_BONUS = 0.1;
export const MINING_STATION_BONUS = 0.1;
export const MINING_HARVEST_BONUS = 0.2;
export const ASTRO_SURVEY_BONUS = 0.25;
export const PLASMA_ATTACK_BONUS = 0.2;
export const HARMONIC_HULL_SHIELD_BONUS = 0.25;
