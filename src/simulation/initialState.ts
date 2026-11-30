import { INITIAL_RAID_DELAY, SAVE_VERSION, STARTING_RESOURCES } from './constants.ts';
import { HOME_BODY_ID } from './data/bodies.ts';
import { createInitialOutposts } from './data/outposts.ts';
import { createShipCounts } from './fleets.ts';
import { createInitialResearch } from './research.ts';
import { createResources } from './resources.ts';
import type {
  BattleReport,
  BodyId,
  CombatSideSummary,
  Fleet,
  GameState,
  HostileFleet,
  HostileOutpost,
  ShipCounts,
  TechLevels,
  Timestamp,
} from './types.ts';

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
    colonies: {},
    tradeRoutes: [],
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

/** Structural sanity check for persisted v3 saves. */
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
    isRecord(value.colonies) &&
    isRecord(value.outposts) &&
    Array.isArray(value.modules) &&
    Array.isArray(value.constructionQueue) &&
    Array.isArray(value.shipyardQueue) &&
    Array.isArray(value.fleets) &&
    Array.isArray(value.tradeRoutes) &&
    Array.isArray(value.hostileFleets) &&
    Array.isArray(value.battleReports) &&
    Array.isArray(value.events) &&
    typeof value.nextRaidAt === 'number'
  );
}

function upgradeSideSummary(side: CombatSideSummary): CombatSideSummary {
  return {
    ...side,
    shipsInitial: createShipCounts(side.shipsInitial as Partial<ShipCounts>),
    shipsLost: createShipCounts(side.shipsLost as Partial<ShipCounts>),
    shipsSurvived: createShipCounts(side.shipsSurvived as Partial<ShipCounts>),
  };
}

/** Validates a persisted save and upgrades Phase 1 (v1) and Phase 2 (v2) saves to Phase 3 (v3). */
export function migrateSave(value: unknown): GameState | null {
  if (isValidSave(value)) return value;
  if (!isRecord(value) || (value.version !== 1 && value.version !== 2)) return null;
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

  const upgradedFleets: Fleet[] = (value.fleets as Fleet[]).map((fleet) => ({
    ...fleet,
    ships: createShipCounts(fleet.ships as Partial<ShipCounts>),
  }));

  const rawOutposts = isRecord(value.outposts)
    ? (value.outposts as Partial<Record<BodyId, HostileOutpost>>)
    : createInitialOutposts();
  const upgradedOutposts: Partial<Record<BodyId, HostileOutpost>> = {};
  for (const [key, outpost] of Object.entries(rawOutposts)) {
    if (outpost) {
      upgradedOutposts[key as BodyId] = {
        ...outpost,
        ships: createShipCounts(outpost.ships as Partial<ShipCounts>),
      };
    }
  }

  const upgradedHostiles: HostileFleet[] = Array.isArray(value.hostileFleets)
    ? (value.hostileFleets as HostileFleet[]).map((raid) => ({
        ...raid,
        ships: createShipCounts(raid.ships as Partial<ShipCounts>),
      }))
    : [];

  const upgradedReports: BattleReport[] = Array.isArray(value.battleReports)
    ? (value.battleReports as BattleReport[]).map((report) => ({
        ...report,
        player: upgradeSideSummary(report.player),
        hostile: upgradeSideSummary(report.hostile),
      }))
    : [];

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
    research: isRecord(value.research)
      ? createInitialResearch(value.research as Partial<TechLevels>)
      : createInitialResearch(),
    researchQueue:
      value.version === 2 && isRecord(value.researchQueue)
        ? (value.researchQueue as unknown as GameState['researchQueue'])
        : null,
    hangar: createShipCounts(value.hangar as Partial<ShipCounts>),
    fleets: upgradedFleets,
    colonies: {},
    tradeRoutes: [],
    outposts: upgradedOutposts,
    hostileFleets: upgradedHostiles,
    nextRaidAt: typeof value.nextRaidAt === 'number' ? value.nextRaidAt : value.simTime + INITIAL_RAID_DELAY,
    battleReports: upgradedReports,
    events: value.events as GameState['events'],
    nextId: value.nextId,
  };
}
