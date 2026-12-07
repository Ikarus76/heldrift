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

import type { BodyId, GameState, ResourceAmounts, StarSystemId } from '../types.ts';

export type StarKind = 'yellow' | 'red' | 'binary';

/**
 * Progression ring of a system (stage 2). Tier 0 is the home system (always
 * unlocked); tier 1..3 systems are gated behind Astrocartography levels 1..3
 * and a fixed per-tier resource fee (see SYSTEM_UNLOCK_REQUIREMENTS).
 */
export type SystemTier = 0 | 1 | 2 | 3;

export interface StarSystem {
  id: string;
  name: string;
  description: string;
  starKind: StarKind;
  /** Position on the galaxy map (render-space, independent of orbits). */
  position: { x: number; y: number; z: number };
  /**
   * In-universe placement of the system centre in world coordinates. All
   * orbital positions of the system's bodies are offset by this origin
   * (see orbits.getBodyPosition). Deliberately NOT derived from the galaxy-map
   * `position` above: that field stays pure galactic-chart render-space.
   */
  worldOrigin: { x: number; y: number; z: number };
  /** Progression ring; 0 = home. Requires Astrocartography level >= tier to unlock. */
  tier: SystemTier;
  bodyIds: readonly BodyId[];
}

/** Home system: the original Helios system with the player's home world. */
export const HOME_STAR_SYSTEM = {
  id: 'helios-system',
  name: 'Helios',
  description: 'Cradle of the drift: a calm yellow star orbited by five settled worlds.',
  starKind: 'yellow',
  position: { x: 0, y: 0, z: 0 },
  worldOrigin: { x: 0, y: 0, z: 0 },
  tier: 0,
  bodyIds: ['cinder', 'aurora', 'kessler', 'tethys', 'nyx'],
} as const;

/** Red dwarf forge system, rich in molten worlds and metallic debris. */
export const IGNIS_STAR_SYSTEM = {
  id: 'ignis-system',
  name: 'Ignis',
  description: 'An ember-red dwarf wrapped in molten debris and furnace winds.',
  starKind: 'red',
  position: { x: 148, y: -26, z: 64 },
  worldOrigin: { x: 1184, y: -208, z: 512 },
  tier: 1,
  bodyIds: ['hephaest', 'typhon', 'phlegethon'],
} as const;

/** Binary system locked in eternal winter beyond the outer dark. */
export const KRIOS_STAR_SYSTEM = {
  id: 'krios-system',
  name: 'Krios',
  description: 'Twin suns wheeling low over an ocean of ancient ice.',
  starKind: 'binary',
  position: { x: -112, y: 48, z: -96 },
  worldOrigin: { x: -896, y: 384, z: -768 },
  tier: 3,
  bodyIds: ['boreas', 'nivalis'],
} as const;

/** Yellow sun half-veiled behind a luminous dust nebula. */
export const VEILA_STAR_SYSTEM = {
  id: 'veila-system',
  name: 'Veila',
  description: 'A pale, veiled sun sheltering a lone temperate world and a silent giant.',
  starKind: 'yellow',
  position: { x: 36, y: 74, z: 168 },
  worldOrigin: { x: 288, y: 592, z: 1344 },
  tier: 2,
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

/**
 * Fixed fee (deducted alongside the jump, not per distance) a player pays to
 * charter a hyperlane into a system of the given tier. Deliberately expensive
 * in the two "charting" resources so unlocking is a conscious investment.
 */
export const SYSTEM_UNLOCK_REQUIREMENTS: Record<
  Exclude<SystemTier, 0>,
  { astrocartographyLevel: number; cost: ResourceAmounts }
> = {
  1: { astrocartographyLevel: 1, cost: { alloys: 0, helium3: 0, quantumCores: 40, navData: 60 } },
  2: { astrocartographyLevel: 2, cost: { alloys: 0, helium3: 0, quantumCores: 90, navData: 140 } },
  3: { astrocartographyLevel: 3, cost: { alloys: 0, helium3: 0, quantumCores: 180, navData: 280 } },
};

/** Unlock prerequisites (astro level + fee) for a system's tier. */
export function getSystemUnlockRequirement(
  tier: SystemTier,
): { astrocartographyLevel: number; cost: ResourceAmounts } {
  return SYSTEM_UNLOCK_REQUIREMENTS[Math.max(1, tier) as Exclude<SystemTier, 0>];
}

const SYSTEM_BY_ID = new Map<string, StarSystem>(STAR_SYSTEMS.map((system) => [system.id, system]));

/** Resolve a star system by id (raw id lookup, no default fallback). */
export function getSystemById(systemId: string): StarSystem | undefined {
  return SYSTEM_BY_ID.get(systemId);
}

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
export function isSystemUnlocked(state: Pick<GameState, 'galaxy'>, systemId: string): boolean {
  return state.galaxy.unlockedSystems.includes(systemId as StarSystemId);
}
