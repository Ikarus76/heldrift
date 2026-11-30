import {
  BASE_COLONY_STORAGE,
  COLONY_RATE_GROWTH,
  COLONY_STORAGE_GROWTH,
  COLONY_UPGRADE_COST_GROWTH,
  COLONY_UPGRADE_TIME_GROWTH,
  CONVOY_RETRY_SECONDS,
  MAX_COLONY_LEVEL,
  MAX_ROUTE_FREIGHTERS,
  MIN_CONVOY_CARGO_TO_LAUNCH,
  MIN_TRAVEL_TIME,
} from './constants.ts';
import { COLONY_PROFILES } from './data/colonies.ts';
import { SHIPS } from './data/ships.ts';
import { pushEvent } from './events.ts';
import { distanceVec } from './math.ts';
import { getBodyPosition } from './orbits.ts';
import { getFuelMultiplier, getSpeedMultiplier, getStationMiningMultiplier } from './research.ts';
import { addResources, canAfford, createResources, scaleResources, subtractResources } from './resources.ts';
import {
  RESOURCE_TYPES,
  type BodyId,
  type ColonizableBodyId,
  type Colony,
  type ColonySpecialization,
  type CommandError,
  type CommandResult,
  type Fleet,
  type GameState,
  type ResourceAmounts,
  type SimSeconds,
  type TechLevels,
  type TradeRoute,
} from './types.ts';

export function isColonizableBody(bodyId: BodyId): bodyId is ColonizableBodyId {
  return bodyId !== 'aurora';
}

export function getColonyStoredTotal(storage: ResourceAmounts): number {
  return RESOURCE_TYPES.reduce((sum, type) => sum + storage[type], 0);
}

export function getColonyStorageCap(colony: Colony): number {
  const bastMult = colony.specialization === 'bastion' ? 1.5 : 1;
  return Math.round(BASE_COLONY_STORAGE * COLONY_STORAGE_GROWTH ** (colony.level - 1) * bastMult);
}

/** Extraction rates per sim second into the colony's local orbital depot. */
export function getColonyProductionRates(colony: Colony, research: TechLevels): ResourceAmounts {
  if (!isColonizableBody(colony.bodyId)) return createResources();
  const base = COLONY_PROFILES[colony.bodyId].baseProduction;
  const levelMult = 1 + (colony.level - 1) * COLONY_RATE_GROWTH;
  const miningMult = getStationMiningMultiplier(research);

  const extractionBoost = colony.specialization === 'extraction' ? 1.3 : colony.specialization === 'bastion' ? 1.1 : 1;
  const telemetryNav = colony.specialization === 'telemetry' ? 0.14 * colony.level : 0;
  const telemetryCores = colony.specialization === 'telemetry' ? 0.04 * colony.level : 0;

  return {
    alloys: base.alloys * levelMult * miningMult * extractionBoost,
    helium3: base.helium3 * levelMult * miningMult * extractionBoost,
    quantumCores: base.quantumCores * levelMult + telemetryCores,
    navData: base.navData * levelMult + telemetryNav,
  };
}

/** Integrates resource extraction across all colonies over `dt` sim seconds, respecting depot caps. */
export function accumulateColonyStorage(state: GameState, dt: SimSeconds): GameState {
  if (dt <= 0) return state;
  const entries = Object.values(state.colonies);
  if (entries.length === 0) return state;

  let changed = false;
  const updatedColonies: Partial<Record<BodyId, Colony>> = { ...state.colonies };

  for (const colony of entries) {
    if (!colony) continue;
    const cap = getColonyStorageCap(colony);
    const currentTotal = getColonyStoredTotal(colony.storage);
    if (currentTotal >= cap - 1e-6) continue;

    const rates = getColonyProductionRates(colony, state.research);
    const rawDelta = scaleResources(rates, dt);
    const deltaTotal = getColonyStoredTotal(rawDelta);
    if (deltaTotal <= 0) continue;

    const headroom = cap - currentTotal;
    const factor = deltaTotal > headroom ? headroom / deltaTotal : 1;
    updatedColonies[colony.bodyId] = {
      ...colony,
      storage: addResources(colony.storage, rawDelta, factor),
    };
    changed = true;
  }

  return changed ? { ...state, colonies: updatedColonies } : state;
}

