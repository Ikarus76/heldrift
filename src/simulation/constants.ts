import type { ResourceAmounts } from './types.ts';

/** Bump when the persisted GameState shape changes incompatibly. */
export const SAVE_VERSION = 1;

export const STATION_SLOT_COUNT = 12;
export const MAX_CONSTRUCTION_QUEUE = 3;
export const MAX_SHIPYARD_QUEUE = 5;
export const MAX_SHIPS_PER_ORDER = 50;
export const MAX_EVENT_LOG = 40;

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
  navData: 0,
};

/** Fuel is prepaid for the outbound leg plus the estimated return leg. */
export const ROUND_TRIP_FUEL_FACTOR = 2;
export const MIN_TRAVEL_TIME = 2;
export const MAX_SURVEY_POWER = 6;

/** Offline progress is simulated for at most this many seconds. */
export const MAX_OFFLINE_SECONDS = 24 * 60 * 60;
/** Safety net against runaway event loops in `advance`. */
export const MAX_EVENTS_PER_ADVANCE = 10_000;
