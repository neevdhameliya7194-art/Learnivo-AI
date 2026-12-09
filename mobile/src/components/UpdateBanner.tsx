import { Download, RefreshCw, X } from 'lucide-react-native';
import { useEffect } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Button, Card, Row, Stack, T } from '@/components/ui/core';
import { FadeIn } from '@/components/ui/motion';
import { checkForUpdate, sizeLabel, startUpdate, useAppUpdate } from '@/services/appUpdate';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Home banner: a newer app version is ready (ADR-146). Shows nothing otherwise. */
export function UpdateBanner() {
  const { c } = useTheme();
  const { status, release, dismissed, webReady } = useAppUpdate();
  useEffect(() => {
    if (Platform.OS === 'android' && !__DEV__) void checkForUpdate({ quiet: true });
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

  if (status !== 'available' || !release || dismissed === release.versionCode) return null;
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
            <Pressable
              onPress={() => useAppUpdate.setState({ dismissed: release.versionCode })}
              accessibilityRole="button"
              accessibilityLabel="Not now"
              hitSlop={12}
              style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginRight: -10 }}
            >
              <X size={18} color={c.textMuted} />
            </Pressable>
          </Row>
          <Button title={`Download update${release.sizeBytes ? ` (${sizeLabel(release.sizeBytes)})` : ''}`} icon={Download} onPress={() => void startUpdate(release)} testID="update-download" />
          <T variant="caption" tone="faint">
            Your notes, cards and progress stay. Android asks once to allow installs from your browser.
          </T>
        </Stack>
      </Card>
    </FadeIn>
  );
}
