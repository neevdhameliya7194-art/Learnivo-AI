/**
 * Local-first data store. Every change is applied in memory immediately,
 * written through to device storage (SQLite / IndexedDB) and, for synced
 * collections, queued in an idempotent outbox for cloud sync.
 */
import { create } from 'zustand';
import { compactOutbox, DEFAULT_TIME_ZONE, type OutboxOp } from '@learnivo/shared';
import { storage } from '@/storage/backend';
import { resetPyqProgress } from '@/services/pyqProgress';
import type { StoredRow } from '@/storage/types';
import { COLLECTIONS, type Base, type ChunkRec, type CollectionName, type DocumentRec, type Models, type Profile, type Settings } from '@/types/models';
import { cancelReminder } from '@/services/notifications';
import { nowIso, uuid } from '@/utils/ids';

export type Data = { [K in CollectionName]: Record<string, Models[K]> };
export type NewRecord<K extends CollectionName> = Omit<Models[K], keyof Base> & Partial<Base>;

/**
 * Documents and their text are private and can be large, so they stay on this device unless the
 * student switches sync on for that document (ADR-031). Everything else syncs when signed in.
 */
export function syncsRecord(col: CollectionName, rec: Base, data: Data): boolean {
  if (col === 'documents') return (rec as DocumentRec).cloud === true;
  if (col === 'chunks') return data.documents[(rec as ChunkRec).documentId]?.cloud === true;
  return true;
}

export const DEFAULT_PROFILE: Profile = {
  name: '',
  country: 'India',
  university: '',
  branch: 'Computer Science',
  year: '',
  semester: '',
  goals: [],
  dailyMinutes: 60,
  learningStyle: 'stepwise',
  onboarded: false,
  timeZone: safeTimeZone(),
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  reducedMotion: false,
  haptics: true,
  memoryEnabled: false,
  remindersEnabled: false,
  aiDisclosureSeen: false,
  guestId: '',
  lastSyncAt: null,
};

function safeTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || DEFAULT_TIME_ZONE;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

function emptyData(): Data {
  return Object.fromEntries(COLLECTIONS.map((c) => [c, {}])) as unknown as Data;
}

interface DbState {
  ready: boolean;
  storageName: string;
  data: Data;
  profile: Profile;
  settings: Settings;
  outbox: OutboxOp[];
  hydrate: () => Promise<void>;
  create: <K extends CollectionName>(col: K, input: NewRecord<K>) => Models[K];
  createMany: <K extends CollectionName>(col: K, inputs: NewRecord<K>[]) => Models[K][];
  update: <K extends CollectionName>(col: K, id: string, patch: Partial<Models[K]>) => Models[K] | undefined;
  remove: <K extends CollectionName>(col: K, id: string) => void;
  purge: <K extends CollectionName>(col: K, ids: string[]) => void;
  /** Raises the version of many records at once without queuing uploads (the caller queues what it needs). */
  bumpVersions: <K extends CollectionName>(col: K, ids: string[]) => Models[K][];
  /** Adds hand-made outbox operations (e.g. cloud-only tombstones). */
  enqueueOps: (ops: OutboxOp[]) => void;
  /** Apply records from the server without re-queuing them for upload. */
  applyRemote: <K extends CollectionName>(col: K, records: Models[K][]) => void;
  setProfile: (patch: Partial<Profile>) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setOutbox: (ops: OutboxOp[]) => void;
  resetAll: () => Promise<void>;
}

// ---- write-behind queue (coalesces bursts, preserves last write) ----
const pendingPuts = new Map<string, StoredRow>();
const pendingDeletes = new Map<string, { collection: string; id: string }>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing: Promise<void> = Promise.resolve();
/**
 * Sequence number of the newest queued change per record. A failed flush only puts a change back
 * if it is still the newest one, so an older version can never be retried over newer work.
 */
const latestWrite = new Map<string, number>();
let writeSeq = 0;

function scheduleFlush() {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushNow();
  }, 120);
}

/**
 * Writes everything pending (records and profile/settings/outbox) right away.
 * Called when the app is hidden or closed, so the writes are started synchronously:
 * a page that is being unloaded may never run a queued promise callback. IndexedDB
 * runs overlapping read-write transactions in the order they were created, so
 * starting them immediately keeps successive flushes in order.
 */
