import {
  accumulateColonyStorage,
  completeColonyUpgrade,
  isRouteConvoyInFlight,
  processTradeRouteTick,
} from './colonies.ts';
import { maybeLaunchRaid, rebuildOutpost, resolveHostileRaidArrival } from './combat.ts';
import { MAX_EVENTS_PER_ADVANCE } from './constants.ts';
import { completeActiveConstruction, getConstructionEndTime } from './construction.ts';
import { getProductionReport } from './economy.ts';
import { handleFleetArrival } from './fleets.ts';
import { completeActiveResearch, getResearchEndTime } from './research.ts';
import { addResources } from './resources.ts';
import { completeNextShip, getShipJobNextCompletion } from './shipyard.ts';
import { BODY_IDS, type GameState, type SimSeconds } from './types.ts';

interface ScheduledEvent {
  time: SimSeconds;
  apply: (state: GameState) => GameState;
}

/** Earliest pending event across construction, shipyard, research, colonies, convoys, fleets & raids. */
function findNextEvent(state: GameState): ScheduledEvent | null {
  const candidates: ScheduledEvent[] = [];

  const construction = state.constructionQueue[0];
  const constructionEnd = construction ? getConstructionEndTime(construction) : null;
  if (constructionEnd !== null) candidates.push({ time: constructionEnd, apply: completeActiveConstruction });

  const shipJob = state.shipyardQueue[0];
  const shipEnd = shipJob ? getShipJobNextCompletion(shipJob) : null;
  if (shipEnd !== null) candidates.push({ time: shipEnd, apply: completeNextShip });

  if (state.researchQueue !== null) {
    candidates.push({ time: getResearchEndTime(state.researchQueue), apply: completeActiveResearch });
  }

  for (const fleet of state.fleets) {
    candidates.push({ time: fleet.arrivalTime, apply: (s) => handleFleetArrival(s, fleet.id) });
  }

  for (const raid of state.hostileFleets) {
    candidates.push({ time: raid.arrivalTime, apply: (s) => resolveHostileRaidArrival(s, raid.id) });
  }

  for (const bodyId of BODY_IDS) {
    const colony = state.colonies[bodyId];
    if (colony?.upgradeJob) {
      candidates.push({
        time: colony.upgradeJob.startTime + colony.upgradeJob.duration,
        apply: (s) => completeColonyUpgrade(s, bodyId),
      });
    }

    const outpost = state.outposts[bodyId];
    if (outpost && outpost.rebuildAt !== null && !colony) {
      candidates.push({ time: outpost.rebuildAt, apply: (s) => rebuildOutpost(s, bodyId) });
    }
  }

  for (const route of state.tradeRoutes) {
    if (route.enabled && !isRouteConvoyInFlight(state, route.id)) {
      candidates.push({
        time: route.nextDispatchAt,
        apply: (s) => processTradeRouteTick(s, route.id),
      });
    }
  }

  candidates.push({ time: state.nextRaidAt, apply: maybeLaunchRaid });

  return candidates.reduce<ScheduledEvent | null>(
    (best, candidate) => (best === null || candidate.time < best.time ? candidate : best),
    null,
  );
}

function accumulateResources(state: GameState, dt: SimSeconds): GameState {
  if (dt <= 0) return state;
  const { rates } = getProductionReport(state.modules, state.research);
  const withStation = { ...state, resources: addResources(state.resources, rates, dt) };
  return accumulateColonyStorage(withStation, dt);
}

/**
 * The tick function. Advances the game by `dt` sim seconds using event-driven
 * integration: resources and colony depots are integrated piecewise between
 * events, so the result is identical whether the game advances in 250 ms steps
 * or in one large offline catch-up step. Pure: never mutates the input state.
 */
export function advance(state: GameState, dt: SimSeconds): GameState {
  if (!(dt > 0)) return state;
  const endTime = state.simTime + dt;
  let current = state;

  for (let i = 0; i < MAX_EVENTS_PER_ADVANCE; i++) {
    const next = findNextEvent(current);
    if (!next || next.time > endTime) break;
    const eventTime = Math.max(current.simTime, next.time);
    current = accumulateResources(current, eventTime - current.simTime);
    current = next.apply({ ...current, simTime: eventTime });
  }

  current = accumulateResources(current, endTime - current.simTime);
  return { ...current, simTime: endTime };
}
