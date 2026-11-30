import {
  BLOCKADE_HARVEST_FACTOR,
  MAX_SURVEY_POWER,
  MIN_TRAVEL_TIME,
  OUTPOST_REBUILD_DELAY,
  ROUND_TRIP_FUEL_FACTOR,
} from './constants.ts';
import { BODIES } from './data/bodies.ts';
import { SHIPS } from './data/ships.ts';
import {
  appendBattleReport,
  computeSalvage,
  countAllShips,
  emptyShips,
  estimateCombatPower,
  isOutpostActive,
  resolveCombat,
} from './combat.ts';
import { pushEvent } from './events.ts';
import {
  addVec,
  clamp,
  crossVec,
  distanceVec,
  lerpVec,
  normalizeVec,
  quadraticBezier,
  scaleVec,
  smoothstep01,
  subVec,
  vec3,
} from './math.ts';
import { getBodyPosition } from './orbits.ts';
import {
  createInitialResearch,
  getAttackMultiplier,
  getFuelMultiplier,
  getHarvestMultiplier,
  getHullShieldMultiplier,
  getMaxFleets,
  getSpeedMultiplier,
  getSurveyMultiplier,
} from './research.ts';
import { addResources, createResources, scaleResources } from './resources.ts';
import {
  SHIP_TYPES,
  type BattleOutcome,
  type BattleReport,
  type BodyId,
  type CommandError,
  type CommandResult,
  type DispatchOrder,
  type Fleet,
  type GameState,
  type HostileOutpost,
  type MissionType,
  type ResourceAmounts,
  type ShipCounts,
  type SimSeconds,
  type TechLevels,
  type Vec3,
} from './types.ts';

/* ------------------------------------------------------------------ */
/* Ship collections                                                    */
/* ------------------------------------------------------------------ */

export function createShipCounts(partial: Partial<ShipCounts> = {}): ShipCounts {
  return {
    scout: partial.scout ?? 0,
    freighter: partial.freighter ?? 0,
    corvette: partial.corvette ?? 0,
    frigate: partial.frigate ?? 0,
  };
}

export function totalShips(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type], 0);
}

/** A fleet travels at the speed of its slowest ship, boosted by Ion Drives. */
export function getFleetSpeed(ships: ShipCounts, research: TechLevels = createInitialResearch()): number {
  let speed = Infinity;
  for (const type of SHIP_TYPES) if (ships[type] > 0) speed = Math.min(speed, SHIPS[type].speed);
  return Number.isFinite(speed) ? Number((speed * getSpeedMultiplier(research)).toFixed(2)) : 0;
}

export function getCargoCapacity(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type] * SHIPS[type].cargoCapacity, 0);
}

export function getSurveyPower(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type] * SHIPS[type].surveyPower, 0);
}

/** Round-trip Helium-3 cost derived from the current one-way distance and Fusion tech. */
export function getFuelCost(
  ships: ShipCounts,
  distance: number,
  research: TechLevels = createInitialResearch(),
): number {
  const burnPerUnit = SHIP_TYPES.reduce((sum, type) => sum + ships[type] * SHIPS[type].fuelPerDistance, 0);
  return Math.ceil(distance * burnPerUnit * ROUND_TRIP_FUEL_FACTOR * getFuelMultiplier(research));
}

export function getMissionYield(
  state: GameState,
  mission: MissionType,
  bodyId: BodyId,
  ships: ShipCounts,
): ResourceAmounts {
  const body = BODIES[bodyId];
  const outpost = state.outposts[bodyId];
  const blockaded = isOutpostActive(outpost);

  if (mission === 'harvest') {
    const mult = getHarvestMultiplier(state.research) * (blockaded ? BLOCKADE_HARVEST_FACTOR : 1);
    return scaleResources(body.harvestYield, getCargoCapacity(ships) * mult, 'floor');
  }
  if (mission === 'survey') {
    const power = Math.min(getSurveyPower(ships), MAX_SURVEY_POWER) * getSurveyMultiplier(state.research);
    return scaleResources(body.surveyReward, power, 'floor');
  }
  // Strike / attack mission: plunder outpost cache on victory.
  if (!blockaded) return createResources();
  const bulkCap = Math.max(150, getCargoCapacity(ships));
  const rawAlloys = outpost.loot.alloys;
  const rawHelium = outpost.loot.helium3;
  const totalBulk = rawAlloys + rawHelium;
  const bulkScale = totalBulk > bulkCap ? bulkCap / totalBulk : 1;
  return createResources({
    alloys: Math.floor(rawAlloys * bulkScale),
    helium3: Math.floor(rawHelium * bulkScale),
    quantumCores: outpost.loot.quantumCores,
    navData: outpost.loot.navData,
  });
}

/* ------------------------------------------------------------------ */
/* Dispatch                                                            */
/* ------------------------------------------------------------------ */

