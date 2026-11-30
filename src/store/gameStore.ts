import { create } from 'zustand';
import {
  advance,
  createInitialState,
  dispatchFleet,
  queueModule,
  queueShips,
  type CommandError,
  type CommandResult,
  type DispatchOrder,
  type GameState,
  type ModuleType,
  type ShipType,
} from '../simulation/index.ts';

export type SaveStatus = 'idle' | 'saving' | 'remote' | 'local' | 'error';
export const TIME_SCALES = [0, 1, 5, 20] as const;
export type TimeScale = (typeof TIME_SCALES)[number];

interface GameStore {
  game: GameState;
  status: 'loading' | 'ready';
  timeScale: TimeScale;
  /** performance.now() of the last tick – used to interpolate render time. */
  lastTickWall: number;
  saveStatus: SaveStatus;

  hydrate: (game: GameState) => void;
  tick: () => void;
  buildModule: (type: ModuleType) => CommandError | null;
  buildShips: (type: ShipType, count: number) => CommandError | null;
  launchFleet: (order: DispatchOrder) => CommandError | null;
  setTimeScale: (scale: TimeScale) => void;
  setSaveStatus: (status: SaveStatus) => void;
  resetGame: () => void;
}

/**
 * Client-side owner of the GameState. All mutations go through simulation
 * functions; this store only schedules them and publishes the results.
 */
export const useGameStore = create<GameStore>()((set, get) => {
  /** Bring the state up to "now", then run a pure simulation command. */
  const runCommand = (command: (state: GameState) => CommandResult): CommandError | null => {
    get().tick();
    const result = command(get().game);
    if (!result.ok) return result.error;
    set({ game: result.state });
    return null;
  };

  return {
    game: createInitialState(Date.now()),
    status: 'loading',
    timeScale: 1,
    lastTickWall: performance.now(),
    saveStatus: 'idle',

    hydrate: (game) => set({ game, status: 'ready', lastTickWall: performance.now() }),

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

    buildModule: (type) => runCommand((state) => queueModule(state, type)),
    buildShips: (type, count) => runCommand((state) => queueShips(state, type, count)),
    launchFleet: (order) => runCommand((state) => dispatchFleet(state, order)),

    setTimeScale: (scale) => {
      get().tick();
      set({ timeScale: scale });
    },
    setSaveStatus: (saveStatus) => set({ saveStatus }),
    resetGame: () => set({ game: createInitialState(Date.now()), lastTickWall: performance.now(), timeScale: 1 }),
  };
});
