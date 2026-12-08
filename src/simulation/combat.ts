import {
  MAX_BATTLE_REPORTS,
  MAX_COMBAT_ROUNDS,
  MAX_RAID_PILLAGE_RATIO,
  MIN_TRAVEL_TIME,
  RAID_INTERVAL,
  SALVAGE_RATIO,
} from './constants.ts';
import { OUTPOST_TEMPLATES } from './data/outposts.ts';
import { SHIPS } from './data/ships.ts';
import { getShieldStrength, hasShipyard } from './economy.ts';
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
import { createInitialResearch, getAttackMultiplier, getHullShieldMultiplier } from './research.ts';
import { addResources, createResources, scaleResources, subtractResources } from './resources.ts';
import {
  SHIP_TYPES,
  type BattleOutcome,
  type BattleReport,
  type BattleRoundLog,
  type BodyId,
  type CombatSideSummary,
  type GameState,
  type HostileFleet,
  type HostileOutpost,
  type ResourceAmounts,
  type ShipCounts,
  type ShipType,
  type SimSeconds,
  type TechLevels,
  type Vec3,
} from './types.ts';

/** Screening order: light escorts take fire first; cargo freighters and colony arks are screened last. */
const TARGET_PRIORITY: readonly ShipType[] = ['scout', 'corvette', 'frigate', 'freighter', 'colonyShip'];
const STATION_TURRET_FIREPOWER_RATIO = 0.08;

export function emptyShips(): ShipCounts {
  return { scout: 0, freighter: 0, corvette: 0, frigate: 0, colonyShip: 0, probe: 0 };
}

export function countAllShips(ships: ShipCounts): number {
  return SHIP_TYPES.reduce((sum, type) => sum + ships[type], 0);
}

export function isOutpostActive(
  outpost: HostileOutpost | undefined,
): outpost is HostileOutpost & { rebuildAt: null } {
  return Boolean(outpost && outpost.rebuildAt === null && countAllShips(outpost.ships) > 0);
}

/** Single scalar combat rating for UI comparison. */
export function estimateCombatPower(
  ships: ShipCounts,
  research: TechLevels = createInitialResearch(),
  fortShield = 0,
): number {
  const atkMult = getAttackMultiplier(research);
  const defMult = getHullShieldMultiplier(research);
  let power = fortShield * 0.9;
  for (const type of SHIP_TYPES) {
    const count = ships[type];
    if (count <= 0) continue;
    const def = SHIPS[type];
    const offense = def.attack * atkMult * 3.2;
    const durability = (def.hull + def.shield * 2) * defMult * 0.45;
    power += count * (offense + durability);
  }
  return Math.round(power);
}

export interface CombatSideInput {
  ships: ShipCounts;
  attackMultiplier: number;
  defenseMultiplier: number;
  /** Fortification or station shield bubble. */
  fortShield: number;
  /** Defensive turret fire per round when fortShield > 0 (e.g. shielded station). */
  turretFirepower?: number;
}

export interface CombatResolution {
  attacker: CombatSideSummary;
  defender: CombatSideSummary;
  attackerFortRemaining: number;
  defenderFortRemaining: number;
  rounds: BattleRoundLog[];
}

interface MutableSide {
  initial: ShipCounts;
  alive: ShipCounts;
  hullPool: Record<ShipType, number>;
  unitHull: Record<ShipType, number>;
  unitShield: Record<ShipType, number>;
  unitAttack: Record<ShipType, number>;
  fortInitial: number;
  fortCurrent: number;
  turretFirepower: number;
}

function initSide(input: CombatSideInput): MutableSide {
  const initial = { ...input.ships };
  const alive = { ...input.ships };
  const hullPool = emptyShips();
  const unitHull = emptyShips();
  const unitShield = emptyShips();
  const unitAttack = emptyShips();

  for (const type of SHIP_TYPES) {
    const def = SHIPS[type];
    unitHull[type] = def.hull * input.defenseMultiplier;
    unitShield[type] = def.shield * input.defenseMultiplier;
    unitAttack[type] = def.attack * input.attackMultiplier;
    hullPool[type] = initial[type] * unitHull[type];
  }

  return {
    initial,
    alive,
    hullPool,
    unitHull,
    unitShield,
    unitAttack,
    fortInitial: input.fortShield,
    fortCurrent: input.fortShield,
    turretFirepower: input.turretFirepower ?? 0,
  };
}