/* ------------------------------------------------------------------ */
/* Colony upgrades & specialization                                    */
/* ------------------------------------------------------------------ */

export function getColonyUpgradeCost(colony: Colony): ResourceAmounts {
  if (!isColonizableBody(colony.bodyId)) return createResources();
  const profile = COLONY_PROFILES[colony.bodyId];
  return scaleResources(profile.baseUpgradeCost, COLONY_UPGRADE_COST_GROWTH ** (colony.level - 1), 'round');
}

export function getColonyUpgradeDuration(colony: Colony): SimSeconds {
  if (!isColonizableBody(colony.bodyId)) return 30;
  const profile = COLONY_PROFILES[colony.bodyId];
  return Math.round(profile.baseUpgradeDuration * COLONY_UPGRADE_TIME_GROWTH ** (colony.level - 1));
}

export function getColonyUpgradeProgress(colony: Colony, time: SimSeconds): number {
  if (!colony.upgradeJob) return 0;
  return Math.min(1, Math.max(0, (time - colony.upgradeJob.startTime) / colony.upgradeJob.duration));
}

export function getColonyUpgradeBlocker(state: GameState, bodyId: BodyId): CommandError | null {
  const colony = state.colonies[bodyId];
  if (!colony) return 'colonyNotFound';
  if (colony.level >= MAX_COLONY_LEVEL) return 'maxColonyLevelReached';
  if (colony.upgradeJob !== null) return 'colonyUpgradeBusy';
  if (!canAfford(state.resources, getColonyUpgradeCost(colony))) return 'insufficientResources';
  return null;
}

export function upgradeColony(state: GameState, bodyId: BodyId): CommandResult {
  const blocker = getColonyUpgradeBlocker(state, bodyId);
  if (blocker) return { ok: false, error: blocker };

  const colony = state.colonies[bodyId]!;
  const cost = getColonyUpgradeCost(colony);
  const updated: Colony = {
    ...colony,
    upgradeJob: {
      targetLevel: colony.level + 1,
      cost,
      duration: getColonyUpgradeDuration(colony),
      startTime: state.simTime,
    },
  };

  return {
    ok: true,
    state: {
      ...state,
      resources: subtractResources(state.resources, cost),
      colonies: { ...state.colonies, [bodyId]: updated },
    },
  };
}

export function completeColonyUpgrade(state: GameState, bodyId: BodyId): GameState {
  const colony = state.colonies[bodyId];
  if (!colony || !colony.upgradeJob) return state;

  const nextLevel = colony.upgradeJob.targetLevel;
  const updated: Colony = {
    ...colony,
    level: nextLevel,
    upgradeJob: null,
  };

  return pushEvent(
    { ...state, colonies: { ...state.colonies, [bodyId]: updated } },
    { type: 'colonyUpgraded', bodyId, level: nextLevel },
  );
}

export function setColonySpecialization(
  state: GameState,
  bodyId: BodyId,
  specialization: ColonySpecialization,
): CommandResult {
  const colony = state.colonies[bodyId];
  if (!colony) return { ok: false, error: 'colonyNotFound' };
  return {
    ok: true,
    state: {
      ...state,
      colonies: { ...state.colonies, [bodyId]: { ...colony, specialization } },
    },
  };
}

/* ------------------------------------------------------------------ */
/* Automated freighter convoy routes                                   */
/* ------------------------------------------------------------------ */

export function isRouteConvoyInFlight(state: GameState, routeId: string): boolean {
  return state.fleets.some((f) => f.routeId === routeId);
}

export function getRouteConvoyFuelCost(state: GameState, colonyBodyId: BodyId, freighters: number): number {
  const distance = distanceVec(
    getBodyPosition(state.homeBodyId, state.simTime),
    getBodyPosition(colonyBodyId, state.simTime),
  );
  const burnPerUnit = freighters * SHIPS.freighter.fuelPerDistance;
  return Math.ceil(distance * burnPerUnit * 2 * getFuelMultiplier(state.research));
}

