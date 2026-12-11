import { Download, RefreshCw, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Button, Card, Row, Stack, T } from '@/components/ui/core';
import { FadeIn } from '@/components/ui/motion';
import { cancelInstall, checkForUpdate, cleanOldDownloads, installUpdate, sizeLabel, startUpdate, useAppUpdate, type ReleaseInfo } from '@/services/appUpdate';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Home banner: a newer app version is ready (ADR-146). Shows nothing otherwise. */
export function UpdateBanner() {
  const { c } = useTheme();
  const { status, release, dismissed, webReady } = useAppUpdate();
  const install = useAppUpdate((s) => s.install);
  useEffect(() => {
    if (Platform.OS === 'android' && !__DEV__) {
      void cleanOldDownloads();
      void checkForUpdate({ quiet: true });
    }
  }, []);

  if (Platform.OS === 'web') {
    if (!webReady) return null;
    return (
      <FadeIn offset={8}>
        <Card accent testID="update-banner">
          <Row>
            <RefreshCw size={20} color={c.accent} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              A new version of Learnivo is ready
            </T>
            <Button title="Reload" size="sm" onPress={() => window.location.reload()} testID="update-reload" />
          </Row>
        </Card>
      </FadeIn>
    );
  }

  if (status !== 'available' || !release) return null;
  const busy = install.versionCode === release.versionCode && install.phase !== 'idle';
  if (dismissed === release.versionCode && !busy) return null;
  return (
    <FadeIn offset={8}>
      <Card accent testID="update-banner">
        <Stack gap={space.sm}>
          <Row style={{ alignItems: 'flex-start' }}>
            <Download size={20} color={c.accent} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Update available: version {release.version}</T>
              {release.notes.length ? (
                <T variant="small" tone="muted">
                  {release.notes.slice(0, 3).join(' · ')}
                </T>
              ) : null}
            </View>
            {busy ? null : (
            <Pressable
              onPress={() => useAppUpdate.setState({ dismissed: release.versionCode })}
              accessibilityRole="button"
              accessibilityLabel="Not now"
              hitSlop={12}
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginRight: -10 }}
            >
              <X size={18} color={c.textMuted} />
            </Pressable>
            )}
          </Row>
          <InstallControls release={release} />
        </Stack>
      </Card>
    </FadeIn>
  );
}

/** Download progress, then Android's install screen (ADR-146). Shared by the Home banner and About. */
export function InstallControls({ release }: { release: ReleaseInfo }) {
  const { c } = useTheme();
  const install = useAppUpdate((s) => s.install);
  const mine = install.versionCode === release.versionCode ? install : null;
  const phase = mine?.phase ?? 'idle';
  const size = release.sizeBytes ? ` (${sizeLabel(release.sizeBytes)})` : '';
  if (phase === 'downloading' || phase === 'verifying') {
    const pct = Math.round((mine?.progress ?? 0) * 100);
    return (
      <Stack gap={space.xs}>
        <Row>
          <T variant="small" style={{ flex: 1 }} testID="update-progress-text">
            {phase === 'verifying' ? 'Checking the download…' : `Downloading… ${pct}%`}
          </T>
          {phase === 'downloading' ? <Button title="Cancel" size="sm" variant="ghost" onPress={() => void cancelInstall()} testID="update-cancel" /> : null}
        </Row>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Update download"
          accessibilityValue={{ min: 0, max: 100, now: pct }}
          style={{ height: 8, borderRadius: 4, backgroundColor: c.border, overflow: 'hidden' }}
        >
          <View style={{ width: `${phase === 'verifying' ? 100 : pct}%`, height: '100%', borderRadius: 4, backgroundColor: c.accent }} />
        </View>
      </Stack>
    );
  }
  const ready = phase === 'ready' || phase === 'installing';
  return (
    <Stack gap={space.xs}>
      <Button
        title={ready ? 'Install update' : `Update now${size}`}
        icon={ready ? RefreshCw : Download}
        loading={phase === 'installing'}
        onPress={() => void installUpdate(release)}
        testID="update-download"
      />
      {phase === 'failed' && mine?.error ? (
        <>
          <T variant="small" tone="danger" testID="update-error">
            {mine.error}
          </T>
          <Button title="Download in browser instead" size="sm" variant="ghost" onPress={() => void startUpdate(release)} testID="update-browser" style={{ alignSelf: 'flex-start' }} />
        </>
      ) : null}
      <T variant="caption" tone="faint">
        {ready
          ? 'Tap Install on Android’s screen. Your notes, cards and progress stay.'
          : 'Downloads inside the app, then Android asks you to tap Install. The first time, allow installs from Learnivo. Your notes, cards and progress stay.'}
      </T>
    </Stack>
  );
}
