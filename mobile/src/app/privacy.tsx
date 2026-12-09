import { router } from 'expo-router';
import { Download, RefreshCw, ShieldCheck, Trash2, UserX } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import type { UsageStatus } from '@learnivo/shared';
import { Badge, Button, Card, ProgressBar, Row, Screen, SectionHeader, Skeleton, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { ApiError, deleteCloudAccount, getUsage } from '@/services/api';
import { signOut, useAuth } from '@/services/auth';
import { resetSyncState } from '@/services/sync';
import { getState, live } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { COLLECTIONS, type Base } from '@/types/models';
import { exportTextFile } from '@/utils/exportFile';

export default function Privacy() {
  const { c } = useTheme();
  const session = useAuth((s) => s.session);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setUsageError(null);
    try {
      setUsage(await getUsage());
    } catch (e) {
      setUsage(null);
      setUsageError(e instanceof ApiError ? e.message : 'Could not load AI status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Fetching on mount is intended here (status shown with a skeleton while loading).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    getState().setSettings({ aiDisclosureSeen: true });
  }, [load]);

  const exportAll = async () => {
    setBusy('export');
    try {
      const s = getState();
      const data: Record<string, unknown[]> = {};
      for (const col of COLLECTIONS) data[col] = live(s.data[col] as Record<string, Base>);
      const payload = { app: 'Learnivo AI', exportedAt: new Date().toISOString(), format: 1, profile: s.profile, settings: { ...s.settings, guestId: undefined }, data };
      await exportTextFile(`learnivo-export-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), 'application/json');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen title="Privacy & data" subtitle="What happens to your data, in plain words" back>
      <Card>
        <Row style={{ alignItems: 'flex-start' }}>
          <ShieldCheck size={20} color={c.accent} />
          <Stack style={{ flex: 1 }}>
            <T variant="small">• Your library (notes, cards, quizzes, tasks, progress) is stored on this device. If you sign in, it is also synced to your private Learnivo account.</T>
            <T variant="small">• Imported documents stay on this device, except a PDF’s file being read once by the Learnivo server to extract its text (not stored). If you switch on “Keep on my other devices” for a document, its text (not the file) is kept in your private cloud copy, up to 5 MB; switching it off or deleting the document removes that text from the cloud.</T>
            <T variant="small">• When you use AI, your question (plus selected document passages, recent chat and any memory you enabled) is sent to one AI provider listed below. Learnivo logs only usage counts and timings, not your text.</T>
            <T variant="small">• Search by meaning is off unless you set it up for a document. Setting it up sends that document’s text once to Learnivo’s server, which turns it into numbers and keeps nothing; the numbers stay on this device. While it is on, each question you ask about that document is sent the same way.</T>
            <T variant="small">• In study groups, what you post or share is seen by that group’s members under the name you chose. If someone reports it, the group owner and Learnivo’s moderators can see the reported part. Moderators never see your email. If you appeal a suspension, the moderators read what you wrote and it is kept with your account until you delete it.</T>
            <T variant="small">• Code you write for practice problems runs only on this device.</T>
            <T variant="small">• No ads, no tracking, no selling data. Learnivo is free for students.</T>
          </Stack>
        </Row>
      </Card>

      <SectionHeader title="AI services & today’s allowance" action="Refresh" onAction={() => void load()} />
      {loading ? (
        <Stack>
          <Skeleton height={60} />
          <Skeleton height={60} />
        </Stack>
      ) : usage ? (
        <Stack>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="bodyStrong">Free AI requests today</T>
              <T variant="smallStrong" tone="accent">
                {usage.remainingToday} of {usage.dailyLimit} left
              </T>
            </Row>
            <ProgressBar value={usage.dailyLimit ? usage.usedToday / usage.dailyLimit : 0} label="AI requests used today" color={usage.remainingToday ? c.accent : c.danger} />
            <T variant="caption" tone="faint">
              Resets {new Date(usage.resetsAt).toLocaleString('en-IN', { hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' })}. Fair-use limits keep Learnivo free for everyone; flashcards, quizzes, planner and offline tools are unlimited.
            </T>
          </Card>
          {usage.providers.map((p) => (
            <Card key={p.id}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong">{p.name}</T>
                <Badge label={p.enabled ? 'In use' : p.configured ? 'Disabled' : 'Not connected'} tone={p.enabled ? 'accent' : 'muted'} />
              </Row>
              {p.note ? (
                <T variant="small" tone="muted">
                  {p.note}
                </T>
              ) : null}
            </Card>
          ))}
        </Stack>
      ) : (
        <Card>
          <T variant="small" tone="warning">
            {usageError ?? 'AI status unavailable.'}
          </T>
          <T variant="caption" tone="faint">
            Offline tools keep working. AI provider details appear when the Learnivo server is reachable.
          </T>
          <Button title="Try again" icon={RefreshCw} size="sm" variant="secondary" onPress={() => void load()} />
        </Card>
      )}

      <SectionHeader title="Your data" />
      <Stack>
        <Button title="Export all my data (JSON)" icon={Download} variant="secondary" loading={busy === 'export'} onPress={() => void exportAll()} />
        <Button title="Manage AI memory" variant="secondary" onPress={() => router.push('/memory')} />
        <Button
          title="Delete all data on this device"
          icon={Trash2}
          variant="danger"
          loading={busy === 'local'}
          onPress={async () => {
            if (!(await confirm('Delete everything on this device?', session ? 'All local notes, cards, quizzes, documents and progress will be erased and you will be signed out. Data already synced stays in your account.' : 'All notes, cards, quizzes, documents and progress on this device will be permanently erased. This cannot be undone.', 'Delete', true))) return;
            setBusy('local');
            if (session) await signOut();
            await getState().resetAll();
            resetSyncState();
            setBusy(null);
            router.replace('/onboarding');
          }}
        />
        {session ? (
          <Button
            title="Delete my Learnivo account"
            icon={UserX}
            variant="danger"
            loading={busy === 'cloud'}
            onPress={async () => {
              if (!(await confirm('Delete your account permanently?', 'Your cloud account and all synced data will be deleted from Learnivo’s servers, and this device will be cleared. This cannot be undone. Copies an AI provider kept under its own retention policy can’t be recalled by Learnivo.', 'Delete account', true))) return;
              setBusy('cloud');
              try {
                await deleteCloudAccount();
                await signOut();
                await getState().resetAll();
                resetSyncState();
                router.replace('/onboarding');
                toast('Account deleted');
              } catch (e) {
                toast(e instanceof Error ? `Could not delete account: ${e.message}` : 'Could not delete account', 'error');
              } finally {
                setBusy(null);
              }
            }}
          />
        ) : null}
      </Stack>
      <T variant="caption" tone="faint">
        Draft policy — Learnivo is in development. See docs/PRIVACY.md in the project for details.
      </T>
    </Screen>
  );
}
