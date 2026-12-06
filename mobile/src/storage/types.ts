/**
 * One typed persistence interface for all platforms:
 *   - Android/iOS: expo-sqlite (backend.native.ts)
 *   - Web: IndexedDB (backend.web.ts) — web SQLite needs COOP/COEP headers, so it is avoided
 *   - Tests: in-memory (memory.ts)
 * Records are stored as JSON documents keyed by (collection, id).
 */
export interface StoredRow {
  collection: string;
  id: string;
  data: string;
}

export interface StorageBackend {
  readonly name: string;
  init(): Promise<void>;
  loadAll(): Promise<StoredRow[]>;
  putMany(rows: StoredRow[]): Promise<void>;
  deleteMany(keys: { collection: string; id: string }[]): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
  clear(): Promise<void>;
}
