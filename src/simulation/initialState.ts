import { SAVE_VERSION, STARTING_RESOURCES } from './constants.ts';
import { HOME_BODY_ID } from './data/bodies.ts';
import { createShipCounts } from './fleets.ts';
import { createResources } from './resources.ts';
import type { GameState, Timestamp } from './types.ts';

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
    hangar: createShipCounts({ scout: 1 }),
    fleets: [],
    events: [],
    nextId: 2,
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Structural sanity check for persisted saves (local or remote). */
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
    Array.isArray(value.modules) &&
    Array.isArray(value.constructionQueue) &&
    Array.isArray(value.shipyardQueue) &&
    Array.isArray(value.fleets) &&
    Array.isArray(value.events)
  );
}
