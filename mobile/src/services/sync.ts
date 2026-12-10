/**
 * Cloud sync engine (offline-first). Order per run: PULL then PUSH, so remote
 * changes are merged (and conflicts detected) before local edits are uploaded.
 *
 *  - Cursor = server-assigned timestamp (immune to device clock skew).
 *  - Notes edited on two devices → local kept, remote saved as a visible
 *    "conflict copy" note. Nothing is silently overwritten.
 *  - XP events dedupe by eventKey (server also enforces a unique index), so
 *    reconnecting never awards XP twice.
 *  - Failed pushes back off exponentially; the outbox survives restarts.
 */
import { compactOutbox, dueOps, markFailed, mergeRecord, type OutboxOp } from '@learnivo/shared';
import { getState, useDb } from '@/stores/db';
import { APPEND_ONLY, COLLECTIONS, type Base, type CollectionName, type Models, type XpRecord } from '@/types/models';
import { supabase } from './supabase';
import { useAuth } from './auth';
import { storage } from '@/storage/backend';
import { adoptUsedDemoSubjects } from '@/data/adopt';
import { invalidateIndex } from './documents';
import { resetMeaning } from './meaning';
import { create } from 'zustand';

/**
 * Whose study data this device holds (security review 2026-12-10). Without this, opening a
 * sign-in link someone else sent, or signing in to a second account without clearing the
 * device, would upload this device's notes, chats and documents into that other account.
 */
const OWNER_KEY = 'syncOwner';
export type SyncGate =
  | { kind: 'ok' }
  /** Signed in, and this device has unsynced work that belongs to no account yet. */
  | { kind: 'confirm_upload'; items: number; email: string }
  /** This device holds another account's data. */
  | { kind: 'other_account'; email: string };
export const useSyncGate = create<{ gate: SyncGate }>(() => ({ gate: { kind: 'ok' } }));

export function maskEmail(email: string | undefined): string {
  if (!email) return 'this account';
  const [name, domain] = email.split('@');
  return `${(name ?? '').slice(0, 2)}•••@${domain ?? ''}`;
}

/** True when this device's data may sync with the signed-in account; otherwise sets the gate. */
export async function ownerAllowsSync(userId: string, email: string | undefined): Promise<boolean> {
  const owner = await storage.getMeta(OWNER_KEY);
  if (owner === userId) {
    useSyncGate.setState({ gate: { kind: 'ok' } });
    return true;
  }
  if (!owner) {
    // Already synced before this check existed, or nothing local to upload: this account owns it.
    // The work on this device belongs to no account yet: it joins the account that signs in, unless
    // the student chose (Account & sync) to be asked first.
    const syncedBefore = !!(await storage.getMeta('syncCursor'));
    const items = getState().outbox.length;
    if (syncedBefore || items === 0 || !getState().settings.askBeforeAddingDeviceWork) {
      await storage.setMeta(OWNER_KEY, userId);
      useSyncGate.setState({ gate: { kind: 'ok' } });
      return true;
    }
    useSyncGate.setState({ gate: { kind: 'confirm_upload', items, email: maskEmail(email) } });
    return false;
  }
  useSyncGate.setState({ gate: { kind: 'other_account', email: maskEmail(email) } });
  return false;
}

/** The student agreed: this device's data belongs to the signed-in account. */
export async function adoptDeviceData(): Promise<void> {
  const session = useAuth.getState().session;
  if (!session) return;
  await storage.setMeta(OWNER_KEY, session.user.id);
  useSyncGate.setState({ gate: { kind: 'ok' } });
  await syncNow();
}

/** Clears another account's data from this device, then syncs the signed-in account. */
export async function clearDeviceForAccount(): Promise<void> {
  const session = useAuth.getState().session;
  await getState().resetAll();
  resetSyncState();
  if (session) await storage.setMeta(OWNER_KEY, session.user.id);
  useSyncGate.setState({ gate: { kind: 'ok' } });
  await syncNow();
}

/** Collections whose deleted rows keep no content in the cloud (private document text). */
const CONTENT_FREE_TOMBSTONES = new Set(['documents', 'chunks']);

function emptyTombstone(id: string, version: number, at: string, createdAt?: string): Base {
  return { id, version, createdAt: createdAt ?? at, updatedAt: at, deletedAt: at } as Base;
}

