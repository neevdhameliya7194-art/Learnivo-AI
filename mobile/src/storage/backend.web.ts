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
let openDb: IDBDatabase | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: ['collection', 'id'] });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      };
      req.onsuccess = () => {
        openDb = req.result;
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

/**
 * Runs a write. Once the database is open, the transaction is created synchronously (before this
 * returns), so writes requested while the page is being closed still start; awaiting open() first
 * would defer them past the point where the browser may stop running the page.
 */
function write(stores: string | string[], fill: (tx: IDBTransaction) => void): Promise<void> {
  const start = (db: IDBDatabase) => {
    const tx = db.transaction(stores, 'readwrite');
    fill(tx);
    const done = txDone(tx);
    // Commit straight away instead of when the page next goes idle: a page that is being
    // closed or replaced may never go idle, and an uncommitted transaction is then lost.
    tx.commit?.();
    return done;
  };
  if (openDb) {
    try {
      return start(openDb);
    } catch (e) {
      return Promise.reject(e);
    }
  }
  return open().then(start);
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
  putMany(rows) {
    if (!rows.length) return Promise.resolve();
    return write('records', (tx) => {
      const store = tx.objectStore('records');
      for (const r of rows) store.put(r);
    });
  },
  deleteMany(keys) {
    if (!keys.length) return Promise.resolve();
    return write('records', (tx) => {
      const store = tx.objectStore('records');
      for (const k of keys) store.delete([k.collection, k.id]);
    });
  },
  async getMeta(key) {
    const db = await open();
    const v = await promisify(db.transaction('meta', 'readonly').objectStore('meta').get(key));
    return typeof v === 'string' ? v : null;
  },
  setMeta(key, value) {
    return write('meta', (tx) => tx.objectStore('meta').put(value, key));
  },
  clear() {
    return write(['records', 'meta'], (tx) => {
      tx.objectStore('records').clear();
      tx.objectStore('meta').clear();
    });
  },
};

// Private browsing modes can block IndexedDB; fall back to memory with a visible warning flag.
export const storage: StorageBackend = typeof indexedDB !== 'undefined' ? idbBackend : createMemoryBackend();
