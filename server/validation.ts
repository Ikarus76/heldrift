import {
  BODY_IDS,
  COLONY_SPECIALIZATIONS,
  DISPATCHABLE_MISSIONS,
  MODULE_TYPES,
  SANDBOX_BOOST_STEPS,
  SHIP_TYPES,
  STAR_SYSTEMS,
  TECH_IDS,
  type BodyId,
  type ColonySpecialization,
  type GameCommand,
  type MissionType,
  type ModuleType,
  type ShipCounts,
  type ShipType,
  type StarSystemId,
  type TechId,
} from '../src/simulation/index.ts';

const VALID_SCALES = new Set([0, 1, 5, 20]);
const VALID_BODIES = new Set<string>(BODY_IDS);
const VALID_MODULES = new Set<string>(MODULE_TYPES);
const VALID_SHIPS = new Set<string>(SHIP_TYPES);
const VALID_TECHS = new Set<string>(TECH_IDS);
const VALID_MISSIONS = new Set<string>(DISPATCHABLE_MISSIONS);
const VALID_SPECIALIZATIONS = new Set<string>(COLONY_SPECIALIZATIONS);
const VALID_SYSTEMS = new Set<string>(STAR_SYSTEMS.map((system) => system.id));

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

export function parseTimeScale(value: unknown): number | undefined {
  return typeof value === 'number' && VALID_SCALES.has(value) ? value : undefined;
}

const VALID_SANDBOX_MULTIPLIERS = new Set<number>(SANDBOX_BOOST_STEPS);

/** Untrusted sandbox-boost step from the request body (absent/invalid = adopt nothing). */
export function parseSandboxMultiplier(value: unknown): number | undefined {
  return typeof value === 'number' && VALID_SANDBOX_MULTIPLIERS.has(value) ? value : undefined;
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

    case 'upgradeColony':
      if (typeof value.bodyId !== 'string' || !VALID_BODIES.has(value.bodyId)) return null;
      return { type: 'upgradeColony', bodyId: value.bodyId as BodyId };

    case 'setColonySpecialization':
      if (typeof value.bodyId !== 'string' || !VALID_BODIES.has(value.bodyId)) return null;
      if (typeof value.specialization !== 'string' || !VALID_SPECIALIZATIONS.has(value.specialization)) return null;
      return {
        type: 'setColonySpecialization',
        bodyId: value.bodyId as BodyId,
        specialization: value.specialization as ColonySpecialization,
      };

    case 'configureTradeRoute':
      if (typeof value.colonyBodyId !== 'string' || !VALID_BODIES.has(value.colonyBodyId)) return null;
      if (typeof value.freighters !== 'number' || !Number.isInteger(value.freighters)) return null;
      if (typeof value.enabled !== 'boolean') return null;
      return {
        type: 'configureTradeRoute',
        colonyBodyId: value.colonyBodyId as BodyId,
        freighters: value.freighters,
        enabled: value.enabled,
      };

    case 'dispatchTradeRouteNow':
      if (typeof value.colonyBodyId !== 'string' || !VALID_BODIES.has(value.colonyBodyId)) return null;
      return { type: 'dispatchTradeRouteNow', colonyBodyId: value.colonyBodyId as BodyId };

    case 'unlockSystem':
      if (typeof value.systemId !== 'string' || !VALID_SYSTEMS.has(value.systemId)) return null;
      return { type: 'unlockSystem', systemId: value.systemId as StarSystemId };

    case 'removeTradeRoute':
      if (typeof value.colonyBodyId !== 'string' || !VALID_BODIES.has(value.colonyBodyId)) return null;
      return { type: 'removeTradeRoute', colonyBodyId: value.colonyBodyId as BodyId };

    default:
      return null;
  }
}