export interface RemoteRow {
  collection: string;
  id: string;
  payload: Base;
  version: number;
  deleted: boolean;
  serverUpdatedAt: string;
}

export interface SyncRemote {
  pull(since: string | null, limit: number): Promise<RemoteRow[]>;
  /** Upserts rows; returns ids of XP events the server did not count (already recorded, or refused by its checks). */
  push(rows: { collection: string; id: string; payload: Base; version: number; deleted: boolean }[]): Promise<{ duplicateIds: string[] }>;
}

export class SupabaseRemote implements SyncRemote {
  constructor(private userId: string) {}
  async pull(since: string | null, limit: number): Promise<RemoteRow[]> {
    const sb = supabase();
    if (!sb) return [];
    let q = sb.from('sync_records').select('collection,id,payload,version,deleted,server_updated_at').order('server_updated_at', { ascending: true }).limit(limit);
    if (since) q = q.gt('server_updated_at', since);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return (data ?? []).map((r) => ({ collection: r.collection as string, id: r.id as string, payload: r.payload as Base, version: r.version as number, deleted: r.deleted as boolean, serverUpdatedAt: r.server_updated_at as string }));
  }
  async push(rows: { collection: string; id: string; payload: Base; version: number; deleted: boolean }[]) {
    const sb = supabase();
    if (!sb) return { duplicateIds: [] };
    const duplicateIds: string[] = [];
    const normal = rows.filter((r) => r.collection !== 'xp');
    if (normal.length) {
      const { error } = await sb.from('sync_records').upsert(normal.map((r) => ({ ...r, user_id: this.userId })), { onConflict: 'user_id,collection,id' });
      if (error) throw new Error(/sync_storage_full/.test(error.message) ? 'Your cloud storage is full (30 MB). Delete old chats, documents or notes to keep syncing; everything stays on this device.' : error.message);
    }
    for (const r of rows.filter((x) => x.collection === 'xp')) {
      // Same id already uploaded (e.g. a retried push) → no-op. A different id with the
      // same eventKey violates the server's unique index → earned on another device.
      const { error } = await sb.from('sync_records').upsert({ ...r, user_id: this.userId }, { onConflict: 'user_id,collection,id', ignoreDuplicates: true });
      if (error) {
        if (error.code === '23505') duplicateIds.push(r.id); // unique eventKey violation → already counted
        // The server checks XP (kind, day, daily cap across devices). An event it refuses is not counted.
        else if (/xp_(daily_cap|bad_kind|bad_day|bad_event)/.test(error.message)) duplicateIds.push(r.id);
        else throw new Error(error.message);
      }
    }
    return { duplicateIds };
  }
}

const BASE_KEY = 'syncBase';
let baseVersions: Record<string, number> | null = null;

async function loadBase(): Promise<Record<string, number>> {
  if (!baseVersions) {
    try {
      baseVersions = JSON.parse((await storage.getMeta(BASE_KEY)) ?? '{}') as Record<string, number>;
    } catch {
      baseVersions = {};
    }
  }
  return baseVersions;
}

async function saveBase() {
  if (baseVersions) await storage.setMeta(BASE_KEY, JSON.stringify(baseVersions));
}

export function resetSyncState() {
  resetMeaning();
  baseVersions = {};
  void storage.setMeta(BASE_KEY, '{}');
  void storage.setMeta('syncCursor', '');
  // The device's data is gone with it, so the next account to sign in starts fresh (no prompt).
  void storage.setMeta(OWNER_KEY, '');
}

export interface SyncReport {
  pulled: number;
  pushed: number;
  conflicts: number;
  duplicates: number;
  failed: number;
}

let running: Promise<SyncReport> | null = null;

export function syncNow(remote?: SyncRemote): Promise<SyncReport> {
  if (running) return running;
  const session = useAuth.getState().session;
  const r = remote ?? (session ? new SupabaseRemote(session.user.id) : null);
  if (!r) return Promise.resolve({ pulled: 0, pushed: 0, conflicts: 0, duplicates: 0, failed: 0 });
  const allowed = remote || !session ? Promise.resolve(true) : ownerAllowsSync(session.user.id, session.user.email);
  running = allowed
    .then((ok) => (ok ? runSync(r) : { pulled: 0, pushed: 0, conflicts: 0, duplicates: 0, failed: 0 }))
    .finally(() => {
    running = null;
  });
  return running;
}