export interface DispatchPreview {
  /** Current 3D distance between home and target. */
  distance: number;
  speed: number;
  travelTime: SimSeconds;
  fuelCost: number;
  cargoCapacity: number;
  expectedYield: ResourceAmounts;
  blockaded: boolean;
  playerPower: number;
  hostilePower: number;
  error: CommandError | null;
}

export function previewDispatch(state: GameState, order: DispatchOrder): DispatchPreview {
  const distance = distanceVec(
    getBodyPosition(state.homeBodyId, state.simTime),
    getBodyPosition(order.targetBodyId, state.simTime),
  );
  const speed = getFleetSpeed(order.ships, state.research);
  const fuelCost = getFuelCost(order.ships, distance, state.research);
  const outpost = state.outposts[order.targetBodyId];
  const blockaded = isOutpostActive(outpost);
  const playerPower = estimateCombatPower(order.ships, state.research);
  const hostilePower = blockaded ? estimateCombatPower(outpost.ships, createInitialResearch(), outpost.shield) : 0;

  let error: CommandError | null = null;
  if (order.targetBodyId === state.homeBodyId || !(order.targetBodyId in BODIES)) error = 'invalidTarget';
  else if (SHIP_TYPES.some((type) => !Number.isInteger(order.ships[type]) || order.ships[type] < 0))
    error = 'invalidCount';
  else if (totalShips(order.ships) === 0) error = 'noShipsSelected';
  else if (SHIP_TYPES.some((type) => order.ships[type] > state.hangar[type])) error = 'notEnoughShips';
  else if (state.fleets.length >= getMaxFleets(state.research)) error = 'fleetLimitReached';
  else if (order.mission === 'attack' && !blockaded) error = 'outpostAlreadyCleared';
  else if (state.resources.helium3 < fuelCost) error = 'insufficientResources';

  return {
    distance,
    speed,
    travelTime: speed > 0 ? Math.max(MIN_TRAVEL_TIME, distance / speed) : 0,
    fuelCost,
    cargoCapacity: getCargoCapacity(order.ships),
    expectedYield: getMissionYield(state, order.mission, order.targetBodyId, order.ships),
    blockaded,
    playerPower,
    hostilePower,
    error,
  };
}

/** Command: launch ships from the hangar towards a target body. */
export function dispatchFleet(state: GameState, order: DispatchOrder): CommandResult {
  const preview = previewDispatch(state, order);
  if (preview.error) return { ok: false, error: preview.error };

  const ships = createShipCounts(order.ships);
  const fleet: Fleet = {
    id: `flt-${state.nextId}`,
    ships,
    mission: order.mission,
    targetBodyId: order.targetBodyId,
    homeBodyId: state.homeBodyId,
    phase: 'outbound',
    legFromBodyId: state.homeBodyId,
    legToBodyId: order.targetBodyId,
    launchPosition: getBodyPosition(state.homeBodyId, state.simTime),
    departureTime: state.simTime,
    arrivalTime: state.simTime + preview.travelTime,
    legDistance: preview.distance,
    speed: preview.speed,
    cargo: createResources(),
    fuelPaid: preview.fuelCost,
  };

  const hangar = createShipCounts();
  for (const type of SHIP_TYPES) hangar[type] = state.hangar[type] - ships[type];

  return {
    ok: true,
    state: pushEvent(
      {
        ...state,
        nextId: state.nextId + 1,
        hangar,
        resources: { ...state.resources, helium3: state.resources.helium3 - preview.fuelCost },
        fleets: [...state.fleets, fleet],
      },
      { type: 'fleetDispatched', bodyId: order.targetBodyId, mission: order.mission },
    ),
  };
}

function buildReturnFleet(state: GameState, fleet: Fleet, ships: ShipCounts, cargo: ResourceAmounts): Fleet {
  const from = getBodyPosition(fleet.targetBodyId, state.simTime);
  const distance = distanceVec(from, getBodyPosition(fleet.homeBodyId, state.simTime));
  const speed = Math.max(0.5, getFleetSpeed(ships, state.research));
  return {
    ...fleet,
    ships,
    speed,
    phase: 'returning',
    legFromBodyId: fleet.targetBodyId,
    legToBodyId: fleet.homeBodyId,
    launchPosition: from,
    departureTime: state.simTime,
    arrivalTime: state.simTime + Math.max(MIN_TRAVEL_TIME, distance / speed),
    legDistance: distance,
    cargo,
  };
}

