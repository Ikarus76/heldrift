import { RESOURCE_TYPES, type ResourceAmounts } from './types.ts';

export function createResources(partial: Partial<ResourceAmounts> = {}): ResourceAmounts {
  return {
    alloys: partial.alloys ?? 0,
    helium3: partial.helium3 ?? 0,
    quantumCores: partial.quantumCores ?? 0,
    navData: partial.navData ?? 0,
  };
}

export function addResources(
  base: ResourceAmounts,
  delta: Partial<ResourceAmounts>,
  factor = 1,
): ResourceAmounts {
  const result = { ...base };
  for (const type of RESOURCE_TYPES) result[type] += (delta[type] ?? 0) * factor;
  return result;
}

export function subtractResources(base: ResourceAmounts, cost: Partial<ResourceAmounts>): ResourceAmounts {
  return addResources(base, cost, -1);
}

export function scaleResources(
  amounts: Partial<ResourceAmounts>,
  factor: number,
  rounding: 'none' | 'round' | 'floor' = 'none',
): ResourceAmounts {
  const round = rounding === 'round' ? Math.round : rounding === 'floor' ? Math.floor : (v: number) => v;
  const result = createResources();
  for (const type of RESOURCE_TYPES) result[type] = round((amounts[type] ?? 0) * factor);
  return result;
}

export function canAfford(available: ResourceAmounts, cost: Partial<ResourceAmounts>): boolean {
  return RESOURCE_TYPES.every((type) => available[type] + 1e-9 >= (cost[type] ?? 0));
}

export function hasAnyResources(amounts: Partial<ResourceAmounts>): boolean {
  return RESOURCE_TYPES.some((type) => (amounts[type] ?? 0) > 0);
}
