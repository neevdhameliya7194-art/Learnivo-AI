import { flushNow, live, getState, useDb } from '@/stores/db';
import { syncNow, resetSyncState, hasFreshOps } from '@/services/sync';
import { loadDemoData, clearDemoData, hasDemoData } from '@/data/demo';
import { FakeRemote, freshStore, restart } from './helpers';

beforeEach(async () => {
  await freshStore();
  resetSyncState();
});

describe('local store', () => {
  it('saves profile and settings when the app closes right after a change', async () => {
    const s = getState();
    s.setProfile({ name: 'Asha' });
    s.setSettings({ theme: 'light' });
    s.create('subjects', { name: 'DBMS', color: '#818CF8' });
    await flushNow(); // what the app does on pagehide/background, before the 150 ms save timer fires
    useDb.setState({ ready: false, profile: { ...s.profile, name: '' } });
    await getState().hydrate();
    const after = getState();
    expect(after.profile.name).toBe('Asha');
    expect(after.settings.theme).toBe('light');
    expect(live(after.data.subjects).map((x) => x.name)).toContain('DBMS');
  });

  it('persists records across an app restart', async () => {
    const s = getState();
    s.create('subjects', { name: 'Operating Systems', color: '#25E8C0' });
    s.create('tasks', { title: 'DBMS assignment', due: '2026-12-10', estMinutes: 45, priority: 3, done: false, kind: 'task' });
    await restart();
    const after = getState();
    expect(live(after.data.subjects).map((x) => x.name)).toEqual(['Operating Systems']);
    expect(live(after.data.tasks)[0]!.title).toBe('DBMS assignment');
    expect(after.profile.onboarded).toBe(true);
  });

  it('deletes with tombstones and bumps versions on edit', () => {
    const s = getState();
    const n = s.create('notes', { title: 'A', body: 'x', origin: 'manual' });
    const u = s.update('notes', n.id, { body: 'y' })!;
    expect(u.version).toBe(2);
    s.remove('notes', n.id);
    expect(getState().data.notes[n.id]!.deletedAt).toBeTruthy();
    expect(live(getState().data.notes)).toHaveLength(0);
    // one compacted outbox op for the record
    expect(getState().outbox.filter((o) => o.recordId === n.id)).toHaveLength(1);
  });

  it('never queues labelled sample content for cloud sync and can remove it', () => {
    loadDemoData();
    expect(hasDemoData()).toBe(true);
    expect(getState().outbox).toHaveLength(0);
    expect(live(getState().data.notes).every((n) => n.demo)).toBe(true);
    clearDemoData();
    expect(hasDemoData()).toBe(false);
  });

  it('attaches samples to the student’s own subjects and never deletes them', () => {
    const mine = getState().create('subjects', { name: 'Operating Systems', color: '#25E8C0' });
    loadDemoData();
    const os = live(getState().data.subjects).filter((x) => x.name === 'Operating Systems');
    expect(os).toHaveLength(1);
    expect(os[0]!.id).toBe(mine.id);
    clearDemoData();
    expect(getState().data.subjects[mine.id]).toBeTruthy();
    expect(getState().data.subjects[mine.id]!.deletedAt).toBeFalsy();
  });

  it('keeps a sample subject (as a normal one) when the student filed their own work under it', () => {
    loadDemoData();
    const dbms = live(getState().data.subjects).find((x) => x.name === 'DBMS')!;
    expect(dbms.demo).toBe(true);
    const note = getState().create('notes', { title: 'My 3NF notes', body: 'x', origin: 'manual', subjectId: dbms.id });
    clearDemoData();
    const kept = getState().data.subjects[dbms.id]!;
    expect(kept.deletedAt).toBeFalsy();
    expect(kept.demo).toBe(false);
    expect(getState().data.notes[note.id]!.subjectId).toBe(dbms.id);
    // The adopted subject is now queued for cloud sync with the note
    expect(getState().outbox.map((o) => o.recordId)).toEqual(expect.arrayContaining([dbms.id, note.id]));
  });
});

