/**
 * Asks the student before this device's data syncs with an account it doesn't belong to yet
 * (security review 2026-12-10). See ownerAllowsSync in services/sync.
 */
import { router } from 'expo-router';
import { useState } from 'react';
import { Button, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/Sheet';
import { signOut } from '@/services/auth';
import { adoptDeviceData, clearDeviceForAccount, useSyncGate } from '@/services/sync';

export function SyncGatePrompt() {
  const gate = useSyncGate((s) => s.gate);
  const [busy, setBusy] = useState(false);
  if (gate.kind === 'ok') return null;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong', 'error');
    } finally {
      setBusy(false);
    }
  };
  const leave = () =>
    run(async () => {
      await signOut();
      useSyncGate.setState({ gate: { kind: 'ok' } });
      toast('Signed out. Your study data stays on this device.');
    });

  return (
    <Sheet visible title={gate.kind === 'confirm_upload' ? 'Add this device’s work to your account?' : 'This device has another account’s data'} onClose={() => void leave()}>
      {gate.kind === 'confirm_upload' ? (
        <Stack>
          <T>
            You’re signed in as {gate.email}. This device has {gate.items} change{gate.items === 1 ? '' : 's'} that aren’t in any account yet. Add them to {gate.email}? Only do this if it is your own account.
          </T>
          <Button title={`Add to ${gate.email}`} loading={busy} onPress={() => void run(adoptDeviceData)} testID="sync-adopt" />
          <Button title="Not my account: sign out" variant="secondary" disabled={busy} onPress={() => void leave()} testID="sync-signout" />
        </Stack>
      ) : (
        <Stack>
          <T>
            You’re signed in as {gate.email}, but the study data on this device belongs to a different account, so syncing is paused. Nothing has been uploaded.
          </T>
          <Button title="Sign out and keep this device as it is" loading={busy} onPress={() => void leave()} testID="sync-signout" />
          <Button
            title={`Clear this device and use ${gate.email}`}
            variant="danger"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                if (!(await confirm('Clear this device?', 'Study data on this device that never reached its own account will be deleted. Data already in that account stays safe there.', 'Clear and continue', true))) return;
                await clearDeviceForAccount();
                router.replace('/onboarding');
              })
            }
            testID="sync-clear"
          />
        </Stack>
      )}
    </Sheet>
  );
}