function computeVolley(side: MutableSide): number {
  let damage = side.fortCurrent > 0 ? side.turretFirepower : 0;
  for (const type of SHIP_TYPES) damage += side.alive[type] * side.unitAttack[type];
  return damage;
}

function applyIncomingDamage(target: MutableSide, rawDamage: number): number {
  let remaining = rawDamage;
  let absorbed = 0;

  if (target.fortCurrent > 0 && remaining > 0) {
    const fortHit = Math.min(target.fortCurrent, remaining);
    target.fortCurrent -= fortHit;
    remaining -= fortHit;
    absorbed += fortHit;
  }

  let fleetShield = 0;
  for (const type of SHIP_TYPES) fleetShield += target.alive[type] * target.unitShield[type];
  if (fleetShield > 0 && remaining > 0) {
    const shieldHit = Math.min(fleetShield, remaining);
    remaining -= shieldHit;
    absorbed += shieldHit;
  }

  for (const type of TARGET_PRIORITY) {
    if (remaining <= 0) break;
    const pool = target.hullPool[type];
    if (pool <= 0) continue;
    const hullHit = Math.min(pool, remaining);
    target.hullPool[type] = pool - hullHit;
    remaining -= hullHit;
    target.alive[type] = target.hullPool[type] > 1e-6 ? Math.ceil(target.hullPool[type] / target.unitHull[type]) : 0;
  }

  // Fortification shield regenerates slightly between rounds if not collapsed.
  if (target.fortCurrent > 0) {
    target.fortCurrent = Math.min(target.fortInitial, target.fortCurrent + target.fortInitial * 0.15);
  }

  return absorbed;
}

function summarizeSide(side: MutableSide): CombatSideSummary {
  const lost = emptyShips();
  for (const type of SHIP_TYPES) lost[type] = side.initial[type] - side.alive[type];
  return {
    shipsInitial: side.initial,
    shipsLost: lost,
    shipsSurvived: { ...side.alive },
    shieldInitial: Math.round(side.fortInitial),
  };
}

/** Deterministic multi-round fleet & fortification battle resolver. */
export function resolveCombat(attackerInput: CombatSideInput, defenderInput: CombatSideInput): CombatResolution {
  const attacker = initSide(attackerInput);
  const defender = initSide(defenderInput);
  const rounds: BattleRoundLog[] = [];

  for (let round = 1; round <= MAX_COMBAT_ROUNDS; round++) {
    const attackerHasForce = countAllShips(attacker.alive) > 0;
    const defenderHasForce = countAllShips(defender.alive) > 0 || defender.fortCurrent > 0;
    if (!attackerHasForce || !defenderHasForce) break;

    const atkDamage = computeVolley(attacker);
    const defDamage = computeVolley(defender);

    const defAbsorbed = applyIncomingDamage(defender, atkDamage);
    const atkAbsorbed = applyIncomingDamage(attacker, defDamage);

    rounds.push({
      round,
      attackerDamage: Math.round(atkDamage),
      defenderDamage: Math.round(defDamage),
      attackerShieldAbsorbed: Math.round(atkAbsorbed),
      defenderShieldAbsorbed: Math.round(defAbsorbed),
      attackerRemaining: countAllShips(attacker.alive),
      defenderRemaining: countAllShips(defender.alive),
    });

    if (countAllShips(attacker.alive) === 0) break;
    if (countAllShips(defender.alive) === 0 && defender.fortCurrent <= 0) break;
  }

  return {
    attacker: summarizeSide(attacker),
    defender: summarizeSide(defender),
    attackerFortRemaining: attacker.fortCurrent,
    defenderFortRemaining: defender.fortCurrent,
    rounds,
  };
}

