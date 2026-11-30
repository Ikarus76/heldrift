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
    attack: 2,
    hull: 20,
  },
  freighter: {
    type: 'freighter',
    cost: { alloys: 140, helium3: 40, quantumCores: 0, navData: 0 },
    buildTime: 16,
    speed: 1.6,
    fuelPerDistance: 0.2,
    cargoCapacity: 250,
    surveyPower: 0.25,
    attack: 0,
    hull: 80,
  },
  corvette: {
    type: 'corvette',
    cost: { alloys: 180, helium3: 60, quantumCores: 6, navData: 0 },
    buildTime: 20,
    speed: 2.6,
    fuelPerDistance: 0.14,
    cargoCapacity: 40,
    surveyPower: 0.5,
    attack: 25,
    hull: 120,
  },
};
