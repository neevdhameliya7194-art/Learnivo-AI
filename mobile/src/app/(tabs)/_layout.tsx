import { Redirect, router, usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { BookOpen, CalendarCheck, Home, LayoutGrid, MessageSquareText, UserRound, type LucideIcon } from 'lucide-react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, useWindowDimensions, type PressableProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/Logo';
import { T } from '@/components/ui/core';
import { useKeyboard } from '@/components/ui/keyboard';
import { CSS_EASE_OUT, EASE_OUT, haptic, NATIVE_DRIVER, WEB } from '@/components/ui/motion';
import { DOCK_HEIGHT, dockBottom } from '@/hooks/useDockSpace';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, SIDEBAR_BREAKPOINT, space } from '@/theme/tokens';

const TABS: { name: string; href: '/' | '/tutor' | '/study' | '/planner' | '/profile'; label: string; icon: LucideIcon }[] = [
  { name: 'index', href: '/', label: 'Home', icon: Home },
  { name: 'tutor', href: '/tutor', label: 'AI Tutor', icon: MessageSquareText },
  { name: 'study', href: '/study', label: 'Study', icon: BookOpen },
  { name: 'planner', href: '/planner', label: 'Planner', icon: CalendarCheck },
  { name: 'profile', href: '/profile', label: 'Profile', icon: UserRound },
];

export default function TabsLayout() {
  const onboarded = useDb((s) => s.profile.onboarded);
  const { width } = useWindowDimensions();
  const { c, scheme, reducedMotion } = useTheme();
  const insets = useSafeAreaInsets();
  const wide = width >= SIDEBAR_BREAKPOINT;
  const web = Platform.OS === 'web';
  // On phones the dock blurs the screen behind it (Android needs to know which view to blur).
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  // Switching tabs: the new screen settles in with a quick fade and a small rise.
  const path = usePathname();
  const [enter] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion) return;
    enter.setValue(0);
    const a = Animated.spring(enter, { toValue: 1, useNativeDriver: NATIVE_DRIVER, damping: 24, stiffness: 260, mass: 0.8 });
    a.start();
    return () => a.stop();
  }, [path, reducedMotion, enter]);
  // One highlight glides between the dock's tabs (see DockGlide).
  const active = Math.max(0, TABS.findIndex((t) => (t.href === '/' ? path === '/' : path.startsWith(t.href))));
  const [dockWidth, setDockWidth] = useState(0);
  const slot = dockWidth > 0 ? (dockWidth - 8) / TABS.length : 0;
  // The bottom bar steps aside while typing so the keyboard never covers the text box (it stays
  // mounted: the tab routes are declared by its triggers).
  const typing = useKeyboard() !== null;

  if (!onboarded) return <Redirect href="/onboarding" />;

  // Only the five tabs live inside the tablist (screen readers announce "tab 2 of 5");
  // the sidebar's logo and "All tools" button sit beside it.
  const tabs = (
    <TabList
      accessibilityRole="tablist"
      aria-label="Main sections"
      // Styles go on TabList itself: its defaults (row layout) come first and ours override them.
      // The tabs float in a frosted-glass dock above the content: the web blurs with CSS; phones
      // draw a native blur layer of the same shape just underneath (below). The tab list must stay
      // a direct child of <Tabs>, which only finds its tabs there.
      onLayout={wide ? undefined : (e) => setDockWidth(e.nativeEvent.layout.width)}
      style={wide ? styles.sideTabs : [styles.dock, { backgroundColor: web ? c.dock : 'transparent', borderColor: c.glassBorder, bottom: dockBottom(insets.bottom) }, web ? (GLASS_BLUR as object) : { boxShadow: 'none' }, typing && { display: 'none' }]}>
      {!wide && slot > 0 ? (
        // Not a tab trigger, so <Tabs> ignores it; it sits under the buttons.
        <DockGlide active={active} slot={slot} />
      ) : null}
      {TABS.map((t, i) => (
        <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
          <TabButton icon={t.icon} label={t.label} wide={wide} index={i} />
        </TabTrigger>
      ))}
    </TabList>
  );

  return (
    <Tabs style={{ flex: 1, flexDirection: wide ? 'row' : 'column', backgroundColor: c.bg }}>
      {wide ? (
        <View style={[styles.sidebar, { backgroundColor: c.tabBar, borderRightColor: c.border, paddingTop: insets.top + space.xl }]}>
          <View style={{ paddingHorizontal: space.md, paddingBottom: space.xl }}>
            <Logo size={30} />
          </View>
          {tabs}
          <Pressable accessibilityRole="button" onPress={() => router.push('/tools')} style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [styles.sideItem, (pressed || hovered) && { backgroundColor: c.cardAlt }]}>
            <LayoutGrid size={20} color={c.textMuted} />
            <T variant="bodyStrong" tone="muted">
              All tools
            </T>
          </Pressable>
        </View>
      ) : null}
      <Animated.View style={{ flex: 1, opacity: enter.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
        <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
          <TabSlot style={{ flex: 1 }} />
        </BlurTargetView>
      </Animated.View>
      {wide || web ? null : (
        <View pointerEvents="none" style={[styles.dock, { borderColor: 'transparent', bottom: dockBottom(insets.bottom), overflow: 'hidden' }, typing && { display: 'none' }]}>
          {/* Real blur of the screen behind (Android 12+ and iPhone); older Android shows the tint only. */}
          <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={70} tint={scheme === 'dark' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: scheme === 'dark' ? 'rgba(15,26,48,0.62)' : 'rgba(255,255,255,0.66)' }]} />
        </View>
      )}
      {wide ? (
        // <Tabs> only registers tabs from a tab list that is its direct child; the sidebar's list sits
        // inside the sidebar, so this hidden list declares the five routes for it.
        <TabList style={{ display: 'none' }}>
          {TABS.map((t) => (
            <TabTrigger key={t.name} name={t.name} href={t.href} />
          ))}
        </TabList>
      ) : (
        tabs
      )}
    </Tabs>
  );
}

