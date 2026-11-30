import { BASE_ENERGY, BASE_PRODUCTION, MODULE_COST_GROWTH, MODULE_TIME_GROWTH } from './constants.ts';
import { MODULES } from './data/modules.ts';
import { addResources, createResources, scaleResources } from './resources.ts';
import type { GameState, ModuleType, ResourceAmounts, SimSeconds, StationModule } from './types.ts';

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

export function getEnergyBalance(modules: readonly StationModule[]): EnergyBalance {
  let produced = BASE_ENERGY;
  let consumed = 0;
  for (const module of modules) {
    const energy = MODULES[module.type].energy;
    if (energy >= 0) produced += energy;
    else consumed -= energy;
  }
  const efficiency = consumed <= 0 ? 1 : Math.min(1, produced / consumed);
  return { produced, consumed, efficiency };
}

export function getProductionReport(modules: readonly StationModule[]): ProductionReport {
  const energy = getEnergyBalance(modules);
  let rates = createResources(BASE_PRODUCTION);
  for (const module of modules) {
    rates = addResources(rates, MODULES[module.type].production, energy.efficiency);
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

export function getShieldStrength(modules: readonly StationModule[]): number {
  return modules.reduce((sum, m) => sum + MODULES[m.type].shieldStrength, 0);
}

export function hasShipyard(state: GameState): boolean {
  return state.modules.some((m) => m.type === 'shipyard');
}
