import type { Vector3 } from 'three';
import { BODIES, getBodyPosition, type BodyId } from '../../simulation/index.ts';

/* Visual layout of the orbital station (render-only, not part of game rules). */

export const STATION_ORBIT_FACTOR = 2;
export const STATION_ORBIT_PERIOD = 50;
export const STATION_ORBIT_TILT = 0.3;
export const STATION_SPIN_RATE = 0.06;
export const STATION_RING_RADIUS = 0.62;
export const SHIELD_RADIUS = 1.6;

export interface SlotTransform {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}

/** Radial port: the module's local +x axis points away from the station core. */
const radial = (angle: number, radius: number, y: number, scale = 1): SlotTransform => ({
  position: [Math.cos(angle) * radius, y, -Math.sin(angle) * radius],
  rotation: [0, angle, 0],
  scale,
});

/** Docking slot transforms, indexed like the simulation's slot numbers. */
export const SLOT_TRANSFORMS: readonly SlotTransform[] = [
  ...Array.from({ length: 8 }, (_, i) => radial((i * Math.PI) / 4, STATION_RING_RADIUS, 0)),
  { position: [0, 0.45, 0], rotation: [0, 0, Math.PI / 2], scale: 0.9 },
  { position: [0, -0.45, 0], rotation: [0, 0, -Math.PI / 2], scale: 0.9 },
  radial(Math.PI / 8, 0.2, 0.34, 0.75),
  radial(Math.PI + Math.PI / 8, 0.2, -0.34, 0.75),
];

/** World position of the station, which orbits the home planet. */
export function getStationWorldPosition(homeBodyId: BodyId, time: number, target: Vector3): Vector3 {
  const planet = getBodyPosition(homeBodyId, time);
  const radius = BODIES[homeBodyId].radius * STATION_ORBIT_FACTOR;
  const angle = (time / STATION_ORBIT_PERIOD) * Math.PI * 2;
  const x = Math.cos(angle) * radius;
  const z = -Math.sin(angle) * radius;
  return target.set(
    planet.x + x,
    planet.y + z * Math.sin(STATION_ORBIT_TILT),
    planet.z + z * Math.cos(STATION_ORBIT_TILT),
  );
}
