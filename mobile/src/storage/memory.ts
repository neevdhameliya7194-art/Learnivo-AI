import type { StorageBackend, StoredRow } from './types';

export function createMemoryBackend(): StorageBackend {
  const rows = new Map<string, StoredRow>();
  const meta = new Map<string, string>();
  return {
    name: 'memory',
    async init() {},
    async loadAll() {
      return [...rows.values()];
    },
    async putMany(list) {
      for (const r of list) rows.set(`${r.collection}/${r.id}`, r);
    },
    async deleteMany(keys) {
      for (const k of keys) rows.delete(`${k.collection}/${k.id}`);
    },
    async getMeta(key) {
      return meta.get(key) ?? null;
    },
    async setMeta(key, value) {
      meta.set(key, value);
    },
    async clear() {
      rows.clear();
      meta.clear();
    },
  };
}

export const storage: StorageBackend = createMemoryBackend();
