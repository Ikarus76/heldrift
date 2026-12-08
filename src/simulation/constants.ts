import type { ResourceAmounts } from './types.ts';

/** Bump when the persisted GameState shape changes incompatibly. */
export const SAVE_VERSION = 4;

export const STATION_SLOT_COUNT = 12;
export const MAX_CONSTRUCTION_QUEUE = 3;
export const MAX_SHIPYARD_QUEUE = 5;
export const MAX_SHIPS_PER_ORDER = 50;
/** Espionage drones are small-batch hardware: tighter per-order cap. */
export const PROBE_MAX_ORDER = 20;
export const MAX_EVENT_LOG = 40;
export const MAX_BATTLE_REPORTS = 20;
/** Ring-buffer size of the intel dossier (`GameState.reports`). */
export const MAX_INTEL_REPORTS = 24;

/** Base concurrent player fleets; increased by Astrocartography. */
export const BASE_MAX_FLEETS = 2;

/** Colony & automated convoy parameters. */
export const MAX_COLONY_LEVEL = 5;
export const BASE_COLONY_STORAGE = 600;
export const COLONY_STORAGE_GROWTH = 1.55;
export const COLONY_RATE_GROWTH = 0.45;
export const COLONY_UPGRADE_COST_GROWTH = 1.75;
export const COLONY_UPGRADE_TIME_GROWTH = 1.45;
export const MAX_ROUTE_FREIGHTERS = 20;
export const CONVOY_TURNAROUND_SECONDS = 12;
export const CONVOY_RETRY_SECONDS = 20;
export const MIN_CONVOY_CARGO_TO_LAUNCH = 25;

/** Each additional module of the same type costs this factor more. */
export const MODULE_COST_GROWTH = 1.6;
/** Each additional module of the same type takes this factor longer. */
export const MODULE_TIME_GROWTH = 1.35;

/** Production of the station core (per sim second), independent of energy. */
export const BASE_PRODUCTION: ResourceAmounts = {
  alloys: 1.2,
  helium3: 0.6,
  quantumCores: 0.03,
  navData: 0.05,
};
/** Energy produced by the station core reactor. */
export const BASE_ENERGY = 15;

export const STARTING_RESOURCES: ResourceAmounts = {
  alloys: 600,
  helium3: 300,
  quantumCores: 25,
  navData: 15,
};

/** Fuel is prepaid for the outbound leg plus the estimated return leg. */
export const ROUND_TRIP_FUEL_FACTOR = 2;
export const MIN_TRAVEL_TIME = 2;
export const MAX_SURVEY_POWER = 6;

/**
 * Interstellar hyperlane economics (stage 2). Crossing between star systems
 * happens through a jump gate: the gate transit charges a FLAT Helium-3 toll
 * (scaled by the fleet's total drive signature, independent of the galactic
 * distance) on top of the conventional intra-system approach legs. Without
 * the flat rate, fuel would scale linearly with light-year distances and make
 * interstellar flights unaffordable.
 */
export const INTERSTELLAR_JUMP_FUEL = 750;

/** Yield multiplier on Harvest missions while a hostile outpost is active at the target. */
export const BLOCKADE_HARVEST_FACTOR = 0.65;

/*
 * Espionage scoring (Etappe 6). See scoreSpyRun in fleets.ts for the formula:
 *   score = 100·r/(1+r) with r = (intelPower+1)/(defenseRating+1).
 * Grades cut the 0–100 range into contact (<=33) / defenses (34–66) /
 * resources (>=67) disclosure tiers.
 */
/** Fallback defensive rating for sites without an active garrison. */
export const SPY_BASE_DEFENSE_RATING = 30;
/** Defensive rating attributed to a colonized hub per colony level. */
export const SPY_COLONY_DEFENSE_PER_LEVEL = 25;

/**
 * Age (sim seconds) after which an intel report is flagged stale in the INTEL
 * panel ("dataset may be outdated") — outposts regroup, convoys shuttle and
 * stockpiles drift, so deep-spy snapshots decay. Purely advisory: stale reports
 * are marked, never deleted or re-scored.
 */
export const REPORT_STALE_SECS = 600;

/** Combat & hostile activity parameters. */
export const MAX_COMBAT_ROUNDS = 6;
export const OUTPOST_REBUILD_DELAY = 360;
export const INITIAL_RAID_DELAY = 480;
export const RAID_INTERVAL = 420;
export const MAX_RAID_PILLAGE_RATIO = 0.14;
export const SALVAGE_RATIO = 0.35;

/** Offline progress is simulated for at most this many seconds. */
export const MAX_OFFLINE_SECONDS = 24 * 60 * 60;
/** Safety net against runaway event loops in `advance`. */
export const MAX_EVENTS_PER_ADVANCE = 10_000;

/**
 * Sandbox boost (developer/balancing mode, stage 3.5): the time factors the UI
 * cycles through when toggling the sandbox chip. Every factor here scales the
 * simulation `dt` inside `advance()` only — never durations, schedules or
 * timestamps — so gameplay runs `n×` faster without any rebalancing of the
 * base values above. Extend this list (e.g. add 50) and the UI picks it up.
 */
export const SANDBOX_BOOST_STEPS = [1, 3, 10] as const;
