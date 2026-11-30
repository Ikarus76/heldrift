import { BASE_ENERGY, BASE_PRODUCTION, MODULE_COST_GROWTH, MODULE_TIME_GROWTH } from './constants.ts';
import { MODULES } from './data/modules.ts';
import {
  createInitialResearch,
  getEnergyMultiplier,
  getHullShieldMultiplier,
  getStationMiningMultiplier,
} from './research.ts';
import { addResources, createResources, scaleResources } from './resources.ts';
import type { GameState, ModuleType, ResourceAmounts, SimSeconds, StationModule, TechLevels } from './types.ts';

export interface EnergyBalance {
  produced: number;
  consumed: number;
  /** 0..1 – production modules run at this fraction when energy is short. */
  efficiency: number;
}

export interface ProductionReport {
  /** Resource production per sim second. */
  rates: ResourceAmounts;
  energy: EnergyBalance;
}

export function getEnergyBalance(
  modules: readonly StationModule[],
  research: TechLevels = createInitialResearch(),
): EnergyBalance {
  let rawProduced = BASE_ENERGY;
  let consumed = 0;
  for (const module of modules) {
    const energy = MODULES[module.type].energy;
    if (energy >= 0) rawProduced += energy;
    else consumed -= energy;
  }
  const produced = Math.round(rawProduced * getEnergyMultiplier(research));
  const efficiency = consumed <= 0 ? 1 : Math.min(1, produced / consumed);
  return { produced, consumed, efficiency };
}

export function getProductionReport(
  modules: readonly StationModule[],
  research: TechLevels = createInitialResearch(),
): ProductionReport {
  const energy = getEnergyBalance(modules, research);
  const miningBoost = getStationMiningMultiplier(research);
  let rates = createResources(BASE_PRODUCTION);
  for (const module of modules) {
    const prod = MODULES[module.type].production;
    const boosted: Partial<ResourceAmounts> = {
      alloys: prod.alloys ? prod.alloys * miningBoost : undefined,
      helium3: prod.helium3 ? prod.helium3 * miningBoost : undefined,
      quantumCores: prod.quantumCores,
      navData: prod.navData,
    };
    rates = addResources(rates, boosted, energy.efficiency);
  }
  return { rates, energy };
}

/** Number of modules of a type, optionally including those still in the construction queue. */
export function countModules(state: GameState, type: ModuleType, includeQueued = true): number {
  const built = state.modules.filter((m) => m.type === type).length;
  if (!includeQueued) return built;
  return built + state.constructionQueue.filter((job) => job.moduleType === type).length;
}

export function getModuleCost(state: GameState, type: ModuleType): ResourceAmounts {
  const factor = MODULE_COST_GROWTH ** countModules(state, type);
  return scaleResources(MODULES[type].baseCost, factor, 'round');
}

export function getModuleBuildTime(state: GameState, type: ModuleType): SimSeconds {
  return Math.round(MODULES[type].baseBuildTime * MODULE_TIME_GROWTH ** countModules(state, type));
}

export function getShieldStrength(
  modules: readonly StationModule[],
  research: TechLevels = createInitialResearch(),
): number {
  const raw = modules.reduce((sum, m) => sum + MODULES[m.type].shieldStrength, 0);
  return Math.round(raw * getHullShieldMultiplier(research));
}

export function hasShipyard(state: GameState): boolean {
  return state.modules.some((m) => m.type === 'shipyard');
}
