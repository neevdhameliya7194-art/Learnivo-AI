// Import each weight on its own: the package index pulls in all 18 Inter files (~6 MB on web).
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastHost } from '@/components/ui/feedback';
import { T } from '@/components/ui/core';
import { initAuth, useAuth } from '@/services/auth';
import { startMeasure } from '@/services/measure';
import { setupPwa } from '@/services/pwa';
import { startAutoSync, syncNow } from '@/services/sync';
import { SyncGatePrompt } from '@/components/SyncGatePrompt';
import { flushNow, useDb } from '@/stores/db';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { palettes } from '@/theme/tokens';
import { applyWebStyles } from '@/theme/webStyles';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, SpaceGrotesk_600SemiBold, SpaceGrotesk_700Bold });
  const ready = useDb((s) => s.ready);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    // Website: Ctrl+K (⌘K), or "/" outside a text field, opens Search everything (ADR-148); "?" lists shortcuts.
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        const typing = !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
        if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey)) {
          e.preventDefault();
          router.push('/search');
        } else if (e.key === '?' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
          // '?' lists every shortcut (ADR-171).
          e.preventDefault();
          router.push('/shortcuts');
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, []);

  useEffect(() => {
    setupPwa();
    useDb
      .getState()
      .hydrate()
      .catch((e: unknown) => setDbError(e instanceof Error ? e.message : String(e)));
    void initAuth().catch(() => undefined);
    // Persist pending writes when the app goes to background.
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') void flushNow();
      else if (useAuth.getState().session) void syncNow().catch(() => undefined);
    });
    // Mobile browsers often skip beforeunload when a tab is closed; pagehide is reliable.
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => void flushNow());
      window.addEventListener('pagehide', () => void flushNow());
    }
    return () => sub.remove();
  }, []);

  // Sync after sign-in, a few seconds after local changes, once a minute while visible,
  // and when connectivity returns (web).
  const session = useAuth((s) => s.session);
  useEffect(() => {
    if (!ready || !session) return;
    void syncNow().catch(() => undefined);
    void startMeasure().catch(() => undefined); // only if this account switched sharing on

    const isWeb = Platform.OS === 'web' && typeof window !== 'undefined';
    const stopAuto = startAutoSync({
      isVisible: () => (isWeb ? document.visibilityState === 'visible' : AppState.currentState === 'active'),
    });
    if (!isWeb) return stopAuto;
    const on = () => void syncNow().catch(() => undefined);
    window.addEventListener('online', on);
    return () => {
      stopAuto();
      window.removeEventListener('online', on);
    };
  }, [ready, session]);

  const loaded = (fontsLoaded || !!fontError) && ready;
  useEffect(() => {
    if (loaded || dbError) void SplashScreen.hideAsync().catch(() => undefined);
  }, [loaded, dbError]);

  if (dbError) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palettes.dark.bg, padding: 24 }}>
        <T variant="h2" style={{ color: palettes.dark.text }}>Couldn’t open your local library</T>
        <T style={{ color: palettes.dark.textMuted, marginTop: 8, textAlign: 'center' }}>{dbError}. If you are in a private browser window, local storage may be blocked.</T>
      </View>
    );
  }
  if (!loaded) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: palettes.dark.bg }}>
        <ActivityIndicator color={palettes.dark.accent} accessibilityLabel="Loading Learnivo" />
      </View>
    );
  }
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <Shell />
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Shown instead of a screen that crashed while drawing (expo-router reads this export).
export { ErrorScreen as ErrorBoundary } from '@/components/ErrorScreen';

function Shell() {
  const { c, scheme, reducedMotion } = useTheme();
  useEffect(() => applyWebStyles(c, scheme, reducedMotion), [c, scheme, reducedMotion]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: reducedMotion ? 'none' : 'slide_from_right', animationDuration: 280, fullScreenGestureEnabled: true }} />
      <ToastHost />
      <SyncGatePrompt />
    </View>
  );
}
