import { Platform, Alert, View, StyleSheet, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { Sparkles } from 'lucide-react-native';
import { useEffect } from 'react';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, SIDEBAR_BREAKPOINT, space } from '@/theme/tokens';
import { T } from './core';
import { FadeIn } from './motion';

interface ToastState {
  message: string | null;
  tone: 'info' | 'success' | 'error';
  show: (message: string, tone?: 'info' | 'success' | 'error') => void;
  hide: () => void;
}

export const useToast = create<ToastState>((set) => ({
  message: null,
  tone: 'info',
  show: (message, tone = 'info') => set({ message, tone }),
  hide: () => set({ message: null }),
}));

export function toast(message: string, tone: 'info' | 'success' | 'error' = 'info') {
  useToast.getState().show(message, tone);
}

/** Gentle XP celebration (no pressure mechanics). */
export function xpToast(amount: number, label = '') {
  if (amount > 0) toast(`+${amount} XP${label ? ` · ${label}` : ''}`, 'success');
}

export function ToastHost() {
  const { c } = useTheme();
  const { message, tone, hide } = useToast();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Near the thumb and clear of the screen title: just above the bottom tab bar on phones.
  const bottom = (width >= SIDEBAR_BREAKPOINT ? space.xl : 76) + insets.bottom;
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, 2800);
    return () => clearTimeout(t);
  }, [message, hide]);
  if (!message) return null;
  const color = tone === 'error' ? c.danger : tone === 'success' ? c.accent : c.text;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom }]}>
      {/* Keyed by the message, so each new toast drops in afresh. */}
      <FadeIn key={message} offset={16} duration={260}>
        <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { backgroundColor: c.card, borderColor: color }]}>
          {tone === 'success' ? <Sparkles size={16} color={color} /> : null}
          <T variant="smallStrong" style={{ color }}>
            {message}
          </T>
        </View>
      </FadeIn>
    </View>
  );
}

/** Cross-platform confirm dialog. */
export function confirm(title: string, message: string, confirmLabel = 'OK', destructive = false): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' ? window.confirm(`${title}\n\n${message}`) : false);
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ]);
  });
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 1000 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.pill, borderWidth: 1, maxWidth: 520, marginHorizontal: space.lg, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
});
