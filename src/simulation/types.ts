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

/*
 * Body identities are derived from the star-system definitions (see
 * data/systems.ts): every celestial body belongs to exactly one system and
 * BODY_IDS aggregates them. Types and values meet here, hence the carefully
 * one-directional runtime dependency (types.ts -> data/systems.ts), while
 * systems.ts only imports types from this module.
 */
import { STAR_SYSTEMS } from './data/systems.ts';

/** Union of every system's body-id tuple, preserving declaration order. */
type SystemBodyIds = (typeof STAR_SYSTEMS)[number]['bodyIds'];

export const BODY_IDS: SystemBodyIds = STAR_SYSTEMS.flatMap((system) => [
  ...system.bodyIds,
]) as unknown as SystemBodyIds;
export type BodyId = SystemBodyIds[number];
export type ColonizableBodyId = Exclude<BodyId, 'aurora'>;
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
/* Research & technologies                                             */
/* ------------------------------------------------------------------ */

export const TECH_IDS = [
  'ionDrives',
  'fusionContainment',
  'miningLasers',
  'plasmaWeapons',
  'harmonicShields',
  'astrocartography',
] as const;
export type TechId = (typeof TECH_IDS)[number];
export type TechLevels = Record<TechId, number>;

export interface TechRequirement {
  techId: TechId;
  level: number;
}

export interface TechDefinition {
  id: TechId;
  maxLevel: number;
  baseCost: ResourceAmounts;
  costGrowth: number;
  baseDuration: SimSeconds;
  durationGrowth: number;
  requiredModule?: ModuleType;
  prerequisiteTech?: TechRequirement;
}

export interface ResearchJob {
  id: string;
  techId: TechId;
  targetLevel: number;
  cost: ResourceAmounts;
  duration: SimSeconds;
  startTime: SimSeconds;
}

/* ------------------------------------------------------------------ */
/* Ships & fleets                                                      */
/* ------------------------------------------------------------------ */

export const SHIP_TYPES = ['scout', 'freighter', 'corvette', 'frigate', 'colonyShip', 'probe'] as const;
export type ShipType = (typeof SHIP_TYPES)[number];
export type ShipCounts = Record<ShipType, number>;

export interface ShipDefinition {
  type: ShipType;
  cost: ResourceAmounts;
  buildTime: SimSeconds;
  /** Base distance units per sim second (before tech bonuses). */
  speed: number;
  /** Base Helium-3 burned per distance unit (one way, before tech bonuses). */
  fuelPerDistance: number;
  cargoCapacity: number;
  surveyPower: number;
  /**
   * Surveillance-field strength contributed per unit on spy missions (Etappe 6).
   * Feeds the intercept scorer (`scoreSpyRun` in fleets.ts); zero for ships
   * without sensor packages.
   */
  intelPower: number;
  attack: number;
  shield: number;
  hull: number;
  requiredTech?: TechRequirement;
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

export const MISSION_TYPES = ['survey', 'harvest', 'attack', 'colonize', 'transport', 'spy'] as const;
export type MissionType = (typeof MISSION_TYPES)[number];
/** Missions manually selectable in the Dispatch Fleet menu. */
export const DISPATCHABLE_MISSIONS = ['survey', 'harvest', 'attack', 'colonize', 'spy'] as const;
export type DispatchableMission = (typeof DISPATCHABLE_MISSIONS)[number];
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
  /** Present when this fleet belongs to an automated freighter convoy route. */
  routeId?: string;
}

export interface DispatchOrder {
  targetBodyId: BodyId;
  mission: MissionType;
  ships: ShipCounts;
}

/* ------------------------------------------------------------------ */
/* Colonies & automated freighter convoy routes                        */
/* ------------------------------------------------------------------ */

export const COLONY_SPECIALIZATIONS = ['extraction', 'telemetry', 'bastion'] as const;
export type ColonySpecialization = (typeof COLONY_SPECIALIZATIONS)[number];

export interface ColonyUpgradeJob {
  targetLevel: number;
  cost: ResourceAmounts;
  duration: SimSeconds;
  startTime: SimSeconds;
}

export interface Colony {
  bodyId: BodyId;
  foundedAt: SimSeconds;
  level: number;
  specialization: ColonySpecialization;
  /** Resources extracted into the local orbital depot awaiting convoy pickup. */
  storage: ResourceAmounts;
  upgradeJob: ColonyUpgradeJob | null;
}

export interface TradeRoute {
  id: string;
  colonyBodyId: BodyId;
  /** Dedicated freighters assigned to this route (held outside the hangar). */
  freighters: number;
  enabled: boolean;
  /** Next sim timestamp at which the route checks whether to launch a convoy. */
  nextDispatchAt: SimSeconds;
  /** Cumulative resources delivered to the home station. */
  totalDelivered: ResourceAmounts;
}

