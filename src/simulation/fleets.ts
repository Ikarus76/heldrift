import {
  BLOCKADE_HARVEST_FACTOR,
  CONVOY_TURNAROUND_SECONDS,
  INTERSTELLAR_JUMP_FUEL,
  MAX_INTEL_REPORTS,
  MAX_SURVEY_POWER,
  MIN_TRAVEL_TIME,
  OUTPOST_REBUILD_DELAY,
  REPORT_STALE_SECS,
  ROUND_TRIP_FUEL_FACTOR,
  SPY_BASE_DEFENSE_RATING,
  SPY_COLONY_DEFENSE_PER_LEVEL,
} from './constants.ts';
import { loadCargoFromDepot } from './colonies.ts';
import { BODIES } from './data/bodies.ts';
import { getSystemForBody, isSystemUnlocked } from './data/systems.ts';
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
import { getBodyPosition, getDistanceToSun } from './orbits.ts';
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
import { addResources, createResources, hasAnyResources, scaleResources } from './resources.ts';
import {
  SHIP_TYPES,
  type BattleOutcome,
  type BattleReport,
  type BodyId,
  type Colony,
  type CommandError,
  type CommandResult,
  type DispatchOrder,
  type Fleet,
  type GameState,
  type HostileOutpost,
  type IntelCertainty,
  type IntelFact,
  type IntelReport,
  type IntelReportPayload,
  type MissionType,
  type ResourceAmounts,
  type ShipCounts,
  type SimSeconds,
  type SpyGrade,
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
    colonyShip: partial.colonyShip ?? 0,
    probe: partial.probe ?? 0,
  };
}

export function totalShips(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type], 0);
}

export function countManualFleets(fleets: readonly Fleet[]): number {
  return fleets.filter((f) => !f.routeId).length;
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

/** Combined surveillance-field strength of a fleet composition (spy missions). */
export function getIntelPower(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type] * SHIPS[type].intelPower, 0);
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

/* ------------------------------------------------------------------ */
/* Interstellar legs & jump-gate fuel economics                        */
/* ------------------------------------------------------------------ */

/** Total drive signature (He-3 burned per distance unit) of the fleet composition. */
function getTotalBurnPerUnit(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type] * SHIPS[type].fuelPerDistance, 0);
}

/** Whether a leg leaves the origin's star system (hyperlane transit required). */
export function isInterstellarLeg(from: BodyId, to: BodyId): boolean {
  return getSystemForBody(from).id !== getSystemForBody(to).id;
}

/**
 * Flat jump-gate toll for a hyperlane transit. Scales with the fleet's drive
 * signature (bigger fleets pay more), but is deliberately INDEPENDENT of the
 * galactic distance between the two systems — otherwise interstellar fuel
 * costs would grow linearly with light-years and be unpayable.
 */
export function getJumpGateFuel(ships: ShipCounts, research: TechLevels = createInitialResearch()): number {
  return Math.ceil(INTERSTELLAR_JUMP_FUEL * getTotalBurnPerUnit(ships) * getFuelMultiplier(research));
}

/**
 * Single source of truth for leg fuel costs (stage 2).
 *
 * Same-system legs: the historical formula (see getFuelCost) — unchanged, so
 * intra-Helios flights cost exactly what they did before stage 2.
 *
 * Cross-system legs: flat jump-gate toll + intra-system approach shares on
 * each side (each body's distance to ITS OWN star, round-trip factored).
 */