/**
 * The dock's highlight. It starts moving the moment a finger touches a tab, before the new screen is
 * drawn, so drawing never delays it: on phones it runs on the native animation thread, on the website
 * as a CSS transition run by the browser. Only this small component re-renders on a touch.
 */
const pressListeners = new Set<(p: { to: number; from: number } | null) => void>();
let pressReset: ReturnType<typeof setTimeout> | null = null;
/** The tab open now (kept by DockGlide), so a touch knows where it started. */
let openTab = 0;
function announcePress(p: { to: number; from: number } | null) {
  if (pressReset) clearTimeout(pressReset);
  pressReset = null;
  pressListeners.forEach((l) => l(p));
}

function DockGlide({ active, slot }: { active: number; slot: number }) {
  const { c, reducedMotion } = useTheme();
  const [pressed, setPressed] = useState<{ to: number; from: number } | null>(null);
  useEffect(() => {
    pressListeners.add(setPressed);
    return () => {
      pressListeners.delete(setPressed);
    };
  }, []);
  useEffect(() => {
    openTab = active;
  }, [active]);
  // A touch counts only while the tab it started from is still the open one.
  const target = pressed && pressed.from === active ? pressed.to : active;
  const [glide] = useState(() => new Animated.Value(target));
  const [stretch] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (WEB) return;
    if (reducedMotion) {
      glide.setValue(target);
      return;
    }
    const a = Animated.parallel([
      Animated.spring(glide, { toValue: target, useNativeDriver: NATIVE_DRIVER, damping: 20, stiffness: 240, mass: 0.9 }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.2, duration: 110, easing: EASE_OUT, useNativeDriver: NATIVE_DRIVER }),
        Animated.spring(stretch, { toValue: 1, useNativeDriver: NATIVE_DRIVER, damping: 14, stiffness: 220 }),
      ]),
    ]);
    a.start();
    return () => a.stop();
  }, [target, reducedMotion, glide, stretch]);
  // Aurora Glass: the active tab sits on a solid teal pill.
  const box = [styles.glide, { width: slot - 2, backgroundColor: c.accent, borderColor: c.accent, boxShadow: `0 6px 18px ${c.accent}55` }];
  if (WEB) {
    const move = { transform: [{ translateX: target * slot }], transitionProperty: 'transform', transitionDuration: reducedMotion ? '0ms' : '420ms', transitionTimingFunction: 'cubic-bezier(0.3, 1.25, 0.5, 1)' } as unknown as ViewStyle;
    return (
      <View pointerEvents="none" testID="tab-glide" style={[styles.glideTrack, { width: slot - 2 }, move]}>
        {/* Re-keyed on each move, so the stretch plays again. */}
        <View key={target} style={[...box, { left: 0, top: 0, bottom: 0 }, reducedMotion ? null : ({ animationName: 'lv-stretch', animationDuration: '420ms', animationTimingFunction: CSS_EASE_OUT } as unknown as ViewStyle)]} />
      </View>
    );
  }
  return (
    <Animated.View
      pointerEvents="none"
      testID="tab-glide"
      style={[...box, { transform: [{ translateX: glide.interpolate({ inputRange: [0, TABS.length - 1], outputRange: [0, (TABS.length - 1) * slot] }) }, { scaleX: stretch }] }]}
    />
  );
}

