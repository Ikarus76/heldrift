import { INITIAL_RAID_DELAY, SAVE_VERSION, STARTING_RESOURCES } from './constants.ts';
import { HOME_BODY_ID } from './data/bodies.ts';
import { createInitialOutposts } from './data/outposts.ts';
import { createShipCounts } from './fleets.ts';
import { createInitialResearch } from './research.ts';
import { createResources } from './resources.ts';
import type { Fleet, GameState, ShipCounts, Timestamp } from './types.ts';

export function createInitialState(now: Timestamp): GameState {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    lastUpdatedAt: now,
    simTime: 0,
    resources: createResources(STARTING_RESOURCES),
    homeBodyId: HOME_BODY_ID,
    modules: [{ id: 'mod-1', type: 'solarArray', slot: 0, completedAt: 0 }],
    constructionQueue: [],
    shipyardQueue: [],
    research: createInitialResearch(),
    researchQueue: null,
    hangar: createShipCounts({ scout: 1 }),
    fleets: [],
    outposts: createInitialOutposts(),
    hostileFleets: [],
    nextRaidAt: INITIAL_RAID_DELAY,
    battleReports: [],
    events: [],
    nextId: 2,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Structural sanity check for persisted v2 saves. */
export function isValidSave(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  return (
    value.version === SAVE_VERSION &&
    typeof value.simTime === 'number' &&
    Number.isFinite(value.simTime) &&
    typeof value.lastUpdatedAt === 'number' &&
    typeof value.nextId === 'number' &&
    typeof value.homeBodyId === 'string' &&
    isRecord(value.resources) &&
    isRecord(value.hangar) &&
    isRecord(value.research) &&
    isRecord(value.outposts) &&
    Array.isArray(value.modules) &&
    Array.isArray(value.constructionQueue) &&
    Array.isArray(value.shipyardQueue) &&
    Array.isArray(value.fleets) &&
    Array.isArray(value.hostileFleets) &&
    Array.isArray(value.battleReports) &&
    Array.isArray(value.events) &&
    typeof value.nextRaidAt === 'number'
  );
}

/** Validates a persisted save and upgrades Phase 1 (v1) saves seamlessly to Phase 2 (v2). */
export function migrateSave(value: unknown): GameState | null {
  if (isValidSave(value)) return value;
  if (!isRecord(value) || value.version !== 1) return null;
  if (
    typeof value.simTime !== 'number' ||
    !Number.isFinite(value.simTime) ||
    typeof value.lastUpdatedAt !== 'number' ||
    typeof value.nextId !== 'number' ||
    typeof value.homeBodyId !== 'string' ||
    !isRecord(value.resources) ||
    !isRecord(value.hangar) ||
    !Array.isArray(value.modules) ||
    !Array.isArray(value.constructionQueue) ||
    !Array.isArray(value.shipyardQueue) ||
    !Array.isArray(value.fleets) ||
    !Array.isArray(value.events)
  ) {
    return null;
  }

  const rawFleets = value.fleets as Fleet[];
  const upgradedFleets: Fleet[] = rawFleets.map((fleet) => ({
    ...fleet,
    ships: createShipCounts(fleet.ships as Partial<ShipCounts>),
  }));

  return {
    version: SAVE_VERSION,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : value.lastUpdatedAt,
    lastUpdatedAt: value.lastUpdatedAt,
    simTime: value.simTime,
    resources: createResources(value.resources as Partial<GameState['resources']>),
    homeBodyId: value.homeBodyId as GameState['homeBodyId'],
    modules: value.modules as GameState['modules'],
    constructionQueue: value.constructionQueue as GameState['constructionQueue'],
    shipyardQueue: value.shipyardQueue as GameState['shipyardQueue'],
    research: createInitialResearch(),
    researchQueue: null,
    hangar: createShipCounts(value.hangar as Partial<ShipCounts>),
    fleets: upgradedFleets,
    outposts: createInitialOutposts(),
    hostileFleets: [],
    nextRaidAt: value.simTime + INITIAL_RAID_DELAY,
    battleReports: [],
    events: value.events as GameState['events'],
    nextId: value.nextId,
  };
}
