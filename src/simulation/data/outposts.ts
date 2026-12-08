import type { BodyId, ColonizableBodyId, HostileOutpost } from '../types.ts';

export interface OutpostTemplate {
  bodyId: ColonizableBodyId;
  level: number;
  ships: HostileOutpost['ships'];
  shield: number;
  loot: HostileOutpost['loot'];
}

/**
 * Autonomous remnant outposts guarding the colonizable bodies. The five
 * entries of the home system gate early expansion; the outer star systems
 * hold progressively stronger strongholds for later stages.
 */
export const OUTPOST_TEMPLATES: Record<ColonizableBodyId, OutpostTemplate> = {
  kessler: {
    bodyId: 'kessler',
    level: 1,
    ships: { scout: 3, freighter: 1, corvette: 0, frigate: 0, colonyShip: 0, probe: 0 },
    shield: 25,
    loot: { alloys: 280, helium3: 90, quantumCores: 8, navData: 12 },
  },
  cinder: {
    bodyId: 'cinder',
    level: 2,
    ships: { scout: 4, freighter: 0, corvette: 2, frigate: 0, colonyShip: 0, probe: 0 },
    shield: 70,
    loot: { alloys: 420, helium3: 140, quantumCores: 26, navData: 20 },
  },
  tethys: {
    bodyId: 'tethys',
    level: 3,
    ships: { scout: 5, freighter: 2, corvette: 3, frigate: 1, colonyShip: 0, probe: 0 },
    shield: 140,
    loot: { alloys: 620, helium3: 480, quantumCores: 35, navData: 35 },
  },
  nyx: {
    bodyId: 'nyx',
    level: 4,
    ships: { scout: 6, freighter: 1, corvette: 5, frigate: 2, colonyShip: 0, probe: 0 },
    shield: 240,
    loot: { alloys: 900, helium3: 520, quantumCores: 75, navData: 80 },
  },

  /* ----- Outer systems (strongholds beyond the home system) --------- */
  hephaest: {
    bodyId: 'hephaest',
    level: 5,
    ships: { scout: 6, freighter: 1, corvette: 3, frigate: 2, colonyShip: 0, probe: 0 },
    shield: 320,
    loot: { alloys: 1200, helium3: 700, quantumCores: 95, navData: 95 },
  },
  typhon: {
    bodyId: 'typhon',
    level: 5,
    ships: { scout: 8, freighter: 2, corvette: 2, frigate: 2, colonyShip: 0, probe: 0 },
    shield: 300,
    loot: { alloys: 1100, helium3: 750, quantumCores: 90, navData: 90 },
  },
  phlegethon: {
    bodyId: 'phlegethon',
    level: 6,
    ships: { scout: 7, freighter: 0, corvette: 4, frigate: 3, colonyShip: 0, probe: 0 },
    shield: 430,
    loot: { alloys: 1500, helium3: 900, quantumCores: 120, navData: 120 },
  },
  boreas: {
    bodyId: 'boreas',
    level: 6,
    ships: { scout: 7, freighter: 0, corvette: 4, frigate: 3, colonyShip: 0, probe: 0 },
    shield: 450,
    loot: { alloys: 1400, helium3: 950, quantumCores: 115, navData: 125 },
  },
  nivalis: {
    bodyId: 'nivalis',
    level: 7,
    ships: { scout: 8, freighter: 0, corvette: 5, frigate: 4, colonyShip: 0, probe: 0 },
    shield: 560,
    loot: { alloys: 1800, helium3: 1100, quantumCores: 150, navData: 160 },
  },
  calyx: {
    bodyId: 'calyx',
    level: 5,
    ships: { scout: 6, freighter: 0, corvette: 3, frigate: 2, colonyShip: 0, probe: 0 },
    shield: 310,
    loot: { alloys: 1150, helium3: 720, quantumCores: 92, navData: 96 },
  },
  vesper: {
    bodyId: 'vesper',
    level: 7,
    ships: { scout: 8, freighter: 1, corvette: 4, frigate: 4, colonyShip: 0, probe: 0 },
    shield: 540,
    loot: { alloys: 1700, helium3: 1050, quantumCores: 140, navData: 150 },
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
