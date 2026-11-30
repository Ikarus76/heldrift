import Fastify from 'fastify';
import cors from '@fastify/cors';
import { openDatabase } from './db.ts';

// 8787 avoids the Hyper-V reserved port ranges on Windows (e.g. 2973-3072).
const PORT = Number(process.env.HELIOS_API_PORT ?? 8787);
const PLAYER_ID_PATTERN = /^[a-zA-Z0-9_-]{3,64}$/;
const MAX_SAVE_BYTES = 1_000_000;

const db = openDatabase();
const app = Fastify({ logger: { level: 'info' }, bodyLimit: MAX_SAVE_BYTES });

await app.register(cors, { origin: true });

interface PlayerParams {
  playerId: string;
}

app.get('/api/health', async () => ({ status: 'ok', time: Date.now() }));

app.get<{ Params: PlayerParams }>('/api/saves/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });

  const record = db.getSave(playerId);
  // 204 instead of 404: "no save yet" is a normal state, not an error.
  if (!record) return reply.code(204).send();
  return { playerId, updatedAt: record.updatedAt, state: JSON.parse(record.state) as unknown };
});

app.put<{ Params: PlayerParams; Body: { state?: unknown } }>(
  '/api/saves/:playerId',
  async (request, reply) => {
    const { playerId } = request.params;
    if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });
    if (!request.body || typeof request.body.state !== 'object' || request.body.state === null) {
      return reply.code(400).send({ error: 'body must be { state: object }' });
    }

    const updatedAt = Date.now();
    db.putSave(playerId, JSON.stringify(request.body.state), updatedAt);
    return { ok: true, updatedAt };
  },
);

app.delete<{ Params: PlayerParams }>('/api/saves/:playerId', async (request, reply) => {
  const { playerId } = request.params;
  if (!PLAYER_ID_PATTERN.test(playerId)) return reply.code(400).send({ error: 'invalid playerId' });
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
app.log.info(`HELIOS DRIFT API ready (db: ${db.path})`);
