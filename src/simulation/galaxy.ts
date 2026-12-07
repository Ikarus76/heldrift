/**
 * Star-system unlocking (stage 2). Gates hyperlane progression behind
 * Astrocartography levels and a fixed per-tier charter fee. Pure simulation
 * logic, shared by the Fastify server and the offline client fallback.
 */
import {
  getSystemById,
  getSystemUnlockRequirement,
} from './data/systems.ts';
import { pushEvent } from './events.ts';
import { canAfford, subtractResources } from './resources.ts';
import type { GameState, ResourceAmounts, StarSystemId } from './types.ts';

/** Charter fee for opening a hyperlane into a system of the given tier (null for tier 0). */
export function getSystemUnlockCost(systemId: StarSystemId): ResourceAmounts | null {
  const system = getSystemById(systemId);
  return system && system.tier > 0 ? getSystemUnlockRequirement(system.tier).cost : null;
}

/** Minimum Astrocartography level required to chart a hyperlane into `systemId`. */
export function getRequiredAstrocartographyLevel(systemId: StarSystemId): number {
  const system = getSystemById(systemId);
  return system && system.tier > 0 ? getSystemUnlockRequirement(system.tier).astrocartographyLevel : 0;
}

/**
 * Command: charter the hyperlane into `systemId` (pay fee, mark unlocked).
 * Mirrors the error semantics of the other commands: structured CommandError
 * (-> HTTP 422 on the server) instead of exceptions.
 */
export function unlockSystem(state: GameState, systemId: StarSystemId) {
  const system = getSystemById(systemId);
  if (!system || system.tier === 0) return { ok: false as const, error: 'systemUnknown' as const };
  if (state.galaxy.unlockedSystems.includes(systemId)) {
    return { ok: false as const, error: 'systemAlreadyUnlocked' as const };
  }

  const requirement = getSystemUnlockRequirement(system.tier);
  if (state.research.astrocartography < requirement.astrocartographyLevel) {
    return { ok: false as const, error: 'systemTierLocked' as const };
  }
  if (!canAfford(state.resources, requirement.cost)) {
    return { ok: false as const, error: 'insufficientResources' as const };
  }

  return {
    ok: true as const,
    state: pushEvent(
      {
        ...state,
        resources: subtractResources(state.resources, requirement.cost),
        galaxy: {
          ...state.galaxy,
          unlockedSystems: [...state.galaxy.unlockedSystems, systemId],
        },
      },
      { type: 'systemUnlocked', systemId },
    ),
  };
}
