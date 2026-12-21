import { router } from 'expo-router';
import { Download, RefreshCw, ShieldCheck, Trash2, UserX } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import type { UsageStatus } from '@learnivo/shared';
import { Badge, Button, Card, ProgressBar, Row, Screen, SectionHeader, Skeleton, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { ApiError, deleteCloudAccount, getUsage } from '@/services/api';
import { signOut, useAuth } from '@/services/auth';
import { cloudConfigured } from '@/services/config';
import { disableLongReader, enableLongReader, longReaderAllowed, LONG_READER_DISCLOSURE } from '@/services/longReader';
import { deleteMyUsage, measureOn, myUsage, setMeasure, usageSentence, type UsageDay } from '@/services/measure';
import { resetSyncState } from '@/services/sync';
import { getState, live, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { COLLECTIONS, type Base } from '@/types/models';
import { exportTextFile } from '@/utils/exportFile';
import { shortDate } from '@/utils/format';

export default function Privacy() {
  const { c } = useTheme();
  const session = useAuth((s) => s.session);
  const [usage, setUsage] = useState<UsageStatus | null>(null);
  const [usageError, setUsageError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const sharing = useDb((s) => measureOn(s.settings, session?.user.id ?? null));
  const [shared, setShared] = useState<UsageDay[] | null>(null);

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

  const toggleSharing = async (on: boolean) => {
    setBusy('measure');
    try {
      await setMeasure(on);
      setShared(null);
      toast(on ? 'Sharing is on. Thank you — you can switch it off at any time.' : 'Sharing is off and what you shared was deleted.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not change the setting.', 'error');
    } finally {
      setBusy(null);
    }
  };
  const showShared = async () => {
    setBusy('shared');
    try {
      setShared(await myUsage());
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not load what you shared.', 'error');
    } finally {
      setBusy(null);
    }
  };
  const deleteShared = async () => {
    if (!(await confirm('Delete the usage numbers you shared?', 'Every day you shared will be removed from Learnivo’s server. Your study data is not affected.', 'Delete', true))) return;
    setBusy('unshare');
    try {
      await deleteMyUsage();
      setShared([]);
      toast('Deleted', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete.', 'error');
    } finally {
      setBusy(null);
    }
  };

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
            <T variant="small">• Feedback you send goes to Learnivo’s team with whatever you chose to attach. They do not see your name or email, and you can delete a message at any time.</T>
            <T variant="small">• Usage numbers are shared only if you switch that on below. It is off unless you choose it.</T>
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
              <T variant="bodyStrong">Free AI credits today</T>
              <T variant="smallStrong" tone="accent">
                {usage.remainingToday} of {usage.dailyLimit} left
              </T>
            </Row>
            <ProgressBar value={usage.dailyLimit ? usage.usedToday / usage.dailyLimit : 0} label="AI credits used today" color={usage.remainingToday ? c.accent : c.danger} />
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

      <SectionHeader title="Long documents" />
      <LongReaderCard />

      <SectionHeader title="Help improve Learnivo" />
      <Card testID="measure-card">
        <Stack>
          <Row>
            <Stack gap={2} style={{ flex: 1 }}>
              <T variant="bodyStrong">Share basic usage numbers</T>
              <T variant="small" tone="muted" testID="measure-state">
                {!cloudConfigured() ? 'Not available in this copy of the app.' : !session ? 'Off. Sign in to choose this.' : sharing ? 'On for this account on this device.' : 'Off.'}
              </T>
            </Stack>
            <Toggle label="Share basic usage numbers" value={sharing} disabled={!session || !cloudConfigured() || busy === 'measure'} onValueChange={(on) => void toggleSharing(on)} testID="measure-toggle" />
          </Row>
          <T variant="small" tone="muted">
            When this is on, Learnivo keeps one line per day for your account: how many learning activities you finished, the minutes you studied, which kinds of tool you used (for example “quiz” or “flashcard review”), how many times an error screen appeared, and whether you used the website or the Android app. It never includes what you studied, your notes, questions, answers or scores. The team sees totals for all students together, and only when at least five students are sharing. Switching it off deletes every line you shared.
          </T>
          {session && cloudConfigured() ? (
            <Row wrap>
              <Button title="See what I have shared" size="sm" variant="secondary" loading={busy === 'shared'} onPress={() => void showShared()} testID="measure-show" />
              <Button title="Delete what I shared" size="sm" variant="ghost" loading={busy === 'unshare'} onPress={() => void deleteShared()} testID="measure-delete" />
            </Row>
          ) : null}
          {shared ? (
            shared.length ? (
              <View style={{ gap: 2 }} testID="measure-list">
                {shared.slice(0, 30).map((d) => (
                  <T key={d.day} variant="caption" tone="muted" testID="measure-row">
                    {shortDate(d.day)}: {usageSentence(d)}
                  </T>
                ))}
                {shared.length > 30 ? (
                  <T variant="caption" tone="faint">
                    …and {shared.length - 30} earlier days.
                  </T>
                ) : null}
              </View>
            ) : (
              <T variant="caption" tone="muted" testID="measure-none">
                Nothing is stored for your account.
              </T>
            )
          ) : null}
        </Stack>
      </Card>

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

/** Opt-in switch for the long-document reader (Google Gemini). Off by default. */
function LongReaderCard() {
  const on = useDb((st) => st.settings.geminiForDocs === true);
  return (
    <Card testID="long-reader-card">
      <Stack>
        <Row>
          <Stack gap={2} style={{ flex: 1 }}>
            <T variant="bodyStrong">Read whole documents with Google Gemini</T>
            <T variant="small" tone="muted" testID="long-reader-state">
              {!longReaderAllowed() ? 'Not available for Class 8–12: Google’s free tier is for people aged 18 and over.' : on ? 'On. Long PDFs and pasted text are read in full.' : 'Off. Learnivo reads about 8–10 pages per request.'}
            </T>
          </Stack>
          {longReaderAllowed() ? (
          <Toggle
            label="Read whole documents with Google Gemini"
            value={on}
            onValueChange={(v) => {
              if (v) void enableLongReader();
              else disableLongReader();
            }}
            testID="long-reader-toggle"
          />
          ) : null}
        </Row>
        <T variant="small" tone="muted">
          {LONG_READER_DISCLOSURE}
        </T>
      </Stack>
    </Card>
  );
}