export function flushNow(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  const meta = writeMetaNow();
  const puts = [...pendingPuts.values()];
  const dels = [...pendingDeletes.values()];
  const seqOf = new Map<string, number | undefined>();
  for (const r of [...puts, ...dels]) seqOf.set(`${r.collection}/${r.id}`, latestWrite.get(`${r.collection}/${r.id}`));
  const isNewest = (key: string) => latestWrite.get(key) === seqOf.get(key);
  pendingPuts.clear();
  pendingDeletes.clear();
  const failed = Promise.all([storage.putMany(puts), storage.deleteMany(dels)]).then(
    () => null,
    (e: unknown) => e ?? new Error('Local save failed'),
  );
  flushing = Promise.all([flushing, meta, failed]).then(([, , e]) => {
    if (!e) {
      // Saved: forget sequence numbers nobody has superseded (keeps the map small).
      for (const key of seqOf.keys()) if (isNewest(key) && !pendingPuts.has(key) && !pendingDeletes.has(key)) latestWrite.delete(key);
      return;
    }
    // Put changes back so a later flush retries; never drop student work silently, and never
    // bring back an older version once a newer change exists (queued or already saved).
    for (const r of puts) {
      const key = `${r.collection}/${r.id}`;
      if (isNewest(key) && !pendingPuts.has(key) && !pendingDeletes.has(key)) pendingPuts.set(key, r);
    }
    for (const d of dels) {
      const key = `${d.collection}/${d.id}`;
      if (isNewest(key) && !pendingPuts.has(key) && !pendingDeletes.has(key)) pendingDeletes.set(key, d);
    }
    console.warn('Local save failed, will retry', e);
    scheduleFlush();
  });
  return flushing;
}

function queuePut(collection: string, record: Base) {
  const key = `${collection}/${record.id}`;
  pendingDeletes.delete(key);
  latestWrite.set(key, ++writeSeq);
  pendingPuts.set(key, { collection, id: record.id, data: JSON.stringify(record) });
  scheduleFlush();
}

function queueDelete(collection: string, id: string) {
  const key = `${collection}/${id}`;
  pendingPuts.delete(key);
  latestWrite.set(key, ++writeSeq);
  pendingDeletes.set(key, { collection, id });
  scheduleFlush();
}

let metaTimer: ReturnType<typeof setTimeout> | null = null;
let metaSource: (() => DbState) | null = null;
function persistMeta(get: () => DbState) {
  metaSource = get;
  if (metaTimer) clearTimeout(metaTimer);
  metaTimer = setTimeout(() => void writeMetaNow(), 150);
}
/** Saves profile, settings and outbox now if a save is pending. */
function writeMetaNow(): Promise<void> {
  if (metaTimer) clearTimeout(metaTimer);
  metaTimer = null;
  const get = metaSource;
  metaSource = null;
  if (!get) return Promise.resolve();
  const s = get();
  return Promise.all([
    storage.setMeta('profile', JSON.stringify(s.profile)),
    storage.setMeta('settings', JSON.stringify(s.settings)),
    storage.setMeta('outbox', JSON.stringify(s.outbox)),
  ]).then(
    () => undefined,
    (e: unknown) => {
      console.warn('Saving settings failed, will retry', e);
      persistMeta(get);
    },
  );
}

export function outboxOp(collection: CollectionName, recordId: string, op: 'upsert' | 'delete'): OutboxOp {
  const now = nowIso();
  return { opId: uuid(), collection, recordId, op, attempts: 0, nextAttemptAt: now, createdAt: now };
}

