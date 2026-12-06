import { storage } from '@/storage/backend';
import { flushNow, getState } from '@/stores/db';
import { freshStore, restart } from './helpers';

// Review finding 2026-12-07: when an older save failed after a newer one had succeeded, the retry
// wrote the older version back over the newer one.
beforeEach(async () => {
  await freshStore();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

const newNote = () => getState().create('notes', { title: 'v1', body: 'first draft', subjectId: null, topicName: null, origin: 'manual', provider: null, source: null });

describe('local save queue', () => {
  it('a failed older save never overwrites newer work', async () => {
    const n = newNote();
    let failFirst: (e: Error) => void = () => undefined;
    jest.spyOn(storage, 'putMany').mockImplementationOnce(() => new Promise<void>((_, reject) => (failFirst = reject)));
    const first = flushNow(); // v1 is in flight (will fail)
    getState().update('notes', n.id, { title: 'v2', body: 'second draft' });
    const second = flushNow(); // v2 is saved by the real storage
    failFirst(new Error('disk busy'));
    await first;
    await second;
    await flushNow(); // any retry happens here
    await restart();
    expect(getState().data.notes[n.id]).toMatchObject({ title: 'v2', body: 'second draft' });
  });

  it('a failed newest save is retried, so nothing is lost', async () => {
    const n = newNote();
    await flushNow();
    jest.spyOn(storage, 'putMany').mockRejectedValueOnce(new Error('disk busy'));
    getState().update('notes', n.id, { title: 'v2' });
    await flushNow(); // fails, change is put back
    await flushNow(); // retried with the real storage
    await restart();
    expect(getState().data.notes[n.id]!.title).toBe('v2');
  });

  it('a failed delete is retried, and other records are untouched', async () => {
    const a = newNote();
    const b = newNote();
    await flushNow();
    // Deleting saves a tombstone (so the deletion can sync); make that save fail once.
    jest.spyOn(storage, 'putMany').mockRejectedValueOnce(new Error('disk busy'));
    getState().remove('notes', a.id);
    await flushNow();
    await flushNow();
    await restart();
    expect(getState().data.notes[a.id]!.deletedAt).toBeTruthy();
    expect(getState().data.notes[b.id]).toMatchObject({ title: 'v1', deletedAt: null });
  });
});
