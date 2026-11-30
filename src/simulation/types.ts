/**
 * Core simulation types. This module (and everything in src/simulation) must
 * stay framework-free: no React, no three.js, no store imports. It is shared
 * between the browser and the server.
 */

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const RESOURCE_TYPES = ['alloys', 'helium3', 'quantumCores', 'navData'] as const;
export type ResourceType = (typeof RESOURCE_TYPES)[number];
export type ResourceAmounts = Record<ResourceType, number>;

/** Milliseconds since the Unix epoch (wall clock). */
export type Timestamp = number;
/** Seconds of in-game simulation time. */
export type SimSeconds = number;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/* ------------------------------------------------------------------ */
/* Celestial bodies                                                    */
/* ------------------------------------------------------------------ */

export const BODY_IDS = ['cinder', 'aurora', 'kessler', 'tethys', 'nyx'] as const;
export type BodyId = (typeof BODY_IDS)[number];
export type BodyKind = 'lavaWorld' | 'terranWorld' | 'asteroidBelt' | 'gasGiant' | 'iceWorld';

/** Keplerian orbital elements. Angles are in radians, the period in sim seconds. */
export interface OrbitalElements {
  semiMajorAxis: number;
  eccentricity: number;
  inclination: number;
  longitudeOfAscendingNode: number;
  argumentOfPeriapsis: number;
  period: SimSeconds;
  meanAnomalyAtEpoch: number;
}

export interface CelestialBody {
  id: BodyId;
  kind: BodyKind;
  radius: number;
  orbit: OrbitalElements;
  rotationPeriod: SimSeconds;
  axialTilt: number;
  /** Resources gained per unit of cargo capacity on a harvest mission. */
  harvestYield: Partial<ResourceAmounts>;
  /** Resources gained per unit of survey power on a survey mission. */
  surveyReward: Partial<ResourceAmounts>;
}

/* ------------------------------------------------------------------ */
/* Station modules                                                     */
/* ------------------------------------------------------------------ */

export const MODULE_TYPES = [
  'solarArray',
  'alloyRefinery',
  'heliumExtractor',
  'quantumLab',
  'navArray',
  'shipyard',
  'shieldGenerator',
] as const;
export type ModuleType = (typeof MODULE_TYPES)[number];

export interface ModuleDefinition {
  type: ModuleType;
  baseCost: ResourceAmounts;
  baseBuildTime: SimSeconds;
  /** Positive values produce energy, negative values consume it. */
  energy: number;
  /** Production per sim second at 100 % energy efficiency. */
  production: Partial<ResourceAmounts>;
  shieldStrength: number;
  maxCount: number;
  /** Docking slots in order of preference (always contains every slot). */
  slotPreference: readonly number[];
}

export interface StationModule {
  id: string;
  type: ModuleType;
  slot: number;
  completedAt: SimSeconds;
}

export interface ConstructionJob {
  id: string;
  moduleType: ModuleType;
  slot: number;
  cost: ResourceAmounts;
  duration: SimSeconds;
  /** Null while the job waits in the queue. */
  startTime: SimSeconds | null;
}

/* ------------------------------------------------------------------ */
/* Ships & fleets                                                      */
/* ------------------------------------------------------------------ */

export const SHIP_TYPES = ['scout', 'freighter', 'corvette'] as const;
export type ShipType = (typeof SHIP_TYPES)[number];
export type ShipCounts = Record<ShipType, number>;

export interface ShipDefinition {
  type: ShipType;
  cost: ResourceAmounts;
  buildTime: SimSeconds;
  /** Distance units per sim second. */
  speed: number;
  /** Helium-3 burned per distance unit (one way). */
  fuelPerDistance: number;
  cargoCapacity: number;
  surveyPower: number;
  attack: number;
  hull: number;
}

export interface ShipJob {
  id: string;
  shipType: ShipType;
  ordered: number;
  remaining: number;
  durationPerShip: SimSeconds;
  /** Start time of the ship currently under construction (null while waiting). */
  currentStart: SimSeconds | null;
}

export const MISSION_TYPES = ['survey', 'harvest'] as const;
export type MissionType = (typeof MISSION_TYPES)[number];
export type FleetPhase = 'outbound' | 'returning';

export interface Fleet {
  id: string;
  ships: ShipCounts;
  mission: MissionType;
  targetBodyId: BodyId;
  homeBodyId: BodyId;
  phase: FleetPhase;
  /** Body the current leg started from. */
  legFromBodyId: BodyId;
  /** Body the current leg is heading to (a moving target). */
  legToBodyId: BodyId;
  /** World position at departure of the current leg. */
  launchPosition: Vec3;
  departureTime: SimSeconds;
  arrivalTime: SimSeconds;
  /** 3D distance between origin and target at departure time. */
  legDistance: number;
  speed: number;
  cargo: ResourceAmounts;
  fuelPaid: number;
}

export interface DispatchOrder {
  targetBodyId: BodyId;
  mission: MissionType;
  ships: ShipCounts;
}

/* ------------------------------------------------------------------ */
/* Events & game state                                                 */
/* ------------------------------------------------------------------ */

export type GameEvent = { id: string; simTime: SimSeconds } & (
  | { type: 'moduleCompleted'; moduleType: ModuleType }
  | { type: 'shipCompleted'; shipType: ShipType; count: number }
  | { type: 'fleetDispatched'; bodyId: BodyId; mission: MissionType }
  | { type: 'fleetArrived'; bodyId: BodyId; mission: MissionType }
  | { type: 'fleetReturned'; bodyId: BodyId; resources: ResourceAmounts }
);

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type GameEventInput = DistributiveOmit<GameEvent, 'id' | 'simTime'>;

export interface GameState {
  version: number;
  createdAt: Timestamp;
  /** Wall-clock time at which `simTime` was last brought up to date. */
  lastUpdatedAt: Timestamp;
  simTime: SimSeconds;
  resources: ResourceAmounts;
  homeBodyId: BodyId;
  modules: StationModule[];
  constructionQueue: ConstructionJob[];
  shipyardQueue: ShipJob[];
  hangar: ShipCounts;
  fleets: Fleet[];
  events: GameEvent[];
  nextId: number;
}

/* ------------------------------------------------------------------ */
/* Commands                                                            */
/* ------------------------------------------------------------------ */

export type CommandError =
  | 'insufficientResources'
  | 'maxModulesReached'
  | 'noFreeSlot'
  | 'queueFull'
  | 'shipyardRequired'
  | 'noShipsSelected'
  | 'notEnoughShips'
  | 'invalidTarget'
  | 'invalidCount';

export type CommandResult = { ok: true; state: GameState } | { ok: false; error: CommandError };
