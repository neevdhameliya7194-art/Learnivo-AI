import { router } from 'expo-router';
import { BookOpen, Compass, Download, GraduationCap, MessageSquareWarning, Repeat, ShieldCheck, Sparkles, Target } from 'lucide-react-native';
import { Button, Card, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { Platform } from 'react-native';
import { useEffect, useState } from 'react';
import { UpdateBanner } from '@/components/UpdateBanner';
import { replayGuide, showEverything, useGuide } from '@/services/guide';
import { checkForUpdate, installedVersion, parseRelease, sizeLabel, startUpdate, useAppUpdate, type ReleaseInfo } from '@/services/appUpdate';
import { Logo } from '@/components/Logo';
import { AI_STATUS_LABEL, useAiStatus } from '@/hooks/useAiStatus';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const LOOP = [
  { icon: BookOpen, title: 'Learn', body: 'Ask the tutor or import your own chapter.' },
  { icon: Sparkles, title: 'Understand', body: 'Guided hints, worked steps, page citations.' },
  { icon: Target, title: 'Practise', body: 'Quizzes scored on your device, code mentor.' },
  { icon: Repeat, title: 'Revise', body: 'Spaced-repetition flashcards and a realistic planner.' },
  { icon: GraduationCap, title: 'Master', body: 'Knowledge DNA shows what’s solid and what’s next.' },
];

export default function About() {
  const { c } = useTheme();
  const status = useAiStatus();
  const showAll = useGuide((s) => s.showAll);
  return (
    <Screen title="Help & about" back>
      <Logo size={40} />
      <T variant="body" tone="muted">
        Learnivo AI is a free learning companion for school (Class 8–12), JEE, NEET and college students. Learn beyond limits.
      </T>
      <SectionHeader title="How it works" />
      <Stack gap={space.sm}>
        {LOOP.map((s) => (
          <Card key={s.title}>
            <Row>
              <s.icon size={20} color={c.accent} />
              <T variant="bodyStrong">{s.title}</T>
            </Row>
            <T variant="small" tone="muted">
              {s.body}
            </T>
          </Card>
        ))}
      </Stack>
      <SectionHeader title="Getting started" />
      <Card testID="about-guide">
        <Row>
          <Compass size={20} color={c.accent} />
          <T variant="bodyStrong" style={{ flex: 1 }}>
            New here, or want a refresher?
          </T>
        </Row>
        <T variant="small" tone="muted">
          The starting guide walks through asking a question, your study space, the key tool for you and the planner, in four short steps on Home.
        </T>
        <Row wrap>
          <Button
            title="Replay the starting guide"
            size="sm"
            variant="secondary"
            onPress={() => {
              replayGuide();
              router.navigate('/');
            }}
            testID="replay-guide"
          />
          {showAll ? null : <Button title="Show everything on Home" size="sm" variant="ghost" accessibilityHint="Shows your streak, level and daily missions now, and every tool in All tools" onPress={() => { showEverything(); router.navigate('/'); }} testID="about-show-all" />}
        </Row>
      </Card>
      <SectionHeader title="Good to know" />
      <Card>
        <T variant="small">• AI status right now: {AI_STATUS_LABEL[status]}.</T>
        <T variant="small">• AI can be wrong. Check important facts, formulas and code — answers are labelled with the service that produced them.</T>
        <T variant="small">• Anything marked “Offline extract (not AI)” was built by simple on-device rules from your own text.</T>
        <T variant="small">• Use Learnivo to learn, not to cheat: don’t use it during live or proctored exams, and write your assignments yourself.</T>
        <T variant="small">• Free fair-use limits apply to AI: each student gets a daily number of AI credits (most answers cost 1; a Visualizer explanation costs 3). Everything else is unlimited and works offline.</T>
      </Card>
      <Card onPress={() => router.push('/privacy')} label="Open privacy and data">
        <Row>
          <ShieldCheck size={20} color={c.accent} />
          <T variant="bodyStrong">Privacy, data & AI providers</T>
        </Row>
      </Card>
      <Card onPress={() => router.push('/feedback')} label="Open feedback" testID="about-feedback">
        <Row>
          <MessageSquareWarning size={20} color={c.accent} />
          <T variant="bodyStrong">Found a wrong answer or a bug? Tell the team</T>
        </Row>
        <T variant="small" tone="muted">
          You can also report an answer from the tutor itself, or a quiz question from its review.
        </T>
      </Card>
      <AppVersion />
      <T variant="caption" tone="faint">
        Version {installedVersion().version} · Icons by Lucide (ISC) · Fonts: Inter and Space Grotesk (SIL OFL).
      </T>
    </Screen>
  );
}

const STATUS_TEXT: Record<string, string> = {
  idle: '',
  checking: 'Checking…',
  current: 'You have the latest version.',
  available: '',
  error: 'Couldn’t check right now. Try again when you’re online.',
  unsupported: '',
};

/** Version and "Check for updates" (Android); the website updates itself (ADR-146). */
function AppVersion() {
  const status = useAppUpdate((s) => s.status);
  const latest = useAppUpdate((s) => s.release);
  const v = installedVersion();
  // Always say what the check found (the banner below has the buttons).
  const statusText =
    status === 'available' && latest ? `Learnivo ${latest.version} is ready to install.` : status === 'current' ? `You have the latest version (${latest?.version ?? v.version}).` : STATUS_TEXT[status];
  return (
    <>
      <SectionHeader title="App version" />
      <Card testID="app-version">
        <T variant="bodyStrong">
          Learnivo {v.version}
          {Platform.OS === 'android' ? ` (build ${v.versionCode})` : ''}
        </T>
        {Platform.OS === 'android' ? (
          <>
            <Button title="Check for updates" size="sm" variant="secondary" loading={status === 'checking'} onPress={() => void checkForUpdate()} testID="check-updates" style={{ alignSelf: 'flex-start' }} />
            {statusText ? (
              <T variant="small" tone={status === 'available' ? 'accent' : 'muted'} testID="update-status">
                {statusText}
              </T>
            ) : null}
          </>
        ) : (
          <>
            <T variant="small" tone="muted">
              The website updates itself. When a new version is ready you’ll see a Reload button.
            </T>
            <AndroidDownload />
          </>
        )}
      </Card>
      <UpdateBanner />
    </>
  );
}

/** Website: offers the Android app published with this site (/app-version.json, ADR-146). Hidden when there is none. */
function AndroidDownload() {
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ctrl = new AbortController();
    fetch('/app-version.json', { cache: 'no-store', signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((raw: unknown) => setRelease(raw ? parseRelease(raw, window.location.origin) : null))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, []);
  if (!release) return null;
  return (
    <>
      <Button title={`Get the Android app ${release.version}${release.sizeBytes ? ` (${sizeLabel(release.sizeBytes)})` : ''}`} icon={Download} size="sm" variant="secondary" onPress={() => void startUpdate(release)} testID="get-android" style={{ alignSelf: 'flex-start' }} />
      <T variant="caption" tone="faint">
        For 64-bit Android phones. Android asks once to allow installs from your browser. On the phone your material is kept separately; sign in on both to sync it.
      </T>
    </>
  );
}
