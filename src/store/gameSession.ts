import { MAX_OFFLINE_SECONDS, advance, clamp, createInitialState } from '../simulation/index.ts';
import { useGameStore } from './gameStore.ts';
import {
  deleteSaves,
  loadAuthoritativeSession,
  saveLocal,
  syncRemoteSession,
  type SaveSource,
} from './persistence.ts';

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
  const loaded = await loadAuthoritativeSession();
  let offlineSeconds = loaded.offlineSeconds;
  let game = loaded.state ?? createInitialState(Date.now());

  if (loaded.source === 'local' && loaded.state) {
    // Offline fallback: catch up locally when the authoritative server is unreachable.
    offlineSeconds = clamp((Date.now() - loaded.state.lastUpdatedAt) / 1000, 0, MAX_OFFLINE_SECONDS);
    game = { ...advance(loaded.state, offlineSeconds), lastUpdatedAt: Date.now() };
    saveLocal(game);
  }

  useGameStore.getState().hydrate(game, loaded.source === 'remote' ? 'remote' : 'local');

  setInterval(() => useGameStore.getState().tick(), TICK_INTERVAL_MS);
  setInterval(() => void persistNow(), AUTOSAVE_INTERVAL_MS);
  window.addEventListener('pagehide', () => void persistNow(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void persistNow(true);
  });

  return { source: loaded.source, offlineSeconds };
}

export async function persistNow(keepalive = false): Promise<void> {
  const store = useGameStore.getState();
  if (store.status !== 'ready') return;
  store.tick();
  const { game, timeScale } = useGameStore.getState();
  store.setSaveStatus('saving');
  const localOk = saveLocal(game);
  const remoteState = await syncRemoteSession(timeScale, keepalive, game.sandbox?.multiplier ?? 1);
  if (remoteState) {
    store.reconcileServerState(remoteState);
  } else {
    store.setSaveStatus(localOk ? 'local' : 'error');
  }
}

export async function resetGameSession(): Promise<void> {
  await deleteSaves();
  useGameStore.getState().resetGame();
  const fresh = await loadAuthoritativeSession();
  if (fresh.state) {
    useGameStore.getState().hydrate(fresh.state, fresh.source === 'remote' ? 'remote' : 'local');
  }
}
