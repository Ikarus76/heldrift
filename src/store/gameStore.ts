import { create } from 'zustand';
import {
  advance,
  applyCommand,
  createInitialState,
  SANDBOX_BOOST_STEPS,
  type BodyId,
  type ColonySpecialization,
  type CommandError,
  type DispatchOrder,
  type GameCommand,
  type GameState,
  type ModuleType,
  type ShipType,
  type StarSystemId,
  type TechId,
} from '../simulation/index.ts';
import { saveLocal, sendRemoteCommand, syncRemoteSession } from './persistence.ts';

/** Re-exported for UI consumers (single source of truth lives in simulation/constants). */
export { SANDBOX_BOOST_STEPS };

export type SaveStatus = 'idle' | 'saving' | 'remote' | 'local' | 'error';
export const TIME_SCALES = [0, 1, 5, 20] as const;
export type TimeScale = (typeof TIME_SCALES)[number];

let inFlightCommands = 0;

interface GameStore {
  game: GameState;
  status: 'loading' | 'ready';
  timeScale: TimeScale;
  /** performance.now() of the last tick – used to interpolate render time. */
  lastTickWall: number;
  saveStatus: SaveStatus;

  hydrate: (game: GameState, saveStatus?: SaveStatus) => void;
  reconcileServerState: (serverGame: GameState) => void;
  tick: () => void;
  executeCommand: (command: GameCommand) => CommandError | null;
  buildModule: (type: ModuleType) => CommandError | null;
  buildShips: (type: ShipType, count: number) => CommandError | null;
  startResearch: (techId: TechId) => CommandError | null;
  cancelResearch: () => CommandError | null;
  unlockSystem: (systemId: StarSystemId) => CommandError | null;
  launchFleet: (order: DispatchOrder) => CommandError | null;
  upgradeColony: (bodyId: BodyId) => CommandError | null;
  setColonySpecialization: (bodyId: BodyId, specialization: ColonySpecialization) => CommandError | null;
  configureTradeRoute: (colonyBodyId: BodyId, freighters: number, enabled: boolean) => CommandError | null;
  dispatchTradeRouteNow: (colonyBodyId: BodyId) => CommandError | null;
  removeTradeRoute: (colonyBodyId: BodyId) => CommandError | null;
  /**
   * Sandbox boost (developer/balancing mode): sets `game.sandbox.multiplier`.
   * `1` removes the optional block entirely (OFF — absent reads as default).
   * Values outside SANDBOX_BOOST_STEPS are ignored (size guard).
   */
  setSandboxMultiplier: (multiplier: number) => void;
  setTimeScale: (scale: TimeScale) => void;
  setSaveStatus: (status: SaveStatus) => void;
  resetGame: () => void;
}

/**
 * Client-side owner of GameState. Applies commands optimistically for 0 ms UI
 * response, then reconciles with the authoritative Fastify server (falling back
 * seamlessly to localStorage when offline).
 */
export const useGameStore = create<GameStore>()((set, get) => {
  const executeCommand = (command: GameCommand): CommandError | null => {
    get().tick();
    const result = applyCommand(get().game, command);
    if (!result.ok) return result.error;

    const optimistic: GameState = { ...result.state, lastUpdatedAt: Date.now() };
    set({ game: optimistic, lastTickWall: performance.now(), saveStatus: 'saving' });
    saveLocal(optimistic);

    inFlightCommands += 1;
    const scale = get().timeScale;
    const sandboxMultiplier = get().game.sandbox?.multiplier ?? 1;
    void sendRemoteCommand(command, scale, sandboxMultiplier).then((remote) => {
      inFlightCommands = Math.max(0, inFlightCommands - 1);
      if (!remote.reachable) {
        set({ saveStatus: 'local' });
        return;
      }
      if (inFlightCommands === 0 && remote.state) {
        saveLocal(remote.state);
        set({ game: remote.state, lastTickWall: performance.now(), saveStatus: 'remote' });
      } else {
        set({ saveStatus: 'remote' });
      }
    });

    return null;
  };

  return {
    game: createInitialState(Date.now()),
    status: 'loading',
    timeScale: 1,
    lastTickWall: performance.now(),
    saveStatus: 'idle',

    hydrate: (game, saveStatus = 'idle') =>
      set({ game, status: 'ready', lastTickWall: performance.now(), saveStatus }),

    reconcileServerState: (serverGame) => {
      if (inFlightCommands > 0) return;
      saveLocal(serverGame);
      set({ game: serverGame, lastTickWall: performance.now(), saveStatus: 'remote' });
    },

    tick: () => {
      const { game, timeScale, lastTickWall, status } = get();
      const now = performance.now();
      if (status !== 'ready') {
        set({ lastTickWall: now });
        return;
      }
      const dtReal = Math.max(0, (now - lastTickWall) / 1000);
      const next = advance(game, dtReal * timeScale);
      set({ game: { ...next, lastUpdatedAt: Date.now() }, lastTickWall: now });
    },

    executeCommand,
    buildModule: (moduleType) => executeCommand({ type: 'buildModule', moduleType }),
    buildShips: (shipType, count) => executeCommand({ type: 'buildShips', shipType, count }),
    startResearch: (techId) => executeCommand({ type: 'startResearch', techId }),
    cancelResearch: () => executeCommand({ type: 'cancelResearch' }),
    unlockSystem: (systemId) => executeCommand({ type: 'unlockSystem', systemId }),
    launchFleet: (order) => executeCommand({ type: 'dispatchFleet', order }),
    upgradeColony: (bodyId) => executeCommand({ type: 'upgradeColony', bodyId }),
    setColonySpecialization: (bodyId, specialization) =>
      executeCommand({ type: 'setColonySpecialization', bodyId, specialization }),
    configureTradeRoute: (colonyBodyId, freighters, enabled) =>
      executeCommand({ type: 'configureTradeRoute', colonyBodyId, freighters, enabled }),
    dispatchTradeRouteNow: (colonyBodyId) => executeCommand({ type: 'dispatchTradeRouteNow', colonyBodyId }),
    removeTradeRoute: (colonyBodyId) => executeCommand({ type: 'removeTradeRoute', colonyBodyId }),

    setSandboxMultiplier: (multiplier) => {
      if (!(SANDBOX_BOOST_STEPS as readonly number[]).includes(multiplier)) return;
      get().tick();
      // 1x = OFF: drop the optional block entirely so absent stays the canonical
      // "sandbox default" (same behavior as legacy saves without the field).
      const sandbox = multiplier === 1 ? undefined : { multiplier };
      const game: GameState = { ...get().game, sandbox, lastUpdatedAt: Date.now() };
      set({ game, lastTickWall: performance.now(), saveStatus: 'saving' });
      saveLocal(game);
      // No immediate remote push needed: the next command/sync carries
      // `sandboxMultiplier` (alongside timeScale), the server adopts it into its
      // authoritative state and reconcile returns it inside GameState.
    },

    setTimeScale: (scale) => {
      get().tick();
      set({ timeScale: scale });
      const sandboxMultiplier = get().game.sandbox?.multiplier ?? 1;
      void syncRemoteSession(scale, false, sandboxMultiplier).then((serverState) => {
        if (serverState) get().reconcileServerState(serverState);
      });
    },
    setSaveStatus: (saveStatus) => set({ saveStatus }),
    resetGame: () =>
      set({ game: createInitialState(Date.now()), lastTickWall: performance.now(), timeScale: 1 }),
  };
});