function resolveOutpostAssault(state: GameState, fleet: Fleet): GameState {
  const outpost = state.outposts[fleet.targetBodyId];
  if (!isOutpostActive(outpost)) {
    const returning = buildReturnFleet(state, fleet, fleet.ships, createResources());
    return pushEvent(
      { ...state, fleets: state.fleets.map((f) => (f.id === fleet.id ? returning : f)) },
      { type: 'fleetArrived', bodyId: fleet.targetBodyId, mission: fleet.mission },
    );
  }

  const combat = resolveCombat(
    {
      ships: fleet.ships,
      attackMultiplier: getAttackMultiplier(state.research),
      defenseMultiplier: getHullShieldMultiplier(state.research),
      fortShield: 0,
    },
    {
      ships: outpost.ships,
      attackMultiplier: 1,
      defenseMultiplier: 1,
      fortShield: outpost.shield,
    },
  );

  const playerAlive = countAllShips(combat.attacker.shipsSurvived);
  const hostileAlive = countAllShips(combat.defender.shipsSurvived);

  let outcome: BattleOutcome;
  if (hostileAlive === 0 && playerAlive > 0) outcome = 'victory';
  else if (playerAlive === 0) outcome = 'defeat';
  else outcome = 'draw';

  const salvage = computeSalvage(combat.defender.shipsLost);
  let cargo = createResources();
  let updatedOutpost: HostileOutpost = outpost;

  if (outcome === 'victory') {
    const plunder = getMissionYield(state, 'attack', fleet.targetBodyId, combat.attacker.shipsSurvived);
    cargo = addResources(plunder, salvage);
    updatedOutpost = {
      ...outpost,
      ships: emptyShips(),
      rebuildAt: state.simTime + OUTPOST_REBUILD_DELAY,
    };
  } else {
    updatedOutpost = {
      ...outpost,
      ships: combat.defender.shipsSurvived,
    };
    if (playerAlive > 0) cargo = salvage;
  }

  const fleets =
    playerAlive > 0
      ? state.fleets.map((f) =>
          f.id === fleet.id ? buildReturnFleet(state, fleet, combat.attacker.shipsSurvived, cargo) : f,
        )
      : state.fleets.filter((f) => f.id !== fleet.id);

  const report: BattleReport = {
    id: `bat-${state.nextId}`,
    simTime: state.simTime,
    bodyId: fleet.targetBodyId,
    kind: 'assault',
    outcome,
    player: combat.attacker,
    hostile: combat.defender,
    rounds: combat.rounds,
    loot: cargo,
  };

  return appendBattleReport(
    {
      ...state,
      nextId: state.nextId + 1,
      fleets,
      outposts: { ...state.outposts, [fleet.targetBodyId]: updatedOutpost },
    },
    report,
  );
}

/** Event handler: a fleet reached the end of its current leg at `state.simTime`. */
export function handleFleetArrival(state: GameState, fleetId: string): GameState {
  const fleet = state.fleets.find((f) => f.id === fleetId);
  if (!fleet) return state;

  if (fleet.phase === 'outbound') {
    if (fleet.mission === 'attack') {
      return resolveOutpostAssault(state, fleet);
    }
    const cargo = getMissionYield(state, fleet.mission, fleet.targetBodyId, fleet.ships);
    const returning = buildReturnFleet(state, fleet, fleet.ships, cargo);
    return pushEvent(
      { ...state, fleets: state.fleets.map((f) => (f.id === fleetId ? returning : f)) },
      { type: 'fleetArrived', bodyId: fleet.targetBodyId, mission: fleet.mission },
    );
  }

  const hangar = createShipCounts();
  for (const type of SHIP_TYPES) hangar[type] = state.hangar[type] + fleet.ships[type];
  return pushEvent(
    {
      ...state,
      hangar,
      resources: addResources(state.resources, fleet.cargo),
      fleets: state.fleets.filter((f) => f.id !== fleetId),
    },
    { type: 'fleetReturned', bodyId: fleet.targetBodyId, resources: fleet.cargo },
  );
}

/* ------------------------------------------------------------------ */
/* Flight path (shared by rendering and UI)                            */
/* ------------------------------------------------------------------ */

const UP = vec3(0, 1, 0);

export function getFleetProgress(fleet: Fleet, time: SimSeconds): number {
  const duration = fleet.arrivalTime - fleet.departureTime;
  return duration > 0 ? clamp((time - fleet.departureTime) / duration, 0, 1) : 1;
}

function getArcControlPoint(from: Vec3, to: Vec3): Vec3 {
  const direction = subVec(to, from);
  const distance = distanceVec(from, to);
  let lateral = normalizeVec(crossVec(direction, UP));
  if (lateral.x === 0 && lateral.y === 0 && lateral.z === 0) lateral = vec3(1, 0, 0);
  return addVec(lerpVec(from, to, 0.5), addVec(scaleVec(UP, distance * 0.12), scaleVec(lateral, distance * 0.08)));
}

/**
 * Fleet position on a gentle arc from its launch point to the *moving* target
 * body. The curve homes in on the target, so it always arrives exactly at the
 * body's position at arrival time.
 */
export function getFleetPosition(fleet: Fleet, time: SimSeconds): Vec3 {
  const clampedTime = Math.min(time, fleet.arrivalTime);
  const to = getBodyPosition(fleet.legToBodyId, clampedTime);
  const control = getArcControlPoint(fleet.launchPosition, to);
  return quadraticBezier(fleet.launchPosition, control, to, smoothstep01(getFleetProgress(fleet, clampedTime)));
}
