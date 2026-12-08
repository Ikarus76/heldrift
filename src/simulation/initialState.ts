import {
  INITIAL_RAID_DELAY,
  SANDBOX_BOOST_STEPS,
  SAVE_VERSION,
  STARTING_RESOURCES,
} from './constants.ts';
import { HOME_BODY_ID } from './data/bodies.ts';
import { HOME_SYSTEM_ID } from './data/systems.ts';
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
    galaxy: { unlockedSystems: [HOME_SYSTEM_ID] },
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
    reports: [],
    events: [],
    nextId: 2,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Normalizes the galaxy field of a persisted save, defaulting when absent/malformed. */
function normalizeGalaxy(raw: unknown): GameState['galaxy'] {
  if (
    isRecord(raw) &&
    Array.isArray(raw.unlockedSystems) &&
    raw.unlockedSystems.every((id) => typeof id === 'string')
  ) {
    return { unlockedSystems: raw.unlockedSystems as GameState['galaxy']['unlockedSystems'] };
  }
  return { unlockedSystems: [HOME_SYSTEM_ID] };
}

/**
 * Sanitizes the optional sandbox block of a persisted save. Absent => OFF
 * (undefined, the default flow for sandbox.* fields — see GameState.sandbox).
 * A present-but-invalid block (wrong types, multiplier outside
 * SANDBOX_BOOST_STEPS) is stripped instead of trusted, so crafted saves cannot
 * smuggle arbitrary multipliers into the simulation.
 */
function normalizeSandbox(raw: unknown): GameState['sandbox'] {
  if (!isRecord(raw)) return undefined;
  const multiplier = raw.multiplier;
  if (
    typeof multiplier !== 'number' ||
    !(SANDBOX_BOOST_STEPS as readonly number[]).includes(multiplier)
  ) {
    return undefined;
  }
  return { multiplier };
}

/** Structural sanity check for persisted v4 saves. */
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
    typeof value.nextRaidAt === 'number' &&
    isRecord(value.galaxy) &&
    Array.isArray(value.galaxy.unlockedSystems)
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

/** Validates a persisted save and upgrades v1/v2/v3 saves to the current version (v4). */
export function migrateSave(value: unknown): GameState | null {
  if (isValidSave(value)) {
    // Pass-through, except the purely-additive optional sandbox block (absent =
    // OFF; malformed = stripped) and the intel dossier (Etappe 6): saves from
    // before the field existed default to an empty report list. No version
    // bump — `reports` is purely additive and validated defensively.
    const saved = value as GameState;
    const reports = Array.isArray(saved.reports) ? saved.reports : [];
    if (saved.sandbox === undefined && reports === saved.reports) return saved;
    return { ...saved, reports, sandbox: normalizeSandbox(saved.sandbox) };
  }
  if (!isRecord(value)) return null;

  // Defensive: a current-version save that merely lost its galaxy field.
  if (value.version === SAVE_VERSION) {
    const patched = { ...(value as unknown as GameState), galaxy: normalizeGalaxy(value.galaxy) };
    return isValidSave(patched) ? patched : null;
  }

  if (value.version !== 1 && value.version !== 2 && value.version !== 3) return null;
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

  // v3 saves carried colonies & trade routes; v1/v2 predate both.
  const migratedColonies =
    value.version >= 3 && isRecord(value.colonies)
      ? (value.colonies as GameState['colonies'])
      : {};
  const migratedTradeRoutes =
    value.version >= 3 && Array.isArray(value.tradeRoutes)
      ? (value.tradeRoutes as GameState['tradeRoutes'])
      : [];

  return {
    version: SAVE_VERSION,
    createdAt: typeof value.createdAt === 'number' ? value.createdAt : value.lastUpdatedAt,
    lastUpdatedAt: value.lastUpdatedAt,
    simTime: value.simTime,
    galaxy: normalizeGalaxy(value.galaxy),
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
    colonies: migratedColonies,
    tradeRoutes: migratedTradeRoutes,
    outposts: upgradedOutposts,
    hostileFleets: upgradedHostiles,
    nextRaidAt: typeof value.nextRaidAt === 'number' ? value.nextRaidAt : value.simTime + INITIAL_RAID_DELAY,
    battleReports: upgradedReports,
    reports: [],
    events: value.events as GameState['events'],
    nextId: value.nextId,
  };
}
