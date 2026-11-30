import type { BodyId, CelestialBody } from '../types.ts';

const deg = (degrees: number): number => (degrees * Math.PI) / 180;

export const HOME_BODY_ID: BodyId = 'aurora';

/**
 * The Helios system. Distances are abstract "units"; periods are sim seconds
 * (kept short so orbital motion is clearly visible at 1x speed).
 */
export const BODIES: Record<BodyId, CelestialBody> = {
  cinder: {
    id: 'cinder',
    kind: 'lavaWorld',
    radius: 1.4,
    orbit: {
      semiMajorAxis: 22,
      eccentricity: 0.06,
      inclination: deg(3),
      longitudeOfAscendingNode: deg(20),
      argumentOfPeriapsis: deg(45),
      period: 150,
      meanAnomalyAtEpoch: 0.4,
    },
    rotationPeriod: 40,
    axialTilt: deg(8),
    harvestYield: { alloys: 0.45, quantumCores: 0.04 },
    surveyReward: { navData: 14, quantumCores: 3 },
  },
  aurora: {
    id: 'aurora',
    kind: 'terranWorld',
    radius: 2.4,
    orbit: {
      semiMajorAxis: 38,
      eccentricity: 0.03,
      inclination: 0,
      longitudeOfAscendingNode: 0,
      argumentOfPeriapsis: 0,
      period: 260,
      meanAnomalyAtEpoch: 1.2,
    },
    rotationPeriod: 60,
    axialTilt: deg(23),
    harvestYield: {},
    surveyReward: {},
  },
  kessler: {
    id: 'kessler',
    kind: 'asteroidBelt',
    radius: 1.1,
    orbit: {
      semiMajorAxis: 56,
      eccentricity: 0.02,
      inclination: deg(1),
      longitudeOfAscendingNode: 0,
      argumentOfPeriapsis: 0,
      period: 420,
      meanAnomalyAtEpoch: 3.1,
    },
    rotationPeriod: 25,
    axialTilt: deg(30),
    harvestYield: { alloys: 1 },
    surveyReward: { navData: 16, alloys: 60 },
  },
  tethys: {
    id: 'tethys',
    kind: 'gasGiant',
    radius: 4.6,
    orbit: {
      semiMajorAxis: 82,
      eccentricity: 0.05,
      inclination: deg(2.5),
      longitudeOfAscendingNode: deg(110),
      argumentOfPeriapsis: deg(30),
      period: 720,
      meanAnomalyAtEpoch: 4.6,
    },
    rotationPeriod: 30,
    axialTilt: deg(12),
    harvestYield: { helium3: 0.9 },
    surveyReward: { navData: 22, helium3: 50 },
  },
  nyx: {
    id: 'nyx',
    kind: 'iceWorld',
    radius: 1.6,
    orbit: {
      semiMajorAxis: 110,
      eccentricity: 0.26,
      inclination: deg(14),
      longitudeOfAscendingNode: deg(40),
      argumentOfPeriapsis: deg(70),
      period: 1100,
      meanAnomalyAtEpoch: 2.2,
    },
    rotationPeriod: 80,
    axialTilt: deg(40),
    harvestYield: { helium3: 0.5, navData: 0.08 },
    surveyReward: { navData: 40, quantumCores: 6 },
  },
};

export function getBody(id: BodyId): CelestialBody {
  return BODIES[id];
}
