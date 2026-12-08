import type { ShipDefinition, ShipType } from '../types.ts';

export const SHIPS: Record<ShipType, ShipDefinition> = {
  scout: {
    type: 'scout',
    cost: { alloys: 40, helium3: 15, quantumCores: 0, navData: 0 },
    buildTime: 8,
    speed: 4,
    fuelPerDistance: 0.06,
    cargoCapacity: 15,
    surveyPower: 1,
    intelPower: 1,
    attack: 4,
    shield: 3,
    hull: 22,
  },
  freighter: {
    type: 'freighter',
    cost: { alloys: 140, helium3: 40, quantumCores: 0, navData: 0 },
    buildTime: 16,
    speed: 1.6,
    fuelPerDistance: 0.2,
    cargoCapacity: 250,
    surveyPower: 0.25,
    intelPower: 0,
    attack: 2,
    shield: 10,
    hull: 85,
  },
  corvette: {
    type: 'corvette',
    cost: { alloys: 180, helium3: 60, quantumCores: 6, navData: 0 },
    buildTime: 20,
    speed: 2.6,
    fuelPerDistance: 0.14,
    cargoCapacity: 40,
    surveyPower: 0.5,
    intelPower: 0,
    attack: 30,
    shield: 18,
    hull: 125,
  },
  frigate: {
    type: 'frigate',
    cost: { alloys: 420, helium3: 160, quantumCores: 20, navData: 0 },
    buildTime: 34,
    speed: 2.0,
    fuelPerDistance: 0.26,
    cargoCapacity: 95,
    surveyPower: 0.5,
    intelPower: 0,
    attack: 88,
    shield: 55,
    hull: 340,
    requiredTech: { techId: 'plasmaWeapons', level: 1 },
  },
  colonyShip: {
    type: 'colonyShip',
    cost: { alloys: 460, helium3: 200, quantumCores: 22, navData: 18 },
    buildTime: 36,
    speed: 1.4,
    fuelPerDistance: 0.3,
    cargoCapacity: 120,
    surveyPower: 0,
    intelPower: 0,
    attack: 5,
    shield: 35,
    hull: 260,
    requiredTech: { techId: 'astrocartography', level: 1 },
  },
  /*
   * Espionage drone (Etappe 6, OGame-style Sonde): cheap, unarmed, unarmed-
   * fast. Zero cargo and zero survey power by design — its ONLY contribution
   * is the surveillance field (`intelPower` ≈ 6 per unit) scored against a
   * target's defensive rating on spy missions (see scoreSpyRun in fleets.ts).
   *
   * LOSS MECHANICS — deliberately NOT implemented (pending play-test):
   * OGame destroys captured probes on detection. A future hook could consume
   * N probes on return when defenseRating >> intelPower ("infiltration gone
   * loud"), ideally gated behind a dispatch checkbox (`acceptProbeLoss`) so
   * players opt into risky deep runs. Until that lands probes are REUSABLE:
   * spy fleets fly home intact exactly like survey fleets, making the probe a
   * pure one-time-INVESTMENT (not one-time-use) asset. No `spiesLost` field is
   * queued anywhere; revisit after balance feedback from Etappe 6 play-tests.
   */
  probe: {
    type: 'probe',
    cost: { alloys: 38, helium3: 15, quantumCores: 2, navData: 0 },
    buildTime: 6,
    speed: 5,
    fuelPerDistance: 0.03,
    cargoCapacity: 0,
    surveyPower: 0,
    intelPower: 6,
    attack: 1,
    shield: 1,
    hull: 8,
  },
};