export function loadCargoFromDepot(
  storage: ResourceAmounts,
  capacity: number,
): { loaded: ResourceAmounts; remaining: ResourceAmounts } {
  let space = capacity;
  const loaded = createResources();
  const remaining = { ...storage };

  // Load compact high-value Quantum Cores and Nav-Data first.
  for (const priority of ['quantumCores', 'navData'] as const) {
    const avail = Math.floor(remaining[priority]);
    if (avail <= 0 || space <= 0) continue;
    const take = Math.min(avail, space);
    loaded[priority] = take;
    remaining[priority] -= take;
    space -= take;
  }

  // Fill remaining cargo hold proportionally with Alloys and Helium-3.
  const availAlloys = Math.floor(remaining.alloys);
  const availHelium = Math.floor(remaining.helium3);
  const bulkTotal = availAlloys + availHelium;
  if (bulkTotal > 0 && space > 0) {
    if (bulkTotal <= space) {
      loaded.alloys = availAlloys;
      loaded.helium3 = availHelium;
      remaining.alloys -= availAlloys;
      remaining.helium3 -= availHelium;
    } else {
      const takeAlloys = Math.min(availAlloys, Math.round((availAlloys / bulkTotal) * space));
      const takeHelium = Math.min(availHelium, space - takeAlloys);
      loaded.alloys = takeAlloys;
      loaded.helium3 = takeHelium;
      remaining.alloys -= takeAlloys;
      remaining.helium3 -= takeHelium;
    }
  }

  return { loaded, remaining };
}

function launchConvoyIfReady(state: GameState, route: TradeRoute, minCargoRequired: number): GameState {
  if (isRouteConvoyInFlight(state, route.id)) return state;
  const colony = state.colonies[route.colonyBodyId];
  if (!colony) return state;

  const storedFloor =
    Math.floor(colony.storage.alloys) +
    Math.floor(colony.storage.helium3) +
    Math.floor(colony.storage.quantumCores) +
    Math.floor(colony.storage.navData);

  const fuelCost = getRouteConvoyFuelCost(state, route.colonyBodyId, route.freighters);
  if (storedFloor < minCargoRequired || state.resources.helium3 < fuelCost) {
    return {
      ...state,
      tradeRoutes: state.tradeRoutes.map((r) =>
        r.id === route.id ? { ...r, nextDispatchAt: state.simTime + CONVOY_RETRY_SECONDS } : r,
      ),
    };
  }

  const launchPos = getBodyPosition(state.homeBodyId, state.simTime);
  const distance = distanceVec(launchPos, getBodyPosition(route.colonyBodyId, state.simTime));
  const speed = Number((SHIPS.freighter.speed * getSpeedMultiplier(state.research)).toFixed(2));
  const travelTime = Math.max(MIN_TRAVEL_TIME, distance / speed);
  const arrivalTime = state.simTime + travelTime;

  const convoy: Fleet = {
    id: `flt-${state.nextId}`,
    ships: { scout: 0, freighter: route.freighters, corvette: 0, frigate: 0, colonyShip: 0 },
    mission: 'transport',
    targetBodyId: route.colonyBodyId,
    homeBodyId: state.homeBodyId,
    phase: 'outbound',
    legFromBodyId: state.homeBodyId,
    legToBodyId: route.colonyBodyId,
    launchPosition: launchPos,
    departureTime: state.simTime,
    arrivalTime,
    legDistance: distance,
    speed,
    cargo: createResources(),
    fuelPaid: fuelCost,
    routeId: route.id,
  };

  return {
    ...state,
    nextId: state.nextId + 1,
    resources: { ...state.resources, helium3: state.resources.helium3 - fuelCost },
    fleets: [...state.fleets, convoy],
    tradeRoutes: state.tradeRoutes.map((r) =>
      r.id === route.id ? { ...r, nextDispatchAt: arrivalTime + CONVOY_RETRY_SECONDS } : r,
    ),
  };
}

