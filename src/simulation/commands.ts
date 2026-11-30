import { queueModule } from './construction.ts';
import { dispatchFleet } from './fleets.ts';
import { cancelResearch, startResearch } from './research.ts';
import { queueShips } from './shipyard.ts';
import type { CommandResult, GameCommand, GameState } from './types.ts';

/**
 * Single authoritative entry point for mutating game state via player commands.
 * Shared identically by the Fastify server and the offline client fallback.
 */
export function applyCommand(state: GameState, command: GameCommand): CommandResult {
  switch (command.type) {
    case 'buildModule':
      return queueModule(state, command.moduleType);
    case 'buildShips':
      return queueShips(state, command.shipType, command.count);
    case 'startResearch':
      return startResearch(state, command.techId);
    case 'cancelResearch':
      return cancelResearch(state);
    case 'dispatchFleet':
      return dispatchFleet(state, command.order);
  }
}
