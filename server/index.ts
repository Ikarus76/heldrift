import Fastify from 'fastify';
import cors from '@fastify/cors';
import {
  MAX_OFFLINE_SECONDS,
  advance,
  applyCommand,
  clamp,
  createInitialState,
  migrateSave,
  type GameState,
} from '../src/simulation/index.ts';
import { openDatabase } from './db.ts';
import { parseGameCommand, parseSandboxMultiplier, parseTimeScale } from './validation.ts';

// 8787 avoids the Hyper-V reserved port ranges on Windows (e.g. 2973-3072).
const PORT = Number(process.env.HELIOS_API_PORT ?? 8787);
const PLAYER_ID_PATTERN = /^[a-zA-Z0-9_-]{3,64}$/;
const MAX_SAVE_BYTES = 1_000_000;
/** Gaps longer than 30 s are treated as offline catch-up at 1× simulation speed. */
const ACTIVE_SESSION_GAP_MS = 30_000;

const db = openDatabase();
const playerTimeScales = new Map<string, number>();
const app = Fastify({ logger: { level: 'info' }, bodyLimit: MAX_SAVE_BYTES });

await app.register(cors, { origin: true });

interface PlayerParams {
  playerId: string;
}

/**
 * Adopts a validated client-side sandbox multiplier into the authoritative
 * GameState. 1x removes the optional block entirely (OFF); absent/invalid
 * payload leaves the stored state untouched. Without this, `reconcileServerState`
 * would overwrite the client's sandbox toggle with the stale server value on
 * every command/sync round-trip.
 */
function withAdoptedSandbox(state: GameState, multiplier: number | undefined): GameState {
  if (!state || multiplier === undefined) return state;
  return multiplier === 1 ? { ...state, sandbox: undefined } : { ...state, sandbox: { multiplier } };
}

function loadStoredState(playerId: string): GameState | null {
  const record = db.getSave(playerId);
  if (!record) return null;
  try {
    return migrateSave(JSON.parse(record.state) as unknown);
  } catch {
    return null;
  }
}

function advanceAuthoritativeState(
  playerId: string,
  stored: GameState,
  now: number,
): { state: GameState; offlineSeconds: number } {
  const elapsedMs = Math.max(0, now - stored.lastUpdatedAt);
  if (elapsedMs > ACTIVE_SESSION_GAP_MS) {
    const offlineSeconds = clamp(elapsedMs / 1000, 0, MAX_OFFLINE_SECONDS);
    playerTimeScales.set(playerId, 1);
    return {
      state: { ...advance(stored, offlineSeconds), lastUpdatedAt: now },
      offlineSeconds,
    };
  }
  const scale = playerTimeScales.get(playerId) ?? 1;
  const dtSim = (elapsedMs / 1000) * scale;
  return {
    state: { ...advance(stored, dtSim), lastUpdatedAt: now },
    offlineSeconds: 0,
  };
}

function persistState(playerId: string, state: GameState): void {
  db.putSave(playerId, JSON.stringify(state), state.lastUpdatedAt);
}

app.get('/api/health', async () => ({ status: 'ok', authoritative: true, time: Date.now() }));

/* ------------------------------------------------------------------ */
/* Phase 2: Server-authoritative simulation & command endpoints        */
/* ------------------------------------------------------------------ */

app.get<{ Params: PlayerParams }>('/api/game/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

  const now = Date.now();
  const stored = loadStoredState(playerId);
  if (!stored) {
    const fresh = createInitialState(now);
    playerTimeScales.set(playerId, 1);
    persistState(playerId, fresh);
    return { playerId, state: fresh, offlineSeconds: 0, isNew: true };
  }

  const { state, offlineSeconds } = advanceAuthoritativeState(playerId, stored, now);
  persistState(playerId, state);
  return { playerId, state, offlineSeconds, isNew: false };
});

app.post<{ Params: PlayerParams; Body: { command?: unknown; timeScale?: unknown; sandboxMultiplier?: unknown } }>(
  '/api/game/:playerId/command',
  async (request, reply) => {
    const { playerId } = request.params;
    if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

    const command = parseGameCommand(request.body?.command);
    if (!command) return reply.code(400).send({ error: 'invalid command payload' });

    const now = Date.now();
    const stored = loadStoredState(playerId) ?? createInitialState(now);
    const sandboxMultiplier = parseSandboxMultiplier(request.body?.sandboxMultiplier);
    const { state: current } = advanceAuthoritativeState(
      playerId,
      withAdoptedSandbox(stored, sandboxMultiplier),
      now,
    );

    const nextScale = parseTimeScale(request.body?.timeScale);
    if (nextScale !== undefined) playerTimeScales.set(playerId, nextScale);

    const result = applyCommand(current, command);
    if (!result.ok) {
      persistState(playerId, current);
      return reply.code(422).send({ ok: false, error: result.error, state: current });
    }

    const updated: GameState = { ...result.state, lastUpdatedAt: now };
    persistState(playerId, updated);
    return { ok: true, state: updated };
  },
);

app.post<{ Params: PlayerParams; Body: { timeScale?: unknown; sandboxMultiplier?: unknown } }>(
  '/api/game/:playerId/sync',
  async (request, reply) => {
    const { playerId } = request.params;
    if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

    const now = Date.now();
    const stored = loadStoredState(playerId) ?? createInitialState(now);
    const sandboxMultiplier = parseSandboxMultiplier(request.body?.sandboxMultiplier);
    const { state } = advanceAuthoritativeState(
      playerId,
      withAdoptedSandbox(stored, sandboxMultiplier),
      now,
    );

    const nextScale = parseTimeScale(request.body?.timeScale);
    if (nextScale !== undefined) playerTimeScales.set(playerId, nextScale);

    persistState(playerId, state);
    return { ok: true, state };
  },
);

app.delete<{ Params: PlayerParams }>('/api/game/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });
  playerTimeScales.delete(playerId);
  db.deleteSave(playerId);
  return { ok: true };
});

/* ------------------------------------------------------------------ */
/* Legacy / offline-import save endpoints                              */
/* ------------------------------------------------------------------ */

app.get<{ Params: PlayerParams }>('/api/saves/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

  const migrated = loadStoredState(playerId);
  if (!migrated) return reply.code(204).send();
  return { playerId, updatedAt: migrated.lastUpdatedAt, state: migrated };
});

app.put<{ Params: PlayerParams; Body: { state?: unknown } }>(
  '/api/saves/:playerId',
  async (request, reply) => {
    const { playerId } = request.params;
    if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

    const migrated = migrateSave(request.body?.state);
    if (!migrated) return reply.code(400).send({ error: 'invalid save state' });

    const updatedAt = Date.now();
    const state: GameState = { ...migrated, lastUpdatedAt: updatedAt };
    persistState(playerId, state);
    return { ok: true, updatedAt };
  },
);

app.delete<{ Params: PlayerParams }>('/api/saves/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });
  playerTimeScales.delete(playerId);
  db.deleteSave(playerId);
  return { ok: true };
});

const shutdown = async () => {
  await app.close();
  db.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await app.listen({ port: PORT, host: '127.0.0.1' });
app.log.info(`HELIOS DRIFT authoritative API ready (db: ${db.path})`);
