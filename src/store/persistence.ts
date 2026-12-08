import { migrateSave, type CommandError, type GameCommand, type GameState } from '../simulation/index.ts';

const PLAYER_ID_KEY = 'heliosDrift.playerId';
const SAVE_KEY = 'heliosDrift.save.v3';
const LEGACY_SAVE_KEYS = ['heliosDrift.save.v2', 'heliosDrift.save.v1'] as const;
const GAME_API_BASE = '/api/game';
const SAVES_API_BASE = '/api/saves';
const REMOTE_TIMEOUT_MS = 2500;
/** After a failed network request, retry the remote backend after this cooldown. */
const REMOTE_RETRY_DELAY_MS = 30_000;

export type SaveSource = 'remote' | 'local' | 'new';

let remoteRetryAt = 0;

export function getPlayerId(): string {
  let id = localStorage.getItem(PLAYER_ID_KEY);
  if (!id || !/^[a-zA-Z0-9_-]{3,64}$/.test(id)) {
    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '')
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    id = `pilot_${random.slice(0, 20)}`;
    localStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
  try {
    return await fetch(path, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export function readLocal(): GameState | null {
  try {
    const raw =
      localStorage.getItem(SAVE_KEY) ??
      localStorage.getItem(LEGACY_SAVE_KEYS[0]) ??
      localStorage.getItem(LEGACY_SAVE_KEYS[1]);
    if (!raw) return null;
    return migrateSave(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function saveLocal(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export interface LoadedSession {
  state: GameState | null;
  source: SaveSource;
  offlineSeconds: number;
}

/**
 * Loads the authoritative session from the backend (upgrading any newer local
 * save first if the player previously played offline), or falls back to localStorage.
 */
export async function loadAuthoritativeSession(): Promise<LoadedSession> {
  const local = readLocal();
  const playerId = getPlayerId();

  try {
    const response = await request(`${GAME_API_BASE}/${playerId}`);
    if (response.ok) {
      const body = (await response.json()) as {
        state?: unknown;
        offlineSeconds?: number;
        isNew?: boolean;
      };
      const remote = migrateSave(body.state);
      if (remote) {
        // If the server just created a brand-new profile while the browser has an offline save, upload it.
        if (body.isNew && local) {
          await saveRemoteSnapshot(local);
          return { state: local, source: 'local', offlineSeconds: 0 };
        }
        saveLocal(remote);
        return {
          state: remote,
          source: body.isNew ? 'new' : 'remote',
          offlineSeconds: typeof body.offlineSeconds === 'number' ? body.offlineSeconds : 0,
        };
      }
    }
  } catch {
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
  }

  if (local) return { state: local, source: 'local', offlineSeconds: 0 };
  return { state: null, source: 'new', offlineSeconds: 0 };
}

export type RemoteCommandOutcome =
  | { reachable: true; ok: true; state: GameState }
  | { reachable: true; ok: false; error: CommandError; state?: GameState }
  | { reachable: false };

/**
 * Executes a game command on the authoritative server. `sandboxMultiplier`
 * accompanies the command (like timeScale) so the server adopts the sandbox
 * boost into its authoritative GameState instead of overwriting it on reconcile.
 */
export async function sendRemoteCommand(
  command: GameCommand,
  timeScale: number,
  sandboxMultiplier: number = 1,
): Promise<RemoteCommandOutcome> {
  if (Date.now() < remoteRetryAt) return { reachable: false };
  try {
    const response = await request(`${GAME_API_BASE}/${getPlayerId()}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command, timeScale, sandboxMultiplier }),
    });
    if (response.ok) {
      const data = (await response.json()) as { state?: unknown };
      const state = migrateSave(data.state);
      if (state) return { reachable: true, ok: true, state };
    }
    if (response.status === 422) {
      const data = (await response.json()) as { error?: CommandError; state?: unknown };
      return {
        reachable: true,
        ok: false,
        error: data.error ?? 'invalidCount',
        state: migrateSave(data.state) ?? undefined,
      };
    }
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return { reachable: false };
  } catch {
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return { reachable: false };
  }
}

/** Advances & syncs authoritative server state (and updates server-side timeScale & sandbox multiplier). */
export async function syncRemoteSession(
  timeScale: number,
  keepalive = false,
  sandboxMultiplier: number = 1,
): Promise<GameState | null> {
  if (Date.now() < remoteRetryAt) return null;
  try {
    const response = await request(`${GAME_API_BASE}/${getPlayerId()}/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ timeScale, sandboxMultiplier }),
      keepalive,
    });
    if (!response.ok) {
      remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
      return null;
    }
    const body = (await response.json()) as { state?: unknown };
    return migrateSave(body.state);
  } catch {
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return null;
  }
}

export async function saveRemoteSnapshot(state: GameState, keepalive = false): Promise<boolean> {
  if (Date.now() < remoteRetryAt) return false;
  try {
    const response = await request(`${SAVES_API_BASE}/${getPlayerId()}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ state }),
      keepalive,
    });
    if (!response.ok) remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return response.ok;
  } catch {
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return false;
  }
}

export async function deleteSaves(): Promise<void> {
  localStorage.removeItem(SAVE_KEY);
  for (const key of LEGACY_SAVE_KEYS) localStorage.removeItem(key);
  remoteRetryAt = 0;
  try {
    await request(`${GAME_API_BASE}/${getPlayerId()}`, { method: 'DELETE' });
  } catch {
    // Backend offline – clearing localStorage is sufficient.
  }
}
