import * as SQLite from 'expo-sqlite';
import type { StorageBackend, StoredRow } from './types';

let db: SQLite.SQLiteDatabase | null = null;

async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (db) return db;
  db = await SQLite.openDatabaseAsync('learnivo.db');
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS records (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      PRIMARY KEY (collection, id)
    );
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  `);
  return db;
}

// Writes run one at a time: callers may start several at once (e.g. when the app is
// backgrounded), and overlapping withTransactionAsync calls on one connection interleave.
let writeQueue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => undefined);
  return run;
}

export const storage: StorageBackend = {
  name: 'sqlite',
  async init() {
    await getDb();
  },
  async loadAll() {
    const d = await getDb();
    return d.getAllAsync<StoredRow>('SELECT collection, id, data FROM records');
  },
  async putMany(rows) {
    if (!rows.length) return;
    const d = await getDb();
    await serial(() =>
      d.withTransactionAsync(async () => {
        for (const r of rows) {
          await d.runAsync('INSERT OR REPLACE INTO records (collection, id, data) VALUES (?, ?, ?)', r.collection, r.id, r.data);
        }
      }),
    );
  },
  async deleteMany(keys) {
    if (!keys.length) return;
    const d = await getDb();
    await serial(() =>
      d.withTransactionAsync(async () => {
        for (const k of keys) await d.runAsync('DELETE FROM records WHERE collection = ? AND id = ?', k.collection, k.id);
      }),
    );
  },
  async getMeta(key) {
    const d = await getDb();
    const row = await d.getFirstAsync<{ value: string }>('SELECT value FROM meta WHERE key = ?', key);
    return row?.value ?? null;
  },
  async setMeta(key, value) {
    const d = await getDb();
    await serial(() => d.runAsync('INSERT OR REPLACE INTO meta (key, value) VALUES (?, ?)', key, value));
  },
  async clear() {
    const d = await getDb();
    await serial(() => d.execAsync('DELETE FROM records; DELETE FROM meta;'));
  },
};
