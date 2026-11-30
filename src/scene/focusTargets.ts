import type { Vector3 } from 'three';
import { BODIES, getBodyPosition, getFleetPosition, getHostileFleetPosition } from '../simulation/index.ts';
import { useGameStore } from '../store/gameStore.ts';
import type { CameraFocus } from '../store/uiStore.ts';
import { getStationWorldPosition } from './station/stationLayout.ts';

export const SYSTEM_VIEW_DISTANCE = 210;

/** Writes the world-space point the camera should orbit into `target`. Returns false if unresolved. */
export function resolveFocusTarget(focus: CameraFocus, time: number, target: Vector3): boolean {
  switch (focus.kind) {
    case 'system':
      target.set(0, 0, 0);
      return true;
    case 'body': {
      const p = getBodyPosition(focus.bodyId, time);
      target.set(p.x, p.y, p.z);
      return true;
    }
    case 'station':
      getStationWorldPosition(useGameStore.getState().game.homeBodyId, time, target);
      return true;
    case 'fleet': {
      const fleet = useGameStore.getState().game.fleets.find((f) => f.id === focus.fleetId);
      if (!fleet) return false;
      const p = getFleetPosition(fleet, Math.min(time, fleet.arrivalTime));
      target.set(p.x, p.y, p.z);
      return true;
    }
    case 'hostileFleet': {
      const raid = useGameStore.getState().game.hostileFleets.find((f) => f.id === focus.fleetId);
      if (!raid) return false;
      const p = getHostileFleetPosition(raid, Math.min(time, raid.arrivalTime));
      target.set(p.x, p.y, p.z);
      return true;
    }
  }
}

/** Preferred camera distance when a focus transition starts. */
export function getFocusDistance(focus: CameraFocus): number {
  switch (focus.kind) {
    case 'system':
      return SYSTEM_VIEW_DISTANCE;
    case 'body':
      return BODIES[focus.bodyId].radius * 6 + 5;
    case 'station':
      return 4.5;
    case 'fleet':
    case 'hostileFleet':
      return 14;
  }
}
