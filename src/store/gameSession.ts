import { MAX_OFFLINE_SECONDS, advance, clamp, createInitialState } from '../simulation/index.ts';
import { useGameStore } from './gameStore.ts';
import { deleteSaves, loadGame, saveLocal, saveRemote, type SaveSource } from './persistence.ts';

const TICK_INTERVAL_MS = 250;
const AUTOSAVE_INTERVAL_MS = 10_000;

export interface SessionInfo {
  source: SaveSource;
  /** Sim seconds of offline progress that were simulated on load. */
  offlineSeconds: number;
}

let sessionPromise: Promise<SessionInfo> | null = null;

/** Idempotent: loads the save, catches up offline progress and starts the tick loop. */
export function startGameSession(): Promise<SessionInfo> {
  sessionPromise ??= initialize();
  return sessionPromise;
}

async function initialize(): Promise<SessionInfo> {
  const { state: saved, source } = await loadGame();
  let offlineSeconds = 0;
  let game = createInitialState(Date.now());

  if (saved) {
    // Asynchronous gameplay: everything that happened while the tab was closed.
    offlineSeconds = clamp((Date.now() - saved.lastUpdatedAt) / 1000, 0, MAX_OFFLINE_SECONDS);
    game = { ...advance(saved, offlineSeconds), lastUpdatedAt: Date.now() };
  }

  useGameStore.getState().hydrate(game);

  setInterval(() => useGameStore.getState().tick(), TICK_INTERVAL_MS);
  setInterval(() => void persistNow(), AUTOSAVE_INTERVAL_MS);
  window.addEventListener('pagehide', () => void persistNow(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void persistNow(true);
  });

  return { source, offlineSeconds };
}

export async function persistNow(keepalive = false): Promise<void> {
  const store = useGameStore.getState();
  if (store.status !== 'ready') return;
  store.tick();
  const game = useGameStore.getState().game;
  store.setSaveStatus('saving');
  const localOk = saveLocal(game);
  const remoteOk = await saveRemote(game, keepalive);
  store.setSaveStatus(remoteOk ? 'remote' : localOk ? 'local' : 'error');
}

export async function resetGameSession(): Promise<void> {
  await deleteSaves();
  useGameStore.getState().resetGame();
  await persistNow();
}
