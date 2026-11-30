import {
  BODY_IDS,
  MISSION_TYPES,
  MODULE_TYPES,
  SHIP_TYPES,
  TECH_IDS,
  type BodyId,
  type GameCommand,
  type MissionType,
  type ModuleType,
  type ShipCounts,
  type ShipType,
  type TechId,
} from '../src/simulation/index.ts';

const VALID_SCALES = new Set([0, 1, 5, 20]);
const VALID_BODIES = new Set<string>(BODY_IDS);
const VALID_MODULES = new Set<string>(MODULE_TYPES);
const VALID_SHIPS = new Set<string>(SHIP_TYPES);
const VALID_TECHS = new Set<string>(TECH_IDS);
const VALID_MISSIONS = new Set<string>(MISSION_TYPES);

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseTimeScale(value: unknown): number | undefined {
  return typeof value === 'number' && VALID_SCALES.has(value) ? value : undefined;
}

function parseShipCounts(value: unknown): ShipCounts | null {
  if (!isObject(value)) return null;
  const counts: Partial<ShipCounts> = {};
  for (const ship of SHIP_TYPES) {
    const raw = value[ship] ?? 0;
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw > 10_000) return null;
    counts[ship] = raw;
  }
  return counts as ShipCounts;
}

/** Runtime validation of untrusted JSON command payloads on the server. */
export function parseGameCommand(value: unknown): GameCommand | null {
  if (!isObject(value) || typeof value.type !== 'string') return null;

  switch (value.type) {
    case 'buildModule':
      if (typeof value.moduleType !== 'string' || !VALID_MODULES.has(value.moduleType)) return null;
      return { type: 'buildModule', moduleType: value.moduleType as ModuleType };

    case 'buildShips':
      if (typeof value.shipType !== 'string' || !VALID_SHIPS.has(value.shipType)) return null;
      if (typeof value.count !== 'number' || !Number.isInteger(value.count)) return null;
      return { type: 'buildShips', shipType: value.shipType as ShipType, count: value.count };

    case 'startResearch':
      if (typeof value.techId !== 'string' || !VALID_TECHS.has(value.techId)) return null;
      return { type: 'startResearch', techId: value.techId as TechId };

    case 'cancelResearch':
      return { type: 'cancelResearch' };

    case 'dispatchFleet': {
      if (!isObject(value.order)) return null;
      const { targetBodyId, mission, ships } = value.order;
      if (typeof targetBodyId !== 'string' || !VALID_BODIES.has(targetBodyId)) return null;
      if (typeof mission !== 'string' || !VALID_MISSIONS.has(mission)) return null;
      const parsedShips = parseShipCounts(ships);
      if (!parsedShips) return null;
      return {
        type: 'dispatchFleet',
        order: {
          targetBodyId: targetBodyId as BodyId,
          mission: mission as MissionType,
          ships: parsedShips,
        },
      };
    }

    default:
      return null;
  }
}