describe('sync engine', () => {
  it('pushes local work and pulls it on a second device', async () => {
    const remote = new FakeRemote();
    getState().create('notes', { title: 'Paging', body: 'pages and frames', origin: 'manual' });
    const r1 = await syncNow(remote);
    expect(r1.pushed).toBe(1);
    expect(getState().outbox).toHaveLength(0);

    // "Second device": wipe local and pull
    await freshStore();
    resetSyncState();
    const r2 = await syncNow(remote);
    expect(r2.pulled).toBe(1);
    expect(live(getState().data.notes)[0]!.title).toBe('Paging');
  });

  it('keeps pending edits through a failed push and retries later', async () => {
    const remote = new FakeRemote();
    remote.failNextPush = true;
    getState().create('tasks', { title: 'Lab record', estMinutes: 30, priority: 2, done: false, kind: 'task' });
    const r1 = await syncNow(remote);
    expect(r1.failed).toBe(1);
    expect(getState().outbox).toHaveLength(1);
    expect(getState().outbox[0]!.attempts).toBe(1);
    // Make the op due now and retry
    getState().setOutbox(getState().outbox.map((o) => ({ ...o, nextAttemptAt: new Date(0).toISOString() })));
    const r2 = await syncNow(remote);
    expect(r2.pushed).toBe(1);
    expect(getState().outbox).toHaveLength(0);
  });

  it('a record type the server refuses does not hold back the others', async () => {
    const remote = new FakeRemote();
    remote.rejectCollections.add('mocks');
    getState().create('tasks', { title: 'Lab record', estMinutes: 30, priority: 2, done: false, kind: 'task' });
    getState().create('mocks', { title: 'Mock', quizIds: [], questions: [], minutes: 10, negative: 0, startedAt: '2026-12-06T10:00:00Z', endsAt: '2026-12-06T10:10:00Z', answers: [], flagged: [], status: 'active' });
    const r = await syncNow(remote);
    expect(r.pushed).toBe(1);
    expect(r.failed).toBe(1);
    expect([...remote.rows.values()].map((x) => x.collection)).toEqual(['tasks']);
    // Only the refused record waits in the outbox; it goes through once the server accepts it.
    expect(getState().outbox.map((o) => o.collection)).toEqual(['mocks']);
    remote.rejectCollections.clear();
    getState().setOutbox(getState().outbox.map((o) => ({ ...o, nextAttemptAt: new Date(0).toISOString() })));
    expect((await syncNow(remote)).pushed).toBe(1);
  });

  it('keeps both versions when a note was edited on two devices (conflict copy)', async () => {
    const remote = new FakeRemote();
    const n = getState().create('notes', { title: 'Deadlocks', body: 'v1', origin: 'manual' });
    await syncNow(remote);
    remote.serverEdit('notes', n.id, { body: 'edited on laptop' });
    getState().update('notes', n.id, { body: 'edited on phone' });
    const r = await syncNow(remote);
    expect(r.conflicts).toBe(1);
    const notes = live(getState().data.notes);
    expect(notes).toHaveLength(2);
    expect(notes.find((x) => x.id === n.id)!.body).toBe('edited on phone');
    expect(notes.find((x) => x.id !== n.id)!.title).toMatch(/conflict copy/);
    // Our version was pushed with a higher version than the server's edit
    const serverRow = [...remote.rows.values()].find((x) => x.id === n.id)!;
    expect((serverRow.payload as unknown as { body: string }).body).toBe('edited on phone');
    expect(serverRow.version).toBeGreaterThan(2);
  });

  it('does not award the same XP twice after reconnecting', async () => {
    const remote = new FakeRemote();
    // Another device already earned today's mission bonus
    remote.serverInsert('xp', { id: 'other-device-xp', eventKey: 'mission:2026-12-05', kind: 'daily_mission', amount: 50, day: '2026-12-05', at: '2026-12-05T05:00:00.000Z', createdAt: '2026-12-05T05:00:00.000Z', updatedAt: '2026-12-05T05:00:00.000Z', version: 1 } as never);
    // This device earned it offline too
    getState().create('xp', { eventKey: 'mission:2026-12-05', kind: 'daily_mission', amount: 50, day: '2026-12-05', at: '2026-12-05T06:00:00.000Z' } as never);
    await syncNow(remote);
    const xp = live(getState().data.xp).filter((x) => x.eventKey === 'mission:2026-12-05');
    expect(xp).toHaveLength(1);
    expect([...remote.rows.values()].filter((x) => x.collection === 'xp')).toHaveLength(1);
  });

  it('re-pushing an XP event that already reached the server is not treated as a duplicate', async () => {
    const remote = new FakeRemote();
    const x = getState().create('xp', { eventKey: 'quiz:abc', kind: 'quiz', amount: 25, day: '2026-12-05', at: '2026-12-05T06:00:00.000Z' } as never);
    await remote.push([{ collection: 'xp', id: x.id, payload: x, version: 1, deleted: false }]);
    await syncNow(remote);
    expect(live(getState().data.xp).map((e) => e.id)).toContain(x.id);
  });
});

describe('auto sync trigger', () => {
  it('fires for new local changes but not for ops waiting on retry backoff', () => {
    const s = getState();
    s.create('notes', { title: 'Auto', body: 'x', origin: 'manual' });
    expect(hasFreshOps(getState().outbox)).toBe(true);
    const retrying = getState().outbox.map((o) => ({ ...o, attempts: 2 }));
    expect(hasFreshOps(retrying)).toBe(false);
    expect(hasFreshOps([])).toBe(false);
  });
});
