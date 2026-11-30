import { BASE_MAX_FLEETS } from './constants.ts';
import {
  ASTRO_SURVEY_BONUS,
  FUSION_ENERGY_BONUS,
  FUSION_FUEL_DISCOUNT,
  HARMONIC_HULL_SHIELD_BONUS,
  ION_DRIVE_SPEED_BONUS,
  MINING_HARVEST_BONUS,
  MINING_STATION_BONUS,
  PLASMA_ATTACK_BONUS,
  TECHS,
} from './data/techs.ts';
import { pushEvent } from './events.ts';
import { addResources, canAfford, scaleResources, subtractResources } from './resources.ts';
import {
  TECH_IDS,
  type CommandError,
  type CommandResult,
  type GameState,
  type ResearchJob,
  type ResourceAmounts,
  type SimSeconds,
  type TechId,
  type TechLevels,
} from './types.ts';

export function createInitialResearch(partial: Partial<TechLevels> = {}): TechLevels {
  const levels = {} as TechLevels;
  for (const id of TECH_IDS) levels[id] = partial[id] ?? 0;
  return levels;
}

export function getTechCost(research: TechLevels, techId: TechId): ResourceAmounts {
  const definition = TECHS[techId];
  const currentLevel = research[techId];
  return scaleResources(definition.baseCost, definition.costGrowth ** currentLevel, 'round');
}

export function getTechDuration(state: GameState, techId: TechId): SimSeconds {
  const definition = TECHS[techId];
  const currentLevel = state.research[techId];
  const raw = definition.baseDuration * definition.durationGrowth ** currentLevel;
  const labs = state.modules.filter((m) => m.type === 'quantumLab').length;
  const labSpeedup = 1 + labs * 0.2;
  return Math.max(4, Math.round(raw / labSpeedup));
}

export function getResearchBlocker(state: GameState, techId: TechId): CommandError | null {
  const definition = TECHS[techId];
  if (state.research[techId] >= definition.maxLevel) return 'maxTechLevelReached';
  if (state.researchQueue !== null) return 'researchBusy';
  if (definition.requiredModule && !state.modules.some((m) => m.type === definition.requiredModule)) {
    return 'modulePrerequisiteMissing';
  }
  if (
    definition.prerequisiteTech &&
    state.research[definition.prerequisiteTech.techId] < definition.prerequisiteTech.level
  ) {
    return 'techPrerequisiteMissing';
  }
  if (!canAfford(state.resources, getTechCost(state.research, techId))) return 'insufficientResources';
  return null;
}

export function startResearch(state: GameState, techId: TechId): CommandResult {
  const blocker = getResearchBlocker(state, techId);
  if (blocker) return { ok: false, error: blocker };

  const cost = getTechCost(state.research, techId);
  const job: ResearchJob = {
    id: `res-${state.nextId}`,
    techId,
    targetLevel: state.research[techId] + 1,
    cost,
    duration: getTechDuration(state, techId),
    startTime: state.simTime,
  };

  return {
    ok: true,
    state: {
      ...state,
      nextId: state.nextId + 1,
      resources: subtractResources(state.resources, cost),
      researchQueue: job,
    },
  };
}

export function cancelResearch(state: GameState): CommandResult {
  const job = state.researchQueue;
  if (!job) return { ok: false, error: 'noActiveResearch' };
  return {
    ok: true,
    state: {
      ...state,
      resources: addResources(state.resources, job.cost),
      researchQueue: null,
    },
  };
}

export function getResearchEndTime(job: ResearchJob): SimSeconds {
  return job.startTime + job.duration;
}

export function getResearchProgress(job: ResearchJob, time: SimSeconds): number {
  return Math.min(1, Math.max(0, (time - job.startTime) / job.duration));
}

export function completeActiveResearch(state: GameState): GameState {
  const job = state.researchQueue;
  if (!job) return state;
  const research: TechLevels = { ...state.research, [job.techId]: job.targetLevel };
  return pushEvent(
    { ...state, research, researchQueue: null },
    { type: 'researchCompleted', techId: job.techId, level: job.targetLevel },
  );
}

/* ------------------------------------------------------------------ */
/* Derived technology multipliers                                      */
/* ------------------------------------------------------------------ */

export const getSpeedMultiplier = (research: TechLevels): number =>
  1 + research.ionDrives * ION_DRIVE_SPEED_BONUS;

export const getFuelMultiplier = (research: TechLevels): number =>
  Math.max(0.4, 1 - research.fusionContainment * FUSION_FUEL_DISCOUNT);

export const getEnergyMultiplier = (research: TechLevels): number =>
  1 + research.fusionContainment * FUSION_ENERGY_BONUS;

export const getStationMiningMultiplier = (research: TechLevels): number =>
  1 + research.miningLasers * MINING_STATION_BONUS;

export const getHarvestMultiplier = (research: TechLevels): number =>
  1 + research.miningLasers * MINING_HARVEST_BONUS;

export const getSurveyMultiplier = (research: TechLevels): number =>
  1 + research.astrocartography * ASTRO_SURVEY_BONUS;

export const getMaxFleets = (research: TechLevels): number =>
  BASE_MAX_FLEETS + research.astrocartography;

export const getAttackMultiplier = (research: TechLevels): number =>
  1 + research.plasmaWeapons * PLASMA_ATTACK_BONUS;

export const getHullShieldMultiplier = (research: TechLevels): number =>
  1 + research.harmonicShields * HARMONIC_HULL_SHIELD_BONUS;
