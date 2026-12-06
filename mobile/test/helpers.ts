import type { Base } from '@/types/models';
import type { RemoteRow, SyncRemote } from '@/services/sync';
import { flushNow, getState, useDb } from '@/stores/db';

export async function freshStore() {
  await getState().resetAll();
  getState().setProfile({ timeZone: 'Asia/Kolkata', onboarded: true });
}

/** Simulates an app restart: drop in-memory state and reload from device storage. */
export async function restart() {
  await flushNow();
  await new Promise((r) => setTimeout(r, 200)); // let debounced meta writes land
  useDb.setState({ ready: false });
  await getState().hydrate();
}

type Row = { user_id: string; collection: string; id: string; payload: Base; version: number; deleted: boolean; t: number };

/** In-memory stand-in for the Supabase sync_records table, with the same uniqueness rules. */
export class FakeRemote implements SyncRemote {
  rows = new Map<string, Row>();
  clock = 1;
  failNextPush = false;
  /** Collections the fake server refuses, like a database rule that doesn't know them yet. */
  rejectCollections = new Set<string>();
  constructor(private userId = 'user-a') {}

  private stamp() {
    return new Date(Date.UTC(2026, 0, 1) + this.clock++ * 1000).toISOString();
  }

  async pull(since: string | null, limit: number): Promise<RemoteRow[]> {
    return [...this.rows.values()]
      .filter((r) => r.user_id === this.userId)
      .map((r) => ({ collection: r.collection, id: r.id, payload: r.payload, version: r.version, deleted: r.deleted, serverUpdatedAt: new Date(Date.UTC(2026, 0, 1) + r.t * 1000).toISOString() }))
      .filter((r) => !since || r.serverUpdatedAt > since)
      .sort((a, b) => a.serverUpdatedAt.localeCompare(b.serverUpdatedAt))
      .slice(0, limit);
  }

  async push(rows: { collection: string; id: string; payload: Base; version: number; deleted: boolean }[]) {
    if (this.failNextPush) {
      this.failNextPush = false;
      throw new Error('network down');
    }
    const refused = rows.find((r) => this.rejectCollections.has(r.collection));
    if (refused) throw new Error(`violates check constraint: ${refused.collection}`);
    const duplicateIds: string[] = [];
    for (const r of rows) {
      const key = `${this.userId}/${r.collection}/${r.id}`;
      if (r.collection === 'xp') {
        if (this.rows.has(key)) continue; // same id → ignore
        const ek = (r.payload as unknown as { eventKey: string }).eventKey;
        if ([...this.rows.values()].some((x) => x.user_id === this.userId && x.collection === 'xp' && (x.payload as unknown as { eventKey: string }).eventKey === ek)) {
          duplicateIds.push(r.id);
          continue;
        }
      }
      this.stamp();
      this.rows.set(key, { ...r, user_id: this.userId, t: this.clock });
    }
    return { duplicateIds };
  }

  /** Another device edits a record directly on the server. */
  serverEdit(collection: string, id: string, patch: Record<string, unknown>) {
    const key = `${this.userId}/${collection}/${id}`;
    const row = this.rows.get(key)!;
    this.stamp();
    const version = row.version + 1;
    this.rows.set(key, { ...row, version, payload: { ...row.payload, ...patch, version } as Base, t: this.clock });
  }

  serverInsert(collection: string, payload: Base) {
    this.stamp();
    this.rows.set(`${this.userId}/${collection}/${payload.id}`, { user_id: this.userId, collection, id: payload.id, payload, version: payload.version, deleted: false, t: this.clock });
  }
}
