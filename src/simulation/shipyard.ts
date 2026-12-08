import { MAX_SHIPS_PER_ORDER, MAX_SHIPYARD_QUEUE, PROBE_MAX_ORDER } from './constants.ts';
import { SHIPS } from './data/ships.ts';
import { hasShipyard } from './economy.ts';
import { pushEvent } from './events.ts';
import { canAfford, scaleResources, subtractResources } from './resources.ts';
import type { CommandError, CommandResult, GameState, ShipJob, ShipType, SimSeconds } from './types.ts';

export function getShipOrderCost(type: ShipType, count: number) {
  return scaleResources(SHIPS[type].cost, count);
}

export function isShipUnlocked(state: GameState, type: ShipType): boolean {
  const req = SHIPS[type].requiredTech;
  return !req || state.research[req.techId] >= req.level;
}

/** Largest single shipyard order per type (probes are capped lower). */
export function getMaxShipsPerOrder(type: ShipType): number {
  return type === 'probe' ? PROBE_MAX_ORDER : MAX_SHIPS_PER_ORDER;
}

export function getShipOrderBlocker(state: GameState, type: ShipType, count: number): CommandError | null {
  if (!Number.isInteger(count) || count < 1 || count > getMaxShipsPerOrder(type)) return 'invalidCount';
  if (!hasShipyard(state)) return 'shipyardRequired';
  if (!isShipUnlocked(state, type)) return 'techPrerequisiteMissing';
  if (state.shipyardQueue.length >= MAX_SHIPYARD_QUEUE) return 'queueFull';
  if (!canAfford(state.resources, getShipOrderCost(type, count))) return 'insufficientResources';
  return null;
}

/** Command: pay for `count` ships and append the order to the shipyard queue. */
export function queueShips(state: GameState, type: ShipType, count: number): CommandResult {
  const blocker = getShipOrderBlocker(state, type, count);
  if (blocker) return { ok: false, error: blocker };

  const job: ShipJob = {
    id: `ship-${state.nextId}`,
    shipType: type,
    ordered: count,
    remaining: count,
    durationPerShip: SHIPS[type].buildTime,
    currentStart: state.shipyardQueue.length === 0 ? state.simTime : null,
  };

  return {
    ok: true,
    state: {
      ...state,
      nextId: state.nextId + 1,
      resources: subtractResources(state.resources, getShipOrderCost(type, count)),
      shipyardQueue: [...state.shipyardQueue, job],
    },
  };
}

export function getShipJobNextCompletion(job: ShipJob): SimSeconds | null {
  return job.currentStart === null ? null : job.currentStart + job.durationPerShip;
}

export function getShipJobProgress(job: ShipJob, time: SimSeconds): number {
  if (job.currentStart === null) return 0;
  return Math.min(1, Math.max(0, (time - job.currentStart) / job.durationPerShip));
}

/** Event handler: the ship currently on the slipway is finished at `state.simTime`. */
export function completeNextShip(state: GameState): GameState {
  const [job, ...rest] = state.shipyardQueue;
  if (!job) return state;

  const hangar = { ...state.hangar, [job.shipType]: state.hangar[job.shipType] + 1 };

  if (job.remaining > 1) {
    return {
      ...state,
      hangar,
      shipyardQueue: [{ ...job, remaining: job.remaining - 1, currentStart: state.simTime }, ...rest],
    };
  }

  const queue = rest.map((next, index) => (index === 0 ? { ...next, currentStart: state.simTime } : next));
  return pushEvent(
    { ...state, hangar, shipyardQueue: queue },
    { type: 'shipCompleted', shipType: job.shipType, count: job.ordered },
  );
}