/* ------------------------------------------------------------------ */
/* Hostile outposts, raider fleets & combat                            */
/* ------------------------------------------------------------------ */

export interface HostileOutpost {
  bodyId: BodyId;
  level: number;
  /** Defending ships; all zero while the sector is pacified. */
  ships: ShipCounts;
  /** Fortification shield strength regenerated per battle. */
  shield: number;
  /** Resource cache available to plunder on victory. */
  loot: ResourceAmounts;
  /** Sim time at which a defeated outpost re-establishes (null while active). */
  rebuildAt: SimSeconds | null;
}

export interface HostileFleet {
  id: string;
  originBodyId: BodyId;
  targetBodyId: BodyId;
  ships: ShipCounts;
  launchPosition: Vec3;
  departureTime: SimSeconds;
  arrivalTime: SimSeconds;
  speed: number;
}

export type BattleKind = 'assault' | 'defense';
export type BattleOutcome = 'victory' | 'defeat' | 'draw';

export interface CombatSideSummary {
  shipsInitial: ShipCounts;
  shipsLost: ShipCounts;
  shipsSurvived: ShipCounts;
  shieldInitial: number;
}

export interface BattleRoundLog {
  round: number;
  attackerDamage: number;
  defenderDamage: number;
  attackerShieldAbsorbed: number;
  defenderShieldAbsorbed: number;
  attackerRemaining: number;
  defenderRemaining: number;
}

export interface BattleReport {
  id: string;
  simTime: SimSeconds;
  bodyId: BodyId;
  kind: BattleKind;
  /** Outcome from the player's perspective. */
  outcome: BattleOutcome;
  player: CombatSideSummary;
  hostile: CombatSideSummary;
  rounds: BattleRoundLog[];
  /** Resources plundered/salvaged on victory, or pillaged by raiders on defeat. */
  loot: ResourceAmounts;
}

/* ------------------------------------------------------------------ */
/* Intel reports (Etappe 6: espionage & survey scans)                   */
/* ------------------------------------------------------------------ */

/** Mission kinds that file intel reports into `GameState.reports`. */
export type IntelMission = 'spy' | 'survey';

/** How trustworthy a single reported fact is — driven by the report's score. */
export type IntelCertainty = 'low' | 'medium' | 'high';

/** Graded accuracy of a spy run: deeper grades unlock richer fact payloads. */
export type SpyGrade = 'contact' | 'defenses' | 'resources';

/**
 * One disclosed datum inside an intel report. `kind` selects the UI label
 * (`intel.fact.*`), `value` is the display-ready magnitude, `certainty` scales
 * the report-row reliability bar with the mission's powerScore.
 */
export interface IntelFact {
  kind: string;
  value: string;
  certainty: IntelCertainty;
}

export interface SpyReportPayload {
  mission: 'spy';
  grade: SpyGrade;
  facts: IntelFact[];
}

export interface SurveyScanPayload {
  mission: 'survey';
  /** Rough resource-vector read of the scanned body, banded by scan power. */
  facts: IntelFact[];
}

export type IntelReportPayload = SpyReportPayload | SurveyScanPayload;

/** A filed intel dossier entry (capped ring buffer, newest first). */
export interface IntelReport {
  id: string;
  mission: IntelMission;
  bodyId: BodyId;
  /** Sim time at which the fleet arrived and compiled the report. */
  createdAt: SimSeconds;
  /** 0–100 quality score; drives fact disclosure and the UI certainty bars. */
  powerScore: number;
  payload: IntelReportPayload;
}

/* ------------------------------------------------------------------ */
/* Events & game state                                                 */
/* ------------------------------------------------------------------ */

export type GameEvent = { id: string; simTime: SimSeconds } & (
  | { type: 'moduleCompleted'; moduleType: ModuleType }
  | { type: 'shipCompleted'; shipType: ShipType; count: number }
  | { type: 'researchCompleted'; techId: TechId; level: number }
  | { type: 'fleetDispatched'; bodyId: BodyId; mission: MissionType }
  | { type: 'fleetArrived'; bodyId: BodyId; mission: MissionType }
  | { type: 'fleetReturned'; bodyId: BodyId; resources: ResourceAmounts }
  | { type: 'colonyFounded'; bodyId: BodyId }
  | { type: 'colonyUpgraded'; bodyId: BodyId; level: number }
  | { type: 'convoyDelivered'; bodyId: BodyId; resources: ResourceAmounts }
  | { type: 'systemUnlocked'; systemId: StarSystemId }
  | { type: 'raidIncoming'; originBodyId: BodyId; arrivalTime: SimSeconds }
  | { type: 'battleResolved'; reportId: string; bodyId: BodyId; kind: BattleKind; outcome: BattleOutcome }
  | { type: 'outpostRegrouped'; bodyId: BodyId }
  | { type: 'fleetSpyReport'; bodyId: BodyId; grade: SpyGrade; powerScore: number }
);

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
export type GameEventInput = DistributiveOmit<GameEvent, 'id' | 'simTime'>;