function TabButton({ icon: Icon, label, wide, isFocused, index, ...props }: TabTriggerSlotProps & { icon: LucideIcon; label: string; wide: boolean; index: number }) {
  const { c, reducedMotion } = useTheme();
  const color = isFocused ? (wide ? c.accent : c.accentText) : c.textMuted;
  // The highlight behind the active icon grows into place; the icon gives a small lift.
  const [on] = useState(() => new Animated.Value(isFocused ? 1 : 0));
  useEffect(() => {
    const to = isFocused ? 1 : 0;
    if (reducedMotion) {
      on.setValue(to);
      return;
    }
    const a = Animated.spring(on, { toValue: to, useNativeDriver: NATIVE_DRIVER, speed: 16, bounciness: 6 });
    a.start();
    return () => a.stop();
  }, [isFocused, reducedMotion, on]);
  return (
    <Pressable
      {...(props as PressableProps)}
      onPressIn={() => {
        if (isFocused) return;
        haptic('light');
        announcePress({ to: index, from: openTab });
      }}
      onPressOut={() => {
        // A press that slid away without opening the tab: the highlight returns shortly.
        if (pressReset) clearTimeout(pressReset);
        pressReset = setTimeout(() => announcePress(null), 300);
      }}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!isFocused }}
      aria-selected={!!isFocused}
      style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [wide ? styles.sideItem : styles.tabItem, wide && isFocused && { backgroundColor: c.accentSoft }, wide && hovered && !isFocused && { backgroundColor: c.cardAlt }]}>
      <View style={!wide && styles.iconPill}>
        <Animated.View style={wide ? null : { transform: [{ translateY: on.interpolate({ inputRange: [0, 1], outputRange: [0, -1.5] }) }, { scale: on.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }}>
          <Icon size={wide ? 20 : 22} color={color} strokeWidth={isFocused ? 2.4 : 2} />
        </Animated.View>
      </View>
      <T variant={wide ? 'bodyStrong' : 'caption'} style={{ color: wide ? (isFocused ? c.text : c.textMuted) : color }} numberOfLines={1}>
        {label}
      </T>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 12, right: 12, height: DOCK_HEIGHT, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', borderRadius: 32, borderWidth: 1, paddingHorizontal: 4, boxShadow: '0 10px 30px rgba(11,19,37,0.22)' },
  tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 56 },
  glide: { position: 'absolute', left: 5, top: 6, bottom: 6, borderRadius: 22, borderWidth: 1 },
  glideTrack: { position: 'absolute', left: 5, top: 6, bottom: 6 },
  iconPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: radius.pill },
  sidebar: { flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', width: 248, borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, gap: 4 },
  sideTabs: { flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', gap: 4 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md },
});
