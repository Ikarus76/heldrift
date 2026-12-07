/**
 * Star-system layer (data-only). Groups the celestial bodies of
 * data/bodies.ts into galaxy systems. This is the single source of truth for
 * body ownership: BODY_IDS in types.ts is aggregated from STAR_SYSTEMS below,
 * and data/bodies.ts must define a CelestialBody for every referenced id
 * (enforced statically via Record<BodyId, CelestialBody>).
 *
 * Galaxy positions are coarse ly/light-year style coordinates used to lay out
 * systems on a galaxy map; they are independent of the in-system orbital
 * coordinates, which remain centred on each system's star.
 */

import type { BodyId, GameState, StarSystemId } from '../types.ts';

export type StarKind = 'yellow' | 'red' | 'binary';

export interface StarSystem {
  id: string;
  name: string;
  description: string;
  starKind: StarKind;
  /** Position on the galaxy map (render-space, independent of orbits). */
  position: { x: number; y: number; z: number };
  bodyIds: readonly BodyId[];
}

/** Home system: the original Helios system with the player's home world. */
export const HOME_STAR_SYSTEM = {
  id: 'helios-system',
  name: 'Helios',
  description: 'Cradle of the drift: a calm yellow star orbited by five settled worlds.',
  starKind: 'yellow',
  position: { x: 0, y: 0, z: 0 },
  bodyIds: ['cinder', 'aurora', 'kessler', 'tethys', 'nyx'],
} as const;

/** Red dwarf forge system, rich in molten worlds and metallic debris. */
export const IGNIS_STAR_SYSTEM = {
  id: 'ignis-system',
  name: 'Ignis',
  description: 'An ember-red dwarf wrapped in molten debris and furnace winds.',
  starKind: 'red',
  position: { x: 148, y: -26, z: 64 },
  bodyIds: ['hephaest', 'typhon', 'phlegethon'],
} as const;

/** Binary system locked in eternal winter beyond the outer dark. */
export const KRIOS_STAR_SYSTEM = {
  id: 'krios-system',
  name: 'Krios',
  description: 'Twin suns wheeling low over an ocean of ancient ice.',
  starKind: 'binary',
  position: { x: -112, y: 48, z: -96 },
  bodyIds: ['boreas', 'nivalis'],
} as const;

/** Yellow sun half-veiled behind a luminous dust nebula. */
export const VEILA_STAR_SYSTEM = {
  id: 'veila-system',
  name: 'Veila',
  description: 'A pale, veiled sun sheltering a lone temperate world and a silent giant.',
  starKind: 'yellow',
  position: { x: 36, y: 74, z: 168 },
  bodyIds: ['calyx', 'vesper'],
} as const;

/** Every star system, home first. Declaration order defines BODY_IDS order. */
export const STAR_SYSTEMS = [
  HOME_STAR_SYSTEM,
  IGNIS_STAR_SYSTEM,
  KRIOS_STAR_SYSTEM,
  VEILA_STAR_SYSTEM,
] as const;

/** Id of the system the player starts in. */
export const HOME_SYSTEM_ID: StarSystemId = HOME_STAR_SYSTEM.id;

/**
 * Compile-time conformance check (stripped at runtime usage): every declared
 * system constant must satisfy the StarSystem contract, including literal
 * body-id membership in BodyId. Kept as an underscore variable so
 * `noUnusedLocals` does not flag it.
 */
const _STAR_SYSTEMS_CONFORMANCE: readonly StarSystem[] = STAR_SYSTEMS;
void _STAR_SYSTEMS_CONFORMANCE;

const SYSTEM_BY_BODY = new Map<BodyId, StarSystem>();
for (const system of STAR_SYSTEMS) {
  for (const bodyId of system.bodyIds) {
    SYSTEM_BY_BODY.set(bodyId, system);
  }
}

/** The star system a celestial body belongs to (total: every body is mapped). */
export function getSystemForBody(bodyId: BodyId): StarSystem {
  return SYSTEM_BY_BODY.get(bodyId) ?? HOME_STAR_SYSTEM;
}

/** All systems the player has unlocked, in canonical (declaration) order. */
export function listUnlockedSystems(state: Pick<GameState, 'galaxy'>): StarSystem[] {
  const unlocked = state.galaxy.unlockedSystems;
  return STAR_SYSTEMS.filter((system) => unlocked.includes(system.id));
}

/** Whether a system has been unlocked in the given game state. */
export function isSystemUnlocked(state: Pick<GameState, 'galaxy'>, systemId: StarSystemId): boolean {
  return state.galaxy.unlockedSystems.includes(systemId);
}