/* ------------------------------------------------------------------ */
/* Galaxy                                                              */
/* ------------------------------------------------------------------ */

/** Literal ids of every defined star system (derived, see data/systems.ts). */
export type StarSystemId = (typeof STAR_SYSTEMS)[number]['id'];

/** Player progression through the galaxy (v4+). */
export interface GalaxyState {
  /** Systems the player has unlocked; starts with the home system only. */
  unlockedSystems: StarSystemId[];
}

/** Developer/balancing extras (stage 3.5). Optional per save. */
export interface SandboxSettings {
  /**
   * Simulation time factor applied inside `advance()` (dt only — never
   * durations or timestamps). Valid values come from SANDBOX_BOOST_STEPS.
   */
  multiplier: number;
}

export interface GameState {
  version: number;
  createdAt: Timestamp;
  /** Wall-clock time at which `simTime` was last brought up to date. */
  lastUpdatedAt: Timestamp;
  simTime: SimSeconds;
  galaxy: GalaxyState;
  /**
   * Sandbox boost (developer/balancing mode), absent (= undefined) means OFF.
   *
   * Flow/default convention for later `sandbox.*` fields: the field is OPTIONAL
   * on GameState, so new games simply do not set it (see createInitialState)
   * and absent always reads as the neutral default (OFF). migrateSave treats a
   * missing field as OFF and strips malformed values — no save-schema bump or
   * migration wiring is needed; the SAVE_VERSION stays 4 while the field is
   * purely additive. Persistence (localStorage + ServerSave) carries it inside
   * the regular GameState pipeline, never as separate UI-only state.
   */
  sandbox?: SandboxSettings;
  resources: ResourceAmounts;
  homeBodyId: BodyId;
  modules: StationModule[];
  constructionQueue: ConstructionJob[];
  shipyardQueue: ShipJob[];
  research: TechLevels;
  researchQueue: ResearchJob | null;
  hangar: ShipCounts;
  fleets: Fleet[];
  colonies: Partial<Record<BodyId, Colony>>;
  tradeRoutes: TradeRoute[];
  outposts: Partial<Record<BodyId, HostileOutpost>>;
  hostileFleets: HostileFleet[];
  nextRaidAt: SimSeconds;
  battleReports: BattleReport[];
  /**
   * Intel dossier (Etappe 6): graded spy debriefings + survey scan snippets.
   * Newest-first ring buffer capped at MAX_INTEL_REPORTS. Purely additive vs
   * earlier v4 saves — migrateSave defaults the field to [] (no version bump).
   */
  reports: IntelReport[];
  events: GameEvent[];
  nextId: number;
}

/* ------------------------------------------------------------------ */
/* Commands                                                            */
/* ------------------------------------------------------------------ */

export type GameCommand =
  | { type: 'buildModule'; moduleType: ModuleType }
  | { type: 'buildShips'; shipType: ShipType; count: number }
  | { type: 'startResearch'; techId: TechId }
  | { type: 'cancelResearch' }
  | { type: 'dispatchFleet'; order: DispatchOrder }
  | { type: 'upgradeColony'; bodyId: BodyId }
  | { type: 'setColonySpecialization'; bodyId: BodyId; specialization: ColonySpecialization }
  | { type: 'configureTradeRoute'; colonyBodyId: BodyId; freighters: number; enabled: boolean }
  | { type: 'dispatchTradeRouteNow'; colonyBodyId: BodyId }
  | { type: 'removeTradeRoute'; colonyBodyId: BodyId }
  | { type: 'unlockSystem'; systemId: StarSystemId };

export type CommandError =
  | 'insufficientResources'
  | 'maxModulesReached'
  | 'noFreeSlot'
  | 'queueFull'
  | 'shipyardRequired'
  | 'noShipsSelected'
  | 'notEnoughShips'
  | 'invalidTarget'
  | 'invalidCount'
  | 'researchBusy'
  | 'noActiveResearch'
  | 'maxTechLevelReached'
  | 'techPrerequisiteMissing'
  | 'modulePrerequisiteMissing'
  | 'fleetLimitReached'
  | 'outpostAlreadyCleared'
  | 'alreadyColonized'
  | 'outpostBlockingColonization'
  | 'colonyShipRequired'
  | 'probeRequired'
  | 'colonyNotFound'
  | 'colonyUpgradeBusy'
  | 'maxColonyLevelReached'
  | 'routeBusy'
  | 'systemUnknown'
  | 'systemAlreadyUnlocked'
  | 'systemTierLocked'
  | 'systemLocked';

export type CommandResult = { ok: true; state: GameState } | { ok: false; error: CommandError };