export function computeSalvage(destroyedShips: ShipCounts): ResourceAmounts {
  let salvage = createResources();
  for (const type of SHIP_TYPES) {
    const lost = destroyedShips[type];
    if (lost > 0) salvage = addResources(salvage, SHIPS[type].cost, lost * SALVAGE_RATIO);
  }
  return scaleResources(salvage, 1, 'floor');
}

export function appendBattleReport(state: GameState, report: BattleReport): GameState {
  const withReport: GameState = {
    ...state,
    battleReports: [report, ...state.battleReports].slice(0, MAX_BATTLE_REPORTS),
  };
  return pushEvent(withReport, {
    type: 'battleResolved',
    reportId: report.id,
    bodyId: report.bodyId,
    kind: report.kind,
    outcome: report.outcome,
  });
}

/* ------------------------------------------------------------------ */
/* Outpost lifecycle & hostile raids                                   */
/* ------------------------------------------------------------------ */

export function rebuildOutpost(state: GameState, bodyId: BodyId): GameState {
  if (bodyId === 'aurora' || state.colonies[bodyId]) return state;
  const template = OUTPOST_TEMPLATES[bodyId];
  const current = state.outposts[bodyId];
  if (!template || !current) return state;

  const rebuilt: HostileOutpost = {
    bodyId,
    level: template.level,
    ships: { ...template.ships },
    shield: template.shield,
    loot: { ...template.loot },
    rebuildAt: null,
  };

  return pushEvent(
    { ...state, outposts: { ...state.outposts, [bodyId]: rebuilt } },
    { type: 'outpostRegrouped', bodyId },
  );
}

function buildRaiderSquadron(simTime: SimSeconds, outpostLevel: number): ShipCounts {
  if (simTime < 650 || outpostLevel <= 1) {
    return { scout: 3, freighter: 0, corvette: 1, frigate: 0, colonyShip: 0, probe: 0 };
  }
  if (simTime < 1400 || outpostLevel === 2) {
    return { scout: 4, freighter: 0, corvette: 2, frigate: 0, colonyShip: 0, probe: 0 };
  }
  return { scout: 4, freighter: 0, corvette: 3, frigate: 1, colonyShip: 0, probe: 0 };
}

function getHostileSquadronSpeed(ships: ShipCounts): number {
  let speed = Infinity;
  for (const type of SHIP_TYPES) if (ships[type] > 0) speed = Math.min(speed, SHIPS[type].speed);
  return Number.isFinite(speed) ? speed : 2;
}

/** Scheduled check: launches a pirate raid from an active outpost if the player is established. */
export function maybeLaunchRaid(state: GameState): GameState {
  const scheduledNext = state.simTime + RAID_INTERVAL;
  if (!hasShipyard(state) || state.hostileFleets.length > 0) {
    return { ...state, nextRaidAt: scheduledNext };
  }

  const activeOutposts = Object.values(state.outposts).filter(isOutpostActive);
  if (activeOutposts.length === 0) {
    return { ...state, nextRaidAt: scheduledNext };
  }

  activeOutposts.sort((a, b) => a.level - b.level);
  const poolSize = state.simTime < 900 ? Math.min(2, activeOutposts.length) : activeOutposts.length;
  const origin = activeOutposts[state.nextId % poolSize];
  const ships = buildRaiderSquadron(state.simTime, origin.level);
  const speed = getHostileSquadronSpeed(ships);
  const launchPosition = getBodyPosition(origin.bodyId, state.simTime);
  const distance = distanceVec(launchPosition, getBodyPosition(state.homeBodyId, state.simTime));
  const arrivalTime = state.simTime + Math.max(MIN_TRAVEL_TIME, distance / speed);

  const raid: HostileFleet = {
    id: `raid-${state.nextId}`,
    originBodyId: origin.bodyId,
    targetBodyId: state.homeBodyId,
    ships,
    launchPosition,
    departureTime: state.simTime,
    arrivalTime,
    speed,
  };

  return pushEvent(
    {
      ...state,
      nextId: state.nextId + 1,
      nextRaidAt: scheduledNext,
      hostileFleets: [...state.hostileFleets, raid],
    },
    { type: 'raidIncoming', originBodyId: origin.bodyId, arrivalTime },
  );
}