/** Scheduled tick handler for an automated freighter route. */
export function processTradeRouteTick(state: GameState, routeId: string): GameState {
  const route = state.tradeRoutes.find((r) => r.id === routeId);
  if (!route) return state;
  if (!route.enabled || isRouteConvoyInFlight(state, route.id)) {
    return {
      ...state,
      tradeRoutes: state.tradeRoutes.map((r) =>
        r.id === route.id ? { ...r, nextDispatchAt: state.simTime + CONVOY_RETRY_SECONDS } : r,
      ),
    };
  }
  return launchConvoyIfReady(state, route, MIN_CONVOY_CARGO_TO_LAUNCH);
}

export function configureTradeRoute(
  state: GameState,
  colonyBodyId: BodyId,
  freighters: number,
  enabled: boolean,
): CommandResult {
  if (!state.colonies[colonyBodyId]) return { ok: false, error: 'colonyNotFound' };
  if (!Number.isInteger(freighters) || freighters < 1 || freighters > MAX_ROUTE_FREIGHTERS) {
    return { ok: false, error: 'invalidCount' };
  }

  const existing = state.tradeRoutes.find((r) => r.colonyBodyId === colonyBodyId);
  if (existing && isRouteConvoyInFlight(state, existing.id) && freighters !== existing.freighters) {
    return { ok: false, error: 'routeBusy' };
  }

  const delta = freighters - (existing ? existing.freighters : 0);
  if (delta > state.hangar.freighter) return { ok: false, error: 'notEnoughShips' };

  const hangar = { ...state.hangar, freighter: state.hangar.freighter - delta };

  if (existing) {
    const updatedRoute: TradeRoute = {
      ...existing,
      freighters,
      enabled,
      nextDispatchAt: enabled ? state.simTime : state.simTime + CONVOY_RETRY_SECONDS,
    };
    const nextState: GameState = {
      ...state,
      hangar,
      tradeRoutes: state.tradeRoutes.map((r) => (r.id === existing.id ? updatedRoute : r)),
    };
    return { ok: true, state: enabled ? launchConvoyIfReady(nextState, updatedRoute, MIN_CONVOY_CARGO_TO_LAUNCH) : nextState };
  }

  const route: TradeRoute = {
    id: `rte-${state.nextId}`,
    colonyBodyId,
    freighters,
    enabled,
    nextDispatchAt: state.simTime,
    totalDelivered: createResources(),
  };

  const nextState: GameState = {
    ...state,
    nextId: state.nextId + 1,
    hangar,
    tradeRoutes: [...state.tradeRoutes, route],
  };

  return {
    ok: true,
    state: enabled ? launchConvoyIfReady(nextState, route, MIN_CONVOY_CARGO_TO_LAUNCH) : nextState,
  };
}

export function dispatchTradeRouteNow(state: GameState, colonyBodyId: BodyId): CommandResult {
  const route = state.tradeRoutes.find((r) => r.colonyBodyId === colonyBodyId);
  if (!route) return { ok: false, error: 'colonyNotFound' };
  if (isRouteConvoyInFlight(state, route.id)) return { ok: false, error: 'routeBusy' };
  const fuelCost = getRouteConvoyFuelCost(state, colonyBodyId, route.freighters);
  if (state.resources.helium3 < fuelCost) return { ok: false, error: 'insufficientResources' };

  const nextState = launchConvoyIfReady(state, route, 1);
  return { ok: true, state: nextState };
}

export function removeTradeRoute(state: GameState, colonyBodyId: BodyId): CommandResult {
  const route = state.tradeRoutes.find((r) => r.colonyBodyId === colonyBodyId);
  if (!route) return { ok: false, error: 'colonyNotFound' };

  const inFlight = isRouteConvoyInFlight(state, route.id);
  const hangar = inFlight
    ? state.hangar
    : { ...state.hangar, freighter: state.hangar.freighter + route.freighters };

  // Detach routeId from any active convoy so its ships return to the hangar upon arrival.
  const fleets = inFlight
    ? state.fleets.map((f) => (f.routeId === route.id ? { ...f, routeId: undefined } : f))
    : state.fleets;

  return {
    ok: true,
    state: {
      ...state,
      hangar,
      fleets,
      tradeRoutes: state.tradeRoutes.filter((r) => r.id !== route.id),
    },
  };
}
