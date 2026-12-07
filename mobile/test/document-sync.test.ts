import { CloudLimitError, deleteDocument, importText, searchDocument, setDocumentCloud } from '@/services/documents';
import { resetSyncState, syncNow } from '@/services/sync';
import { getState, live } from '@/stores/db';
import { FakeRemote, freshStore } from './helpers';

const TEXT = Array.from({ length: 30 }, (_, i) => `Paragraph ${i + 1}. A deadlock needs mutual exclusion, hold and wait, no preemption and circular wait. Banker's algorithm avoids it.`).join('\n\n');

beforeEach(async () => {
  await freshStore();
  resetSyncState();
});

const rowsOf = (remote: FakeRemote, col: string) => [...remote.rows.values()].filter((r) => r.collection === col);

/** A second device signed in to the same account: empty, then pulls everything. */
async function secondDevice(remote: FakeRemote) {
  await freshStore();
  resetSyncState();
  await syncNow(remote);
}

describe('optional document sync', () => {
  it('keeps documents on this device until sync is switched on for them', async () => {
    const remote = new FakeRemote();
    importText('OS notes', TEXT);
    await syncNow(remote);
    expect(rowsOf(remote, 'documents')).toHaveLength(0);
    expect(rowsOf(remote, 'chunks')).toHaveLength(0);
  });

  it('syncs a document’s text to another device, where search works', async () => {
    const remote = new FakeRemote();
    const doc = importText('OS notes', TEXT);
    const chunkCount = live(getState().data.chunks).length;
    setDocumentCloud(doc.id, true);
    await syncNow(remote);
    expect(rowsOf(remote, 'documents')).toHaveLength(1);
    expect(rowsOf(remote, 'chunks')).toHaveLength(chunkCount);

    await secondDevice(remote);
    const there = getState().data.documents[doc.id]!;
    expect(there.cloud).toBe(true);
    expect(live(getState().data.chunks)).toHaveLength(chunkCount);
    expect(searchDocument(doc.id, 'circular wait')[0]?.chunk.text).toContain('circular wait');
  });

  it('switching sync off removes the cloud text and the other devices’ copies, but keeps this one', async () => {
    const remote = new FakeRemote();
    const doc = importText('OS notes', TEXT);
    setDocumentCloud(doc.id, true);
    await syncNow(remote);

    setDocumentCloud(doc.id, false);
    await syncNow(remote);
    // This device keeps the document, now local only.
    expect(getState().data.documents[doc.id]!.deletedAt).toBeNull();
    expect(getState().data.documents[doc.id]!.cloud).toBe(false);
    expect(searchDocument(doc.id, 'circular wait').length).toBeGreaterThan(0);
    // The cloud keeps no text: every row is a content-free tombstone.
    for (const r of [...rowsOf(remote, 'documents'), ...rowsOf(remote, 'chunks')]) {
      expect(r.deleted).toBe(true);
      expect(JSON.stringify(r.payload)).not.toMatch(/deadlock|OS notes/);
    }
    // Pulling its own tombstones back does not delete this device's copy.
    resetSyncState();
    await syncNow(remote);
    expect(getState().data.documents[doc.id]!.deletedAt).toBeNull();

    // Another device ends up without it.
    await secondDevice(remote);
    expect(live(getState().data.documents)).toHaveLength(0);
    expect(live(getState().data.chunks)).toHaveLength(0);
  });

  it('switching it back on brings the document back on the other device', async () => {
    const remote = new FakeRemote();
    const doc = importText('OS notes', TEXT);
    setDocumentCloud(doc.id, true);
    await syncNow(remote);
    setDocumentCloud(doc.id, false);
    await syncNow(remote);
    setDocumentCloud(doc.id, true);
    await syncNow(remote);
    expect(rowsOf(remote, 'chunks').every((r) => !r.deleted)).toBe(true);

    await secondDevice(remote);
    expect(live(getState().data.documents).map((d) => d.title)).toEqual(['OS notes']);
    expect(searchDocument(doc.id, 'banker').length).toBeGreaterThan(0);
  });

  it('a device holding a synced copy drops it when sync is switched off elsewhere', async () => {
    const remote = new FakeRemote();
    const doc = importText('OS notes', TEXT);
    setDocumentCloud(doc.id, true);
    await syncNow(remote);
    await secondDevice(remote); // this device now holds a copy
    expect(live(getState().data.chunks).length).toBeGreaterThan(0);

    // The first device switches sync off: it sends tombstones one version higher.
    await remote.push(
      [...remote.rows.values()].map((r) => ({ collection: r.collection, id: r.id, version: r.version + 1, deleted: true, payload: { id: r.id, version: r.version + 1, createdAt: r.payload.createdAt, updatedAt: '2026-12-08T00:00:00.000Z', deletedAt: '2026-12-08T00:00:00.000Z' } })),
    );
    await syncNow(remote);
    expect(live(getState().data.documents)).toHaveLength(0);
    expect(live(getState().data.chunks)).toHaveLength(0);
  });

  it('deleting a synced document removes its text from the cloud too', async () => {
    const remote = new FakeRemote();
    const doc = importText('OS notes', TEXT);
    setDocumentCloud(doc.id, true);
    await syncNow(remote);
    deleteDocument(doc.id);
    await syncNow(remote);
    const rows = [...rowsOf(remote, 'documents'), ...rowsOf(remote, 'chunks')];
    expect(rows.length).toBeGreaterThan(1);
    for (const r of rows) {
      expect(r.deleted).toBe(true);
      expect(JSON.stringify(r.payload)).not.toMatch(/deadlock|OS notes/);
    }
  });

  it('refuses to sync past the 5 MB limit, with a plain explanation', () => {
    const big = (n: number) => `Chapter ${n}. ` + 'Process scheduling and memory paging. '.repeat(48_000); // ~1.8 MB each
    const a = importText('Book 1', big(1));
    const b = importText('Book 2', big(2));
    const c = importText('Book 3', big(3));
    setDocumentCloud(a.id, true);
    setDocumentCloud(b.id, true);
    expect(() => setDocumentCloud(c.id, true)).toThrow(CloudLimitError);
    expect(() => setDocumentCloud(c.id, true)).toThrow(/of your 5 MB/);
    expect(getState().data.documents[c.id]!.cloud).toBeFalsy();
    // Freeing space makes room again.
    setDocumentCloud(a.id, false);
    expect(() => setDocumentCloud(c.id, true)).not.toThrow();
  });

  it('never syncs labelled sample documents', async () => {
    const remote = new FakeRemote();
    const doc = importText('Sample', TEXT);
    getState().update('documents', doc.id, { demo: true });
    await syncNow(remote);
    expect(rowsOf(remote, 'documents')).toHaveLength(0);
  });
});