/** Event handler: a hostile raider fleet reaches the player's home station. */
export function resolveHostileRaidArrival(state: GameState, raidId: string): GameState {
  const raid = state.hostileFleets.find((f) => f.id === raidId);
  if (!raid) return state;

  const remainingFleets = state.hostileFleets.filter((f) => f.id !== raidId);
  const stationShield = getShieldStrength(state.modules, state.research);

  const combat = resolveCombat(
    {
      ships: raid.ships,
      attackMultiplier: 1,
      defenseMultiplier: 1,
      fortShield: 0,
    },
    {
      ships: state.hangar,
      attackMultiplier: getAttackMultiplier(state.research),
      defenseMultiplier: getHullShieldMultiplier(state.research),
      fortShield: stationShield,
      turretFirepower: stationShield * STATION_TURRET_FIREPOWER_RATIO,
    },
  );

  const raidersAlive = countAllShips(combat.attacker.shipsSurvived);
  const defendersAlive = countAllShips(combat.defender.shipsSurvived);
  const stationHeld = defendersAlive > 0 || combat.defenderFortRemaining > 0;

  let outcome: BattleOutcome;
  if (raidersAlive === 0) outcome = 'victory';
  else if (!stationHeld) outcome = 'defeat';
  else outcome = 'draw';

  let loot = createResources();
  let resources = state.resources;

  if (outcome === 'victory' || outcome === 'draw') {
    loot = computeSalvage(combat.attacker.shipsLost);
    resources = addResources(resources, loot);
  } else {
    const raiderCargo = SHIP_TYPES.reduce(
      (sum, type) => sum + combat.attacker.shipsSurvived[type] * SHIPS[type].cargoCapacity,
      0,
    );
    const maxAlloys = Math.floor(resources.alloys * MAX_RAID_PILLAGE_RATIO);
    const maxHelium = Math.floor(resources.helium3 * MAX_RAID_PILLAGE_RATIO);
    const takenAlloys = Math.min(maxAlloys, Math.floor(raiderCargo * 0.65));
    const takenHelium = Math.min(maxHelium, Math.max(0, raiderCargo - takenAlloys));
    loot = createResources({ alloys: takenAlloys, helium3: takenHelium });
    resources = subtractResources(resources, loot);
  }

  const report: BattleReport = {
    id: `bat-${state.nextId}`,
    simTime: state.simTime,
    bodyId: state.homeBodyId,
    kind: 'defense',
    outcome,
    player: combat.defender,
    hostile: combat.attacker,
    rounds: combat.rounds,
    loot,
  };

  return appendBattleReport(
    {
      ...state,
      nextId: state.nextId + 1,
      resources,
      hangar: combat.defender.shipsSurvived,
      hostileFleets: remainingFleets,
    },
    report,
  );
}

/* ------------------------------------------------------------------ */
/* Hostile flight path (shared with 3D scene)                          */
/* ------------------------------------------------------------------ */

const UP = vec3(0, 1, 0);

export function getHostileFleetProgress(fleet: HostileFleet, time: SimSeconds): number {
  const duration = fleet.arrivalTime - fleet.departureTime;
  return duration > 0 ? clamp((time - fleet.departureTime) / duration, 0, 1) : 1;
}

export function getHostileFleetPosition(fleet: HostileFleet, time: SimSeconds): Vec3 {
  const clampedTime = Math.min(time, fleet.arrivalTime);
  const to = getBodyPosition(fleet.targetBodyId, clampedTime);
  const direction = subVec(to, fleet.launchPosition);
  const distance = distanceVec(fleet.launchPosition, to);
  let lateral = normalizeVec(crossVec(direction, UP));
  if (lateral.x === 0 && lateral.y === 0 && lateral.z === 0) lateral = vec3(1, 0, 0);
  const control = addVec(
    lerpVec(fleet.launchPosition, to, 0.5),
    addVec(scaleVec(UP, distance * 0.1), scaleVec(lateral, -distance * 0.08)),
  );
  return quadraticBezier(fleet.launchPosition, control, to, smoothstep01(getHostileFleetProgress(fleet, clampedTime)));
}
