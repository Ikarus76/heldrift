import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = resolve(process.env.HELIOS_DB_PATH ?? 'data/helios.db');

export interface SaveRecord {
  playerId: string;
  state: string;
  updatedAt: number;
}

/** Thin persistence layer around Node's built-in SQLite driver (free, file based). */
export function openDatabase() {
  mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);

  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS saves (
      player_id  TEXT PRIMARY KEY,
      state      TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  const selectSave = db.prepare(
    'SELECT player_id AS playerId, state, updated_at AS updatedAt FROM saves WHERE player_id = ?',
  );
  const upsertSave = db.prepare(`
    INSERT INTO saves (player_id, state, updated_at) VALUES (?, ?, ?)
    ON CONFLICT(player_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at
  `);
  const deleteSave = db.prepare('DELETE FROM saves WHERE player_id = ?');

  return {
    path: DB_PATH,
    getSave(playerId: string): SaveRecord | undefined {
      return selectSave.get(playerId) as SaveRecord | undefined;
    },
    putSave(playerId: string, state: string, updatedAt: number): void {
      upsertSave.run(playerId, state, updatedAt);
    },
    deleteSave(playerId: string): void {
      deleteSave.run(playerId);
    },
    close(): void {
      db.close();
    },
  };
}

export type GameDatabase = ReturnType<typeof openDatabase>;
