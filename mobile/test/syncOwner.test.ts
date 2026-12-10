import { getState } from '@/stores/db';
import { storage } from '@/storage/backend';
import { maskEmail, ownerAllowsSync, resetSyncState, useSyncGate } from '@/services/sync';
import { freshStore } from './helpers';

// Security review 2026-12-10: this device's data must never sync into an account it doesn't belong to.
beforeEach(async () => {
  await freshStore();
  resetSyncState();
  await storage.setMeta('syncCursor', '');
  useSyncGate.setState({ gate: { kind: 'ok' } });
});

describe('which account owns this device’s data', () => {
  it('ties an empty device to the first account silently', async () => {
    useSyncGate.setState({ gate: { kind: 'ok' } });
    await getState().resetAll();
    expect(await ownerAllowsSync('user-a', 'asha@example.test')).toBe(true);
    expect(await storage.getMeta('syncOwner')).toBe('user-a');
    expect(useSyncGate.getState().gate.kind).toBe('ok');
  });

  it('adds unsynced local work to the first account automatically', async () => {
    await getState().resetAll();
    getState().create('notes', { title: 'Mine', body: 'x', origin: 'manual' });
    expect(await ownerAllowsSync('user-b', 'bob@example.test')).toBe(true);
    expect(await storage.getMeta('syncOwner')).toBe('user-b');
    expect(useSyncGate.getState().gate.kind).toBe('ok');
  });

  it('asks first when the student chose to be asked', async () => {
    await getState().resetAll();
    getState().setSettings({ askBeforeAddingDeviceWork: true });
    getState().create('notes', { title: 'Mine', body: 'x', origin: 'manual' });
    expect(await ownerAllowsSync('user-b', 'bob@example.test')).toBe(false);
    expect(useSyncGate.getState().gate).toMatchObject({ kind: 'confirm_upload', items: 1, email: 'bo•••@example.test' });
    expect(await storage.getMeta('syncOwner')).toBeFalsy();
  });

  it('keeps an account that synced before this check existed', async () => {
    getState().create('notes', { title: 'Mine', body: 'x', origin: 'manual' });
    await storage.setMeta('syncCursor', '2026-12-09T10:00:00Z');
    expect(await ownerAllowsSync('user-a', 'asha@example.test')).toBe(true);
  });

  it('pauses sync when another account signs in', async () => {
    await storage.setMeta('syncOwner', 'user-a');
    expect(await ownerAllowsSync('user-b', 'bob@example.test')).toBe(false);
    expect(useSyncGate.getState().gate.kind).toBe('other_account');
    expect(await ownerAllowsSync('user-a', 'asha@example.test')).toBe(true);
    expect(useSyncGate.getState().gate.kind).toBe('ok');
  });

  it('signing out with data removed lets the next account start without a prompt', async () => {
    await storage.setMeta('syncOwner', 'user-a');
    await getState().resetAll();
    resetSyncState();
    expect(await ownerAllowsSync('user-b', 'bob@example.test')).toBe(true);
    expect(useSyncGate.getState().gate.kind).toBe('ok');
  });

  it('masks emails it shows', () => {
    expect(maskEmail('asha.k@college.edu')).toBe('as•••@college.edu');
    expect(maskEmail(undefined)).toBe('this account');
  });
});
