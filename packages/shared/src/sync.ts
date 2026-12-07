/**
 * Offline-first sync primitives (transport-agnostic, unit-tested).
 *
 * - Every synced record carries id, version (incremented per local edit),
 *   updatedAt (UTC ISO) and optional deletedAt tombstone.
 * - Outbox ops are idempotent (opId) and compacted per record.
 * - Conflict policy:
 *     * append-only collections (reviews, xp, evidence): union by id, never conflict
 *     * editable notes: if both sides changed since the last sync, keep the local
 *       copy and surface the remote one as a conflict copy (never silently lost)
 *     * other records: revision-aware last-write-wins (higher version, then later updatedAt)
 */

export interface SyncRecord {
  id: string;
  version: number;
  updatedAt: string;
  deletedAt?: string | null;
  [key: string]: unknown;
}

export type MergeOutcome<T extends SyncRecord> =
  | { kind: 'take_remote'; record: T }
  | { kind: 'keep_local' }
  | { kind: 'conflict'; local: T; remote: T };

export function isNewer(a: SyncRecord, b: SyncRecord): boolean {
  if (a.version !== b.version) return a.version > b.version;
  return a.updatedAt > b.updatedAt;
}

/**
 * @param local   current local record (undefined if absent)
 * @param remote  incoming server record
 * @param localDirty  true if local has unsynced edits
 * @param baseVersion version the local copy was last synced at
 * @param conflictAware  true for user-editable documents (notes)
 */
export function mergeRecord<T extends SyncRecord>(
  local: T | undefined,
  remote: T,
  opts: { localDirty: boolean; baseVersion?: number; conflictAware?: boolean },
): MergeOutcome<T> {
  if (!local) return { kind: 'take_remote', record: remote };
  if (!opts.localDirty) return isNewer(remote, local) ? { kind: 'take_remote', record: remote } : { kind: 'keep_local' };
  const remoteChangedSinceBase = opts.baseVersion === undefined ? isNewer(remote, local) : remote.version > opts.baseVersion;
  if (!remoteChangedSinceBase) return { kind: 'keep_local' };
  if (opts.conflictAware && !remote.deletedAt && !local.deletedAt) return { kind: 'conflict', local, remote };
  return isNewer(remote, local) ? { kind: 'take_remote', record: remote } : { kind: 'keep_local' };
}

export function unionById<T extends { id: string }>(a: readonly T[], b: readonly T[]): T[] {
  const map = new Map<string, T>();
  for (const x of a) map.set(x.id, x);
  for (const x of b) if (!map.has(x.id)) map.set(x.id, x);
  return [...map.values()];
}

export interface OutboxOp {
  opId: string;
  collection: string;
  recordId: string;
  op: 'upsert' | 'delete';
  attempts: number;
  nextAttemptAt: string;
  createdAt: string;
  lastError?: string;
  /**
   * Remove the cloud copy only: pushed as a deleted row with no content at this version, even if
   * the local record is kept (a document no longer synced) or already gone.
   */
  tombstone?: { version: number; at: string };
}

/** Collapse multiple pending ops for the same record into the latest one. */
export function compactOutbox(ops: readonly OutboxOp[]): OutboxOp[] {
  const latest = new Map<string, OutboxOp>();
  for (const op of ops) {
    const key = `${op.collection}/${op.recordId}`;
    const prev = latest.get(key);
    if (!prev || op.createdAt >= prev.createdAt) latest.set(key, { ...op, attempts: prev ? Math.min(prev.attempts, op.attempts) : op.attempts });
  }
  return [...latest.values()].sort((x, y) => x.createdAt.localeCompare(y.createdAt));
}

/** Exponential backoff: 2s, 4s, 8s … capped at 5 minutes. `jitter` in [0,1). */
export function backoffMs(attempts: number, jitter = 0): number {
  const base = Math.min(300_000, 2000 * Math.pow(2, Math.max(0, attempts)));
  return Math.round(base * (1 + 0.2 * jitter));
}

export function dueOps(ops: readonly OutboxOp[], now: Date): OutboxOp[] {
  return ops.filter((o) => o.nextAttemptAt <= now.toISOString());
}

export function markFailed(op: OutboxOp, now: Date, error: string, jitter = 0): OutboxOp {
  const attempts = op.attempts + 1;
  return { ...op, attempts, lastError: error.slice(0, 200), nextAttemptAt: new Date(now.getTime() + backoffMs(attempts, jitter)).toISOString() };
}