async function runSync(remote: SyncRemote): Promise<SyncReport> {
  const report: SyncReport = { pulled: 0, pushed: 0, conflicts: 0, duplicates: 0, failed: 0 };
  // Sample subjects that hold the student's own work must reach the cloud too.
  adoptUsedDemoSubjects();
  const base = await loadBase();
  let cursor = (await storage.getMeta('syncCursor')) || null;
  let documentsChanged = false;

  // ---- PULL ----
  for (let page = 0; page < 50; page++) {
    const rows = await remote.pull(cursor, 500);
    if (!rows.length) break;
    for (const row of rows) {
      const col = row.collection as CollectionName;
      if (!COLLECTIONS.includes(col)) continue;
      if (col === 'chunks' || col === 'documents') documentsChanged = true;
      const s = getState();
      const key0 = `${col}/${row.id}`;
      // A cloud-only removal waiting to upload wins over older server copies (including our own
      // earlier upload of the same record), so they can't bring deleted text back.
      const pendingRemoval = s.outbox.find((o) => o.tombstone && o.collection === col && o.recordId === row.id);
      if (pendingRemoval && row.version < pendingRemoval.tombstone!.version) {
        base[key0] = row.version;
        report.pulled++;
        continue;
      }
      const remoteRec = { ...row.payload, id: row.id, version: row.version, deletedAt: row.deleted ? row.payload.deletedAt ?? row.serverUpdatedAt : null } as unknown as Models[CollectionName];
      const key = `${col}/${row.id}`;
      if (APPEND_ONLY.includes(col)) {
        if (col === 'xp') {
          const xpRemote = remoteRec as unknown as XpRecord;
          const twin = Object.values(s.data.xp).find((x) => x.eventKey === xpRemote.eventKey);
          if (!twin) s.applyRemote(col, [remoteRec] as never[]);
          else if (twin.id !== xpRemote.id) {
            // The same reward was earned on another device first: the server copy wins,
            // our duplicate is dropped (never counted twice, never lost).
            s.purge('xp', [twin.id]);
            s.setOutbox(getState().outbox.filter((o) => !(o.collection === 'xp' && o.recordId === twin.id)));
            getState().applyRemote(col, [remoteRec] as never[]);
            report.duplicates++;
          }
        } else if (!s.data[col][row.id]) s.applyRemote(col, [remoteRec] as never[]);
        base[key] = row.version;
        report.pulled++;
        continue;
      }
      const local = s.data[col][row.id] as Models[CollectionName] | undefined;
      const dirty = s.outbox.some((o) => o.collection === col && o.recordId === row.id);
      const outcome = mergeRecord(local as never, remoteRec as never, { localDirty: dirty, baseVersion: base[key], conflictAware: col === 'notes' });
      if (outcome.kind === 'take_remote') {
        s.applyRemote(col, [remoteRec]);
        if (dirty) s.setOutbox(s.outbox.filter((o) => !(o.collection === col && o.recordId === row.id)));
        base[key] = row.version;
      } else if (outcome.kind === 'conflict') {
        const remoteNote = remoteRec as unknown as Models['notes'];
        s.create('notes', { ...remoteNote, id: undefined, title: `${remoteNote.title} (conflict copy from another device)`, version: 1 } as never);
        // Our local copy keeps the original id. Bump its version past the remote one so
        // other devices accept it as newer when we push it.
        const localNote = s.data.notes[row.id]!;
        getState().applyRemote('notes', [{ ...localNote, version: Math.max(localNote.version, row.version) + 1 }]);
        base[key] = row.version;
        report.conflicts++;
      } else {
        base[key] = Math.max(base[key] ?? 0, row.version);
      }
      report.pulled++;
    }
    cursor = rows[rows.length - 1]!.serverUpdatedAt;
    await storage.setMeta('syncCursor', cursor);
    if (rows.length < 500) break;
  }
  // Search indexes are built from a document's chunks; rebuild them after chunks arrive.
  if (documentsChanged) invalidateIndex();

  // ---- PUSH ----
  const s = getState();
  const now = new Date();
  const compacted = compactOutbox(s.outbox);
  const ops = dueOps(compacted, now);
  const keep = compacted.filter((o) => !ops.some((x) => x.opId === o.opId));
  const rows: { op: OutboxOp; row: { collection: string; id: string; payload: Base; version: number; deleted: boolean } }[] = [];
  for (const op of ops) {
    if (op.tombstone) {
      // Cloud copy only: works even when the record is kept here or was already removed.
      rows.push({ op, row: { collection: op.collection, id: op.recordId, payload: emptyTombstone(op.recordId, op.tombstone.version, op.tombstone.at), version: op.tombstone.version, deleted: true } });
      continue;
    }
    const rec = s.data[op.collection as CollectionName]?.[op.recordId] as Base | undefined;
    if (!rec) continue; // purged locally
    const deleted = !!rec.deletedAt;
    const payload = deleted && CONTENT_FREE_TOMBSTONES.has(op.collection) ? emptyTombstone(rec.id, rec.version, rec.deletedAt!, rec.createdAt) : rec;
    rows.push({ op, row: { collection: op.collection, id: rec.id, payload, version: rec.version, deleted } });
  }
  const failed: OutboxOp[] = [];
  const pushBatch = async (batch: typeof rows) => {
    const { duplicateIds } = await remote.push(batch.map((b) => b.row));
    for (const b of batch) base[`${b.row.collection}/${b.row.id}`] = b.row.version;
    // A duplicate XP event means another device already earned it: drop our copy.
    if (duplicateIds.length) getState().purge('xp', duplicateIds);
    report.duplicates += duplicateIds.length;
    report.pushed += batch.length - duplicateIds.length;
  };
  const markBatchFailed = (batch: typeof rows, e: unknown) => {
    for (const b of batch) failed.push(markFailed(b.op, now, e instanceof Error ? e.message : String(e), Math.random()));
    report.failed += batch.length;
  };
  for (let i = 0; i < rows.length; i += 100) {
    const batch = rows.slice(i, i + 100);
    try {
      await pushBatch(batch);
    } catch (e) {
      // One rejected record type (e.g. a collection the server doesn't accept yet) must not
      // hold back everything else: retry each type on its own, keep only the failures.
      const groups = [...new Set(batch.map((b) => b.row.collection))].map((col) => batch.filter((b) => b.row.collection === col));
      if (groups.length < 2) {
        markBatchFailed(batch, e);
        continue;
      }
      for (const group of groups) {
        try {
          await pushBatch(group);
        } catch (groupError) {
          markBatchFailed(group, groupError);
        }
      }
    }
  }
  // Keep ops that were added while we were pushing.
  const latest = getState().outbox.filter((o) => !ops.some((x) => x.opId === o.opId));
  getState().setOutbox(compactOutbox([...keep, ...failed, ...latest]));
  await saveBase();
  getState().setSettings({ lastSyncAt: new Date().toISOString() });
  return report;
}