export const useDb = create<DbState>()((set, get) => {
  const enqueue = (col: CollectionName, rec: Base, op: 'upsert' | 'delete') => {
    if (rec.demo || !syncsRecord(col, rec, get().data)) return;
    set((s) => ({ outbox: compactOutbox([...s.outbox, outboxOp(col, rec.id, op)]) }));
  };

  return {
    ready: false,
    storageName: storage.name,
    data: emptyData(),
    profile: DEFAULT_PROFILE,
    settings: DEFAULT_SETTINGS,
    outbox: [],

    hydrate: async () => {
      await storage.init();
      const rows = await storage.loadAll();
      const data = emptyData();
      for (const r of rows) {
        const col = r.collection as CollectionName;
        if (!data[col]) continue;
        try {
          (data[col] as Record<string, Base>)[r.id] = JSON.parse(r.data) as Base;
        } catch {
          console.warn(`Skipping unreadable record ${r.collection}/${r.id}`);
        }
      }
      const parse = <T,>(raw: string | null, fallback: T): T => {
        if (!raw) return fallback;
        try {
          return { ...fallback, ...(JSON.parse(raw) as T) };
        } catch {
          return fallback;
        }
      };
      const profile = parse(await storage.getMeta('profile'), DEFAULT_PROFILE);
      const settings = parse(await storage.getMeta('settings'), DEFAULT_SETTINGS);
      let outbox: OutboxOp[] = [];
      try {
        outbox = JSON.parse((await storage.getMeta('outbox')) ?? '[]') as OutboxOp[];
      } catch {
        outbox = [];
      }
      if (!settings.guestId) settings.guestId = uuid();
      set({ data, profile, settings, outbox, ready: true });
      persistMeta(get);
    },

    create: (col, input) => {
      const now = nowIso();
      const rec = { ...input, id: input.id ?? uuid(), createdAt: input.createdAt ?? now, updatedAt: now, version: input.version ?? 1, deletedAt: null } as unknown as Models[typeof col];
      set((s) => ({ data: { ...s.data, [col]: { ...s.data[col], [rec.id]: rec } } }));
      queuePut(col, rec);
      enqueue(col, rec, 'upsert');
      persistMeta(get);
      return rec;
    },

    createMany: (col, inputs) => {
      const now = nowIso();
      const recs = inputs.map((input) => ({ ...input, id: input.id ?? uuid(), createdAt: input.createdAt ?? now, updatedAt: now, version: input.version ?? 1, deletedAt: null }) as unknown as Models[typeof col]);
      set((s) => {
        const next = { ...s.data[col] } as Record<string, Models[typeof col]>;
        for (const r of recs) next[r.id] = r;
        return { data: { ...s.data, [col]: next } };
      });
      for (const r of recs) {
        queuePut(col, r);
        enqueue(col, r, 'upsert');
      }
      persistMeta(get);
      return recs;
    },

    update: (col, id, patch) => {
      const prev = get().data[col][id];
      if (!prev) return undefined;
      const rec = { ...prev, ...patch, id, version: prev.version + 1, updatedAt: nowIso() } as Models[typeof col];
      set((s) => ({ data: { ...s.data, [col]: { ...s.data[col], [id]: rec } } }));
      queuePut(col, rec);
      enqueue(col, rec, 'upsert');
      persistMeta(get);
      return rec;
    },

    remove: (col, id) => {
      const prev = get().data[col][id];
      if (!prev) return;
      // Tombstone so the deletion syncs to other devices.
      const rec = { ...prev, deletedAt: nowIso(), updatedAt: nowIso(), version: prev.version + 1 } as Models[typeof col];
      set((s) => ({ data: { ...s.data, [col]: { ...s.data[col], [id]: rec } } }));
      queuePut(col, rec);
      enqueue(col, rec, 'delete');
      persistMeta(get);
    },

    purge: (col, ids) => {
      set((s) => {
        const next = { ...s.data[col] };
        for (const id of ids) delete next[id];
        return { data: { ...s.data, [col]: next } };
      });
      for (const id of ids) queueDelete(col, id);
    },

    bumpVersions: (col, ids) => {
      const now = nowIso();
      const prev = get().data[col];
      const recs = ids.map((id) => prev[id]).filter((r): r is Models[typeof col] => !!r).map((r) => ({ ...r, version: r.version + 1, updatedAt: now }) as Models[typeof col]);
      if (!recs.length) return [];
      set((s) => {
        const next = { ...s.data[col] } as Record<string, Models[typeof col]>;
        for (const r of recs) next[r.id] = r;
        return { data: { ...s.data, [col]: next } };
      });
      for (const r of recs) queuePut(col, r);
      return recs;
    },

    enqueueOps: (ops) => {
      if (!ops.length) return;
      set((s) => ({ outbox: compactOutbox([...s.outbox, ...ops]) }));
      persistMeta(get);
    },

    applyRemote: (col, records) => {
      if (!records.length) return;
      set((s) => {
        const next = { ...s.data[col] } as Record<string, Models[typeof col]>;
        for (const r of records) next[r.id] = r;
        return { data: { ...s.data, [col]: next } };
      });
      for (const r of records) queuePut(col, r);
    },

    // Profile and settings change rarely (onboarding, theme, toggles), so they are saved at once:
    // a student who finishes onboarding and immediately reloads must not see onboarding again.
    setProfile: (patch) => {
      set((s) => ({ profile: { ...s.profile, ...patch } }));
      persistMeta(get);
      void writeMetaNow();
    },

    setSettings: (patch) => {
      set((s) => ({ settings: { ...s.settings, ...patch } }));
      persistMeta(get);
      void writeMetaNow();
    },

    setOutbox: (ops) => {
      set({ outbox: ops });
      persistMeta(get);
    },

    resetAll: async () => {
      // The daily study nudge belongs to this person; don't leave it ringing for the next one (ADR-163).
      // Best effort: a failure here must not stop the sign-out or data deletion.
      await Promise.resolve()
        .then(() => cancelReminder(get().settings.dailyReminder?.id))
        .catch((e: unknown) => console.warn('Could not cancel the daily reminder', e));
      // Cancel pending saves of the old data first, so none can land after the clear.
      if (flushTimer) clearTimeout(flushTimer);
      flushTimer = null;
      if (metaTimer) clearTimeout(metaTimer);
      metaTimer = null;
      metaSource = null;
      latestWrite.clear();
      pendingPuts.clear();
      pendingDeletes.clear();
      await flushing;
      await storage.clear();
      // Device-only progress kept outside the database must go with the account too.
      resetPyqProgress();
      set({ data: emptyData(), profile: DEFAULT_PROFILE, settings: { ...DEFAULT_SETTINGS, guestId: uuid() }, outbox: [] });
      persistMeta(get);
    },
  };
});

/** Live (non-deleted) records of a collection. Use inside useMemo with the collection map. */
export function live<T extends Base>(map: Record<string, T>): T[] {
  return Object.values(map).filter((r) => !r.deletedAt);
}

export function getState() {
  return useDb.getState();
}
