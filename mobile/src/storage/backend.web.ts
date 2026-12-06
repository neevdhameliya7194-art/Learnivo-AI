import type { StorageBackend, StoredRow } from './types';
import { createMemoryBackend } from './memory';

const DB_NAME = 'learnivo';
const DB_VERSION = 1;

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: ['collection', 'id'] });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

const idbBackend: StorageBackend = {
  name: 'indexeddb',
  async init() {
    await open();
  },
  async loadAll() {
    const db = await open();
    const tx = db.transaction('records', 'readonly');
    return promisify(tx.objectStore('records').getAll() as IDBRequest<StoredRow[]>);
  },
  async putMany(rows) {
    if (!rows.length) return;
    const db = await open();
    const tx = db.transaction('records', 'readwrite');
    const store = tx.objectStore('records');
    for (const r of rows) store.put(r);
    await txDone(tx);
  },
  async deleteMany(keys) {
    if (!keys.length) return;
    const db = await open();
    const tx = db.transaction('records', 'readwrite');
    const store = tx.objectStore('records');
    for (const k of keys) store.delete([k.collection, k.id]);
    await txDone(tx);
  },
  async getMeta(key) {
    const db = await open();
    const v = await promisify(db.transaction('meta', 'readonly').objectStore('meta').get(key));
    return typeof v === 'string' ? v : null;
  },
  async setMeta(key, value) {
    const db = await open();
    const tx = db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(value, key);
    await txDone(tx);
  },
  async clear() {
    const db = await open();
    const tx = db.transaction(['records', 'meta'], 'readwrite');
    tx.objectStore('records').clear();
    tx.objectStore('meta').clear();
    await txDone(tx);
  },
};

// Private browsing modes can block IndexedDB; fall back to memory with a visible warning flag.
export const storage: StorageBackend = typeof indexedDB !== 'undefined' ? idbBackend : createMemoryBackend();
