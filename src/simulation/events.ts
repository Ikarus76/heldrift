import { MAX_EVENT_LOG } from './constants.ts';
import type { GameEvent, GameEventInput, GameState } from './types.ts';

/** Prepends an event to the (bounded) event log. */
export function pushEvent(state: GameState, input: GameEventInput): GameState {
  const event = { ...input, id: `evt-${state.nextId}`, simTime: state.simTime } as GameEvent;
  return {
    ...state,
    nextId: state.nextId + 1,
    events: [event, ...state.events].slice(0, MAX_EVENT_LOG),
  };
}