export function computeLegCost(
  ships: ShipCounts,
  from: BodyId,
  to: BodyId,
  time: SimSeconds,
  research: TechLevels = createInitialResearch(),
): number {
  if (!isInterstellarLeg(from, to)) {
    return getFuelCost(ships, distanceVec(getBodyPosition(from, time), getBodyPosition(to, time)), research);
  }
  const intraApproach = getDistanceToSun(from, time) + getDistanceToSun(to, time);
  return (
    getJumpGateFuel(ships, research) +
    Math.ceil(intraApproach * getTotalBurnPerUnit(ships) * ROUND_TRIP_FUEL_FACTOR * getFuelMultiplier(research))
  );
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
  if (mission === 'colonize') {
    return createResources({ alloys: 60, helium3: 30 });
  }
  // Spy runs carry no passive yield — their product is an intel report (Etappe 6).
  if (mission === 'spy') {
    return createResources();
  }
  if (mission === 'transport') {
    const colony = state.colonies[bodyId];
    return colony ? loadCargoFromDepot(colony.storage, getCargoCapacity(ships)).loaded : createResources();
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
/* Espionage & intel reports (Etappe 6)                                 */
/* ------------------------------------------------------------------ */

/**
 * Defensive rating a spy run competes against — the SAME scalar the combat
 * resolver uses (`estimateCombatPower`, combat.ts:66), so espionage difficulty
 * tracks real battle difficulty:
 *   active outpost  → garrison power INCLUDING fortification shield (shield*0.9)
 *   pacified site   → SPY_BASE_DEFENSE_RATING (derelicts still jam scanners)
 *   colonized hub   → base + SPY_COLONY_DEFENSE_PER_LEVEL per colony level
 */
export function getSpyDefenseRating(state: GameState, bodyId: BodyId): number {
  const outpost = state.outposts[bodyId];
  if (isOutpostActive(outpost)) {
    return estimateCombatPower(outpost.ships, createInitialResearch(), outpost.shield);
  }
  const colony = state.colonies[bodyId];
  if (colony) return SPY_BASE_DEFENSE_RATING + colony.level * SPY_COLONY_DEFENSE_PER_LEVEL;
  return SPY_BASE_DEFENSE_RATING;
}

/**
 * Intercept-quality scorer (the single source of truth for spy difficulty).
 *
 *   score = 100·r/(1+r)   with   r = (intelPower + 1) / (defenseRating + 1)
 *
 * A logistic in the power ratio: an even match (r=1) scores 50, a dominant
 * swarm (r≫1) asymptotes to 100, a hopeless one (r≪1) to 0. Monotonic,
 * parameter-free and symmetric in both directions, and shared verbatim by the
 * dispatch preview (`previewDispatch`) and the actual return evaluation — what
 * the UI promises is exactly what the sim scores.
 *
 * Disclosure bands: score <= 33 → 'contact' (site identity only), 34–66 →
 * 'defenses' (coarse garrison shape), 67–100 → 'resources' (stockpile dump).
 */
export function scoreSpyRun(intelPower: number, defenseRating: number): number {
  const ratio = (intelPower + 1) / (defenseRating + 1);
  return Math.round((100 * ratio) / (1 + ratio));
}

export function spyGradeForScore(score: number): SpyGrade {
  if (score <= 33) return 'contact';
  return score <= 66 ? 'defenses' : 'resources';
}

function certaintyForScore(score: number): IntelCertainty {
  if (score <= 33) return 'low';
  return score <= 66 ? 'medium' : 'high';
}

/** Percentage uncertainty applied to magnitudes, shrinking with score. */
function toleranceForScore(score: number): number {
  if (score >= 85) return 0.15;
  if (score >= 67) return 0.25;
  return 0.4;
}

/** Formats a quantity with its ± tolerance band, e.g. `"~450 (±25%)"`. */
function bandedValue(value: number, tolerance: number): string {
  if (value <= 0) return '0';
  const span = Math.max(1, Math.round(value * tolerance));
  return `~${Math.round(value)} (±${span})`;
}

/** Rough garrison class from the shared combat-rating scale. */
function defenseBand(rating: number): string {
  if (rating < 150) return 'light';
  if (rating < 500) return 'moderate';
  return 'heavy';
}

function buildSpyPayload(
  state: GameState,
  bodyId: BodyId,
  outpost: HostileOutpost | undefined,
  score: number,
): IntelReportPayload {
  const grade = spyGradeForScore(score);
  const certainty = certaintyForScore(score);
  const body = BODIES[bodyId];
  const facts: IntelFact[] = [
    // Contact-grade facts are orbit telemetry — always disclosed and reliable.
    { kind: 'bodyKind', value: body.kind, certainty: 'high' },
    {
      kind: 'outpostTier',
      value: outpost ? String(outpost.level) : '0',
      certainty: 'high',
    },
    {
      kind: 'garrisonPresent',
      value: isOutpostActive(outpost) ? 'yes' : 'no',
      certainty: 'high',
    },
  ];

  if (grade === 'contact') {
    return { mission: 'spy', grade, facts };
  }

  // Defenses-grade: band the rating and blur the garrison into coarse buckets.
  const rating = getSpyDefenseRating(state, bodyId);
  facts.push({ kind: 'defenseBand', value: defenseBand(rating), certainty });
  if (isOutpostActive(outpost)) {
    for (const type of SHIP_TYPES) {
      const count = outpost.ships[type];
      if (count <= 0) continue;
      const blur = certainty === 'high' ? 1 : 5;
      facts.push({
        kind: `ship${type}`,
        value: `~${Math.round(count / blur) * blur}`,
        certainty,
      });
    }
    facts.push({ kind: 'fortShield', value: bandedValue(outpost.shield, toleranceForScore(score)), certainty });
  }

  if (grade !== 'resources') {
    return { mission: 'spy', grade, facts };
  }

  // Resources-grade: deep dump of caches / depots with tightening tolerance.
  const tolerance = toleranceForScore(score);
  if (outpost) {
    for (const key of ['alloys', 'helium3', 'quantumCores', 'navData'] as const) {
      facts.push({ kind: `cache${key}`, value: bandedValue(outpost.loot[key], tolerance), certainty });
    }
  }
  const colony = state.colonies[bodyId];
  if (colony) {
    for (const key of ['alloys', 'helium3', 'quantumCores', 'navData'] as const) {
      facts.push({ kind: `depot${key}`, value: bandedValue(colony.storage[key], tolerance), certainty });
    }
  }
  return { mission: 'spy', grade, facts };
}

/**
 * Compiles the intel dossier entry for an arriving spy fleet. The probe swarm
 * survives the run (see the probe's data comment — no loss mechanic yet) and
 * turns around carrying no cargo; the report IS the payload.
 */
export function evaluateSpyReport(state: GameState, bodyId: BodyId, ships: ShipCounts): IntelReport {
  const score = scoreSpyRun(getIntelPower(ships), getSpyDefenseRating(state, bodyId));
  return {
    id: `itr-${state.nextId}`,
    mission: 'spy',
    bodyId,
    createdAt: state.simTime,
    powerScore: score,
    payload: buildSpyPayload(state, bodyId, state.outposts[bodyId], score),
  };
}

/** Newest-first insertion into the capped dossier ring buffer. */
export function pushIntelReport(state: GameState, report: IntelReport): GameState {
  return {
    ...state,
    nextId: state.nextId + 1,
    reports: [report, ...state.reports].slice(0, MAX_INTEL_REPORTS),
  };
}

/**
 * Balance hook (Etappe 6C): intel decays. Once a report ages beyond
 * REPORT_STALE_SECS (outposts regroup, convoys shuttle, stockpiles drift) the
 * UI flags it "may be outdated". Advisory only — stale entries are marked,
 * never deleted or re-scored, and future async refetch hooks can key off this
 * predicate instead of duplicating the threshold.
 */
export function isReportStale(report: IntelReport, simTime: SimSeconds): boolean {
  return simTime - report.createdAt > REPORT_STALE_SECS;
}

/**
 * Surveys KEEP their full resource return (unchanged heights) and additionally
 * file a small 'scan' snippet into the dossier: a coarse resource vector read
 * with a certainty band derived from the scan power (capped by the historical
 * MAX_SURVEY_POWER ceiling, so better ships saturate at score 100 like the
 * old yield curve). Kept intentionally minimal for future UI/balance tests.
 */
export function evaluateSurveyScan(state: GameState, bodyId: BodyId, ships: ShipCounts): IntelReport {
  const body = BODIES[bodyId];
  const power = getSurveyPower(ships);
  const score = Math.min(100, Math.round((100 * power) / MAX_SURVEY_POWER));
  const certainty = certaintyForScore(score);
  const tolerance = toleranceForScore(score);
  const facts: IntelFact[] = [];
  for (const key of ['alloys', 'helium3', 'quantumCores', 'navData'] as const) {
    const perPower = body.surveyReward[key];
    if (!perPower || perPower <= 0) continue;
    facts.push({
      kind: 'surveyProfile',
      value: `${key} ${bandedValue(perPower * power, tolerance)}`,
      certainty,
    });
  }
  return {
    id: `itr-${state.nextId}`,
    mission: 'survey',
    bodyId,
    createdAt: state.simTime,
    powerScore: score,
    payload: { mission: 'survey', facts },
  };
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
  /** Spy missions only: projected 0–100 intercept score (promise == outcome). */
  intelScore: number | null;
  error: CommandError | null;
}

export function previewDispatch(state: GameState, order: DispatchOrder): DispatchPreview {
  const distance = distanceVec(
    getBodyPosition(state.homeBodyId, state.simTime),
    getBodyPosition(order.targetBodyId, state.simTime),
  );
  const speed = getFleetSpeed(order.ships, state.research);
  // Single source of truth: historical formula within Helios, jump-gate flat
  // toll + intra-system approaches for interstellar legs.
  const fuelCost = computeLegCost(order.ships, state.homeBodyId, order.targetBodyId, state.simTime, state.research);
  const outpost = state.outposts[order.targetBodyId];
  const blockaded = isOutpostActive(outpost);
  const colonized = Boolean(state.colonies[order.targetBodyId]);
  const playerPower = estimateCombatPower(order.ships, state.research);
  const hostilePower = blockaded ? estimateCombatPower(outpost.ships, createInitialResearch(), outpost.shield) : 0;

  let error: CommandError | null = null;
  if (order.targetBodyId === state.homeBodyId || !(order.targetBodyId in BODIES)) error = 'invalidTarget';
  else if (!isSystemUnlocked(state, getSystemForBody(order.targetBodyId).id)) error = 'systemLocked';
  else if (SHIP_TYPES.some((type) => !Number.isInteger(order.ships[type]) || order.ships[type] < 0))
    error = 'invalidCount';
  else if (totalShips(order.ships) === 0) error = 'noShipsSelected';
  else if (SHIP_TYPES.some((type) => order.ships[type] > state.hangar[type])) error = 'notEnoughShips';
  else if (countManualFleets(state.fleets) >= getMaxFleets(state.research)) error = 'fleetLimitReached';
  else if (order.mission === 'spy' && !(order.targetBodyId in state.outposts) && !(order.targetBodyId in state.colonies))
    error = 'invalidTarget';
  else if (order.mission === 'spy' && order.ships.probe < 1) error = 'probeRequired';
  else if (order.mission === 'attack' && !blockaded) error = 'outpostAlreadyCleared';
  else if (order.mission === 'colonize' && colonized) error = 'alreadyColonized';
  else if (order.mission === 'colonize' && blockaded) error = 'outpostBlockingColonization';
  else if (order.mission === 'colonize' && order.ships.colonyShip < 1) error = 'colonyShipRequired';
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
    intelScore:
      order.mission === 'spy'
        ? scoreSpyRun(getIntelPower(order.ships), getSpyDefenseRating(state, order.targetBodyId))
        : null,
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
      rebuildAt: state.colonies[fleet.targetBodyId] ? null : state.simTime + OUTPOST_REBUILD_DELAY,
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

function resolveColonizeArrival(state: GameState, fleet: Fleet): GameState {
  const target = fleet.targetBodyId;
  const outpost = state.outposts[target];
  // If already colonized or outpost regrouped while in transit, turn around safely.
  if (state.colonies[target] || isOutpostActive(outpost) || fleet.ships.colonyShip < 1) {
    const returning = buildReturnFleet(state, fleet, fleet.ships, createResources());
    return pushEvent(
      { ...state, fleets: state.fleets.map((f) => (f.id === fleet.id ? returning : f)) },
      { type: 'fleetArrived', bodyId: target, mission: fleet.mission },
    );
  }

  const colony: Colony = {
    bodyId: target,
    foundedAt: state.simTime,
    level: 1,
    specialization: 'extraction',
    storage: createResources({ alloys: 60, helium3: 30 }),
    upgradeJob: null,
  };

  const remainingShips: ShipCounts = {
    ...fleet.ships,
    colonyShip: fleet.ships.colonyShip - 1,
  };

  const fleets =
    totalShips(remainingShips) > 0
      ? state.fleets.map((f) => (f.id === fleet.id ? buildReturnFleet(state, fleet, remainingShips, createResources()) : f))
      : state.fleets.filter((f) => f.id !== fleet.id);

  const outposts = outpost
    ? { ...state.outposts, [target]: { ...outpost, ships: emptyShips(), rebuildAt: null } }
    : state.outposts;

  return pushEvent(
    {
      ...state,
      fleets,
      colonies: { ...state.colonies, [target]: colony },
      outposts,
    },
    { type: 'colonyFounded', bodyId: target },
  );
}

function resolveConvoyPickup(state: GameState, fleet: Fleet): GameState {
  const colony = state.colonies[fleet.targetBodyId];
  if (!colony) {
    const returning = buildReturnFleet(state, fleet, fleet.ships, createResources());
    return { ...state, fleets: state.fleets.map((f) => (f.id === fleet.id ? returning : f)) };
  }

  const { loaded, remaining } = loadCargoFromDepot(colony.storage, getCargoCapacity(fleet.ships));
  const returning = buildReturnFleet(state, fleet, fleet.ships, loaded);

  return {
    ...state,
    colonies: { ...state.colonies, [colony.bodyId]: { ...colony, storage: remaining } },
    fleets: state.fleets.map((f) => (f.id === fleet.id ? returning : f)),
  };
}

/**
 * Event handler: a spy fleet reached its target. Compiles the graded intel
 * report (scored against the CURRENT garrison snapshot at arrival), files it
 * and turns the intact probe swarm around. Never mutates combat balance.
 */
function resolveSpyArrival(state: GameState, fleet: Fleet): GameState {
  const report = evaluateSpyReport(state, fleet.targetBodyId, fleet.ships);
  const grade = spyGradeForScore(report.powerScore);
  const returning = buildReturnFleet(state, fleet, fleet.ships, createResources());
  return pushEvent(
    pushIntelReport(
      { ...state, fleets: state.fleets.map((f) => (f.id === fleet.id ? returning : f)) },
      report,
    ),
    {
      type: 'fleetSpyReport',
      bodyId: fleet.targetBodyId,
      grade,
      powerScore: report.powerScore,
    },
  );
}

/** Event handler: a fleet reached the end of its current leg at `state.simTime`. */
export function handleFleetArrival(state: GameState, fleetId: string): GameState {
  const fleet = state.fleets.find((f) => f.id === fleetId);
  if (!fleet) return state;

  if (fleet.phase === 'outbound') {
    if (fleet.mission === 'attack') return resolveOutpostAssault(state, fleet);
    if (fleet.mission === 'colonize') return resolveColonizeArrival(state, fleet);
    if (fleet.mission === 'transport') return resolveConvoyPickup(state, fleet);
    if (fleet.mission === 'spy') return resolveSpyArrival(state, fleet);

    const cargo = getMissionYield(state, fleet.mission, fleet.targetBodyId, fleet.ships);
    const returning = buildReturnFleet(state, fleet, fleet.ships, cargo);
    let next: GameState = pushEvent(
      { ...state, fleets: state.fleets.map((f) => (f.id === fleetId ? returning : f)) },
      { type: 'fleetArrived', bodyId: fleet.targetBodyId, mission: fleet.mission },
    );
    // Compat note (Etappe 6): the survey resource return above is untouched;
    // the scan report is an ADDITIVE dossier entry — yields keep their height.
    if (fleet.mission === 'survey') {
      next = pushIntelReport(next, evaluateSurveyScan(next, fleet.targetBodyId, fleet.ships));
    }
    return next;
  }

  // Returning automated convoy: keep freighters dedicated to the route unless the route was removed.
  if (fleet.routeId) {
    const route = state.tradeRoutes.find((r) => r.id === fleet.routeId);
    if (route) {
      const updatedRoutes = state.tradeRoutes.map((r) =>
        r.id === route.id
          ? {
              ...r,
              totalDelivered: addResources(r.totalDelivered, fleet.cargo),
              nextDispatchAt: state.simTime + CONVOY_TURNAROUND_SECONDS,
            }
          : r,
      );
      const nextState: GameState = {
        ...state,
        resources: addResources(state.resources, fleet.cargo),
        fleets: state.fleets.filter((f) => f.id !== fleetId),
        tradeRoutes: updatedRoutes,
      };
      return hasAnyResources(fleet.cargo)
        ? pushEvent(nextState, { type: 'convoyDelivered', bodyId: fleet.targetBodyId, resources: fleet.cargo })
        : nextState;
    }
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
