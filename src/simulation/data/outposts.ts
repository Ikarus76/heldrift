import type { BodyId, ColonizableBodyId, HostileOutpost } from '../types.ts';

export interface OutpostTemplate {
  bodyId: ColonizableBodyId;
  level: number;
  ships: HostileOutpost['ships'];
  shield: number;
  loot: HostileOutpost['loot'];
}

/**
 * Autonomous remnant outposts guarding the non-home bodies of the Helios system.
 * Difficulty scales from Kessler (entry combat target) to Nyx (heavy stronghold).
 */
export const OUTPOST_TEMPLATES: Record<ColonizableBodyId, OutpostTemplate> = {
  kessler: {
    bodyId: 'kessler',
    level: 1,
    ships: { scout: 3, freighter: 1, corvette: 0, frigate: 0, colonyShip: 0 },
    shield: 25,
    loot: { alloys: 280, helium3: 90, quantumCores: 8, navData: 12 },
  },
  cinder: {
    bodyId: 'cinder',
    level: 2,
    ships: { scout: 4, freighter: 0, corvette: 2, frigate: 0, colonyShip: 0 },
    shield: 70,
    loot: { alloys: 420, helium3: 140, quantumCores: 26, navData: 20 },
  },
  tethys: {
    bodyId: 'tethys',
    level: 3,
    ships: { scout: 5, freighter: 2, corvette: 3, frigate: 1, colonyShip: 0 },
    shield: 140,
    loot: { alloys: 620, helium3: 480, quantumCores: 35, navData: 35 },
  },
  nyx: {
    bodyId: 'nyx',
    level: 4,
    ships: { scout: 6, freighter: 1, corvette: 5, frigate: 2, colonyShip: 0 },
    shield: 240,
    loot: { alloys: 900, helium3: 520, quantumCores: 75, navData: 80 },
  },
};

export function createInitialOutposts(): Partial<Record<BodyId, HostileOutpost>> {
  const outposts: Partial<Record<BodyId, HostileOutpost>> = {};
  for (const template of Object.values(OUTPOST_TEMPLATES)) {
    outposts[template.bodyId] = {
      bodyId: template.bodyId,
      level: template.level,
      ships: { ...template.ships },
      shield: template.shield,
      loot: { ...template.loot },
      rebuildAt: null,
    };
  }
  return outposts;
}