/** Wait after the last local change before uploading, so a burst of edits becomes one sync. */
export const AUTO_SYNC_DELAY_MS = 4000;
/** While the app is open and visible, check for changes made on other devices this often. */
export const AUTO_PULL_INTERVAL_MS = 60_000;

/** True when the outbox holds an op that has not been tried yet (a new local change). */
export function hasFreshOps(outbox: OutboxOp[]): boolean {
  return outbox.some((op) => op.attempts === 0);
}

/**
 * Keeps a signed-in device in sync while the app is open: uploads new local changes a few
 * seconds after they happen and pulls other devices' changes once a minute while visible.
 * Ops that already failed are left to their backoff schedule (no retry loop).
 * Returns a cleanup function.
 */
export function startAutoSync(opts: { isVisible?: () => boolean } = {}): () => void {
  const visible = opts.isVisible ?? (() => true);
  const run = () => void syncNow().catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsubscribe = useDb.subscribe((state, prev) => {
    if (state.outbox === prev.outbox || !hasFreshOps(state.outbox)) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      run();
    }, AUTO_SYNC_DELAY_MS);
  });
  const interval = setInterval(() => {
    if (visible()) run();
  }, AUTO_PULL_INTERVAL_MS);
  return () => {
    unsubscribe();
    clearInterval(interval);
    if (timer) clearTimeout(timer);
  };
}
