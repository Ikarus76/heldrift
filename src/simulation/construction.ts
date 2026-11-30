import { MAX_CONSTRUCTION_QUEUE } from './constants.ts';
import { MODULES } from './data/modules.ts';
import { countModules, getModuleBuildTime, getModuleCost } from './economy.ts';
import { pushEvent } from './events.ts';
import { canAfford, subtractResources } from './resources.ts';
import type {
  CommandError,
  CommandResult,
  ConstructionJob,
  GameState,
  ModuleType,
  SimSeconds,
  StationModule,
} from './types.ts';

export function findFreeSlot(state: GameState, type: ModuleType): number | null {
  const used = new Set<number>([
    ...state.modules.map((m) => m.slot),
    ...state.constructionQueue.map((job) => job.slot),
  ]);
  return MODULES[type].slotPreference.find((slot) => !used.has(slot)) ?? null;
}

/** Returns why a module cannot be queued right now, or null if it can. */
export function getModuleBuildBlocker(state: GameState, type: ModuleType): CommandError | null {
  if (countModules(state, type) >= MODULES[type].maxCount) return 'maxModulesReached';
  if (state.constructionQueue.length >= MAX_CONSTRUCTION_QUEUE) return 'queueFull';
  if (findFreeSlot(state, type) === null) return 'noFreeSlot';
  if (!canAfford(state.resources, getModuleCost(state, type))) return 'insufficientResources';
  return null;
}

/** Command: pay for a module and append it to the construction queue. */
export function queueModule(state: GameState, type: ModuleType): CommandResult {
  const blocker = getModuleBuildBlocker(state, type);
  if (blocker) return { ok: false, error: blocker };

  const cost = getModuleCost(state, type);
  const job: ConstructionJob = {
    id: `job-${state.nextId}`,
    moduleType: type,
    slot: findFreeSlot(state, type) as number,
    cost,
    duration: getModuleBuildTime(state, type),
    startTime: state.constructionQueue.length === 0 ? state.simTime : null,
  };

  return {
    ok: true,
    state: {
      ...state,
      nextId: state.nextId + 1,
      resources: subtractResources(state.resources, cost),
      constructionQueue: [...state.constructionQueue, job],
    },
  };
}

export function getConstructionEndTime(job: ConstructionJob): SimSeconds | null {
  return job.startTime === null ? null : job.startTime + job.duration;
}

export function getConstructionProgress(job: ConstructionJob, time: SimSeconds): number {
  if (job.startTime === null) return 0;
  return Math.min(1, Math.max(0, (time - job.startTime) / job.duration));
}

/** Event handler: the head of the queue finished at `state.simTime`. */
export function completeActiveConstruction(state: GameState): GameState {
  const [job, ...rest] = state.constructionQueue;
  if (!job) return state;

  const module: StationModule = {
    id: `mod-${state.nextId}`,
    type: job.moduleType,
    slot: job.slot,
    completedAt: state.simTime,
  };
  const queue = rest.map((next, index) => (index === 0 ? { ...next, startTime: state.simTime } : next));

  return pushEvent(
    { ...state, nextId: state.nextId + 1, modules: [...state.modules, module], constructionQueue: queue },
    { type: 'moduleCompleted', moduleType: job.moduleType },
  );
}
