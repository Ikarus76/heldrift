import { BODIES } from './data/bodies.ts';
import { getSystemForBody } from './data/systems.ts';
import { distanceVec, lengthVec, subVec } from './math.ts';
import type { BodyId, OrbitalElements, SimSeconds, Vec3 } from './types.ts';

const TWO_PI = Math.PI * 2;

/** Solve Kepler's equation M = E - e·sin(E) for the eccentric anomaly E (Newton-Raphson). */
export function solveKepler(meanAnomaly: number, eccentricity: number): number {
  let eccentricAnomaly = eccentricity < 0.8 ? meanAnomaly : Math.PI;
  for (let i = 0; i < 12; i++) {
    const delta =
      (eccentricAnomaly - eccentricity * Math.sin(eccentricAnomaly) - meanAnomaly) /
      (1 - eccentricity * Math.cos(eccentricAnomaly));
    eccentricAnomaly -= delta;
    if (Math.abs(delta) < 1e-10) break;
  }
  return eccentricAnomaly;
}

/**
 * Position on the orbit for a given eccentric anomaly, in render space
 * (y axis = "up", orbital reference plane = xz plane).
 */
export function getOrbitPointAtEccentricAnomaly(orbit: OrbitalElements, eccentricAnomaly: number): Vec3 {
  const { semiMajorAxis: a, eccentricity: e } = orbit;

  // Position inside the orbital plane, focus at the origin.
  const px = a * (Math.cos(eccentricAnomaly) - e);
  const py = a * Math.sqrt(1 - e * e) * Math.sin(eccentricAnomaly);

  const cosNode = Math.cos(orbit.longitudeOfAscendingNode);
  const sinNode = Math.sin(orbit.longitudeOfAscendingNode);
  const cosPeri = Math.cos(orbit.argumentOfPeriapsis);
  const sinPeri = Math.sin(orbit.argumentOfPeriapsis);
  const cosInc = Math.cos(orbit.inclination);
  const sinInc = Math.sin(orbit.inclination);

  // Classic perifocal -> ecliptic rotation (z = ecliptic north).
  const x = px * (cosNode * cosPeri - sinNode * sinPeri * cosInc) - py * (cosNode * sinPeri + sinNode * cosPeri * cosInc);
  const y = px * (sinNode * cosPeri + cosNode * sinPeri * cosInc) - py * (sinNode * sinPeri - cosNode * cosPeri * cosInc);
  const z = px * (sinPeri * sinInc) + py * (cosPeri * sinInc);

  // Map the ecliptic frame (z up) to render space (y up).
  return { x, y: z, z: y };
}

export function getMeanAnomaly(orbit: OrbitalElements, time: SimSeconds): number {
  const mean = orbit.meanAnomalyAtEpoch + (TWO_PI * time) / orbit.period;
  return ((mean % TWO_PI) + TWO_PI) % TWO_PI;
}

export function getOrbitPosition(orbit: OrbitalElements, time: SimSeconds): Vec3 {
  const eccentricAnomaly = solveKepler(getMeanAnomaly(orbit, time), orbit.eccentricity);
  return getOrbitPointAtEccentricAnomaly(orbit, eccentricAnomaly);
}

/**
 * Single source of truth for body positions (used by rendering AND game logic).
 *
 * World coordinates: the Kepler solution is computed inside the owning
 * system's local frame (star at the origin) and then translated by the
 * system's `worldOrigin`. For the home system (origin 0,0,0) the orbit point
 * is returned unchanged, so all pre-stage-2 Helios positions stay bit-identical.
 */
export function getBodyPosition(bodyId: BodyId, time: SimSeconds): Vec3 {
  const position = getOrbitPosition(BODIES[bodyId].orbit, time);
  const origin = getSystemForBody(bodyId).worldOrigin;
  if (origin.x === 0 && origin.y === 0 && origin.z === 0) return position;
  return { x: position.x + origin.x, y: position.y + origin.y, z: position.z + origin.z };
}

/** Local-frame position of a body relative to its own system's star. */
export function getLocalBodyPosition(bodyId: BodyId, time: SimSeconds): Vec3 {
  return getOrbitPosition(BODIES[bodyId].orbit, time);
}

export function getBodyDistance(a: BodyId, b: BodyId, time: SimSeconds): number {
  return distanceVec(getBodyPosition(a, time), getBodyPosition(b, time));
}

/** Distance of a body from its OWN system's star (used for leg-cost decomposition). */
export function getDistanceToSun(bodyId: BodyId, time: SimSeconds): number {
  return lengthVec(subVec(getBodyPosition(bodyId, time), getSystemForBody(bodyId).worldOrigin));
}

/** Closed polyline approximating the orbit ellipse (first point == last point). */
export function sampleOrbit(orbit: OrbitalElements, segments = 256): Vec3[] {
  const points: Vec3[] = [];
  for (let i = 0; i <= segments; i++) {
    points.push(getOrbitPointAtEccentricAnomaly(orbit, (TWO_PI * i) / segments));
  }
  return points;
}
