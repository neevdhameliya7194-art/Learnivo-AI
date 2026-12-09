/**
 * Shown instead of a screen that crashed while drawing. The student's saved work is untouched:
 * it lives in the local library, not in the screen. The root layout exports this as its
 * ErrorBoundary, so the theme provider may not be on screen: fixed dark colours are used.
 */
import { router, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Button, T } from '@/components/ui/core';
import { noteError } from '@/services/measure';
import { palettes } from '@/theme/tokens';

type Leave = '/' | '/feedback?kind=bug&area=crash';

export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    noteError();
  }, [error]);
  // The navigator is not on screen while this is: reload the page on the web, and on a phone
  // bring the app back first and only then move away from the screen that failed.
  const leave = (path: Leave) => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.assign(path);
    void retry()
      .then(() => router.replace(path))
      .catch(() => undefined);
  };
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palettes.dark.bg, padding: 24, gap: 12 }} testID="error-screen">
      <T variant="h2" style={{ color: palettes.dark.text, textAlign: 'center' }} accessibilityRole="header">
        Something went wrong on this screen
      </T>
      <T style={{ color: palettes.dark.textMuted, textAlign: 'center', maxWidth: 520 }}>Your saved notes, cards, quizzes and tasks are safe on this device. Try again, or go back to Home.</T>
      <T variant="caption" style={{ color: palettes.dark.textFaint, textAlign: 'center', maxWidth: 520 }} numberOfLines={3} testID="error-detail">
        {String(error?.message ?? error).slice(0, 200)}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        <Button title="Try again" onPress={() => void retry()} testID="error-retry" />
        <Button title="Go to Home" variant="secondary" onPress={() => leave('/')} testID="error-home" />
        <Button title="Report this problem" variant="ghost" onPress={() => leave('/feedback?kind=bug&area=crash')} testID="error-report" />
      </View>
    </View>
  );
}
