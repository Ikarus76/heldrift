import { isValidSave, type GameState } from '../simulation/index.ts';

const PLAYER_ID_KEY = 'heliosDrift.playerId';
const SAVE_KEY = 'heliosDrift.save.v1';
const API_BASE = '/api/saves';
const REMOTE_TIMEOUT_MS = 2500;
/** After a failed request, the remote backend is skipped for this long. */
const REMOTE_RETRY_DELAY_MS = 60_000;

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

function readLocal(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidSave(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function readRemote(): Promise<GameState | null> {
  try {
    const response = await request(`${API_BASE}/${getPlayerId()}`);
    if (!response.ok || response.status === 204) return null;
    const body = (await response.json()) as { state?: unknown };
    return isValidSave(body.state) ? body.state : null;
  } catch {
    remoteRetryAt = Date.now() + REMOTE_RETRY_DELAY_MS;
    return null;
  }
}

/** Loads the most recent save from the backend or localStorage. */
export async function loadGame(): Promise<{ state: GameState | null; source: SaveSource }> {
  const remote = await readRemote();
  const local = readLocal();
  if (remote && (!local || remote.lastUpdatedAt >= local.lastUpdatedAt)) return { state: remote, source: 'remote' };
  if (local) return { state: local, source: 'local' };
  return { state: null, source: 'new' };
}

export function saveLocal(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export async function saveRemote(state: GameState, keepalive = false): Promise<boolean> {
  if (Date.now() < remoteRetryAt) return false;
  try {
    const response = await request(`${API_BASE}/${getPlayerId()}`, {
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
  remoteRetryAt = 0;
  try {
    await request(`${API_BASE}/${getPlayerId()}`, { method: 'DELETE' });
  } catch {
    // Backend not available – the local save is gone, which is enough.
  }
}
