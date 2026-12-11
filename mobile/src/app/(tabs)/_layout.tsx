import { Redirect, router, usePathname } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import { BookOpen, CalendarCheck, Home, LayoutGrid, MessageSquareText, UserRound, type LucideIcon } from 'lucide-react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View, useWindowDimensions, type PressableProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/Logo';
import { T } from '@/components/ui/core';
import { useKeyboard } from '@/components/ui/keyboard';
import { EASE_OUT, haptic, NATIVE_DRIVER } from '@/components/ui/motion';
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
  // One highlight glides between the dock's tabs (it stretches a little as it travels, then settles).
  const active = Math.max(0, TABS.findIndex((t) => (t.href === '/' ? path === '/' : path.startsWith(t.href))));
  const [dockWidth, setDockWidth] = useState(0);
  const [glide] = useState(() => new Animated.Value(active));
  const [stretch] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion) {
      glide.setValue(active);
      return;
    }
    const a = Animated.parallel([
      Animated.spring(glide, { toValue: active, useNativeDriver: NATIVE_DRIVER, damping: 19, stiffness: 230, mass: 0.9 }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.22, duration: 110, easing: EASE_OUT, useNativeDriver: NATIVE_DRIVER }),
        Animated.spring(stretch, { toValue: 1, useNativeDriver: NATIVE_DRIVER, damping: 14, stiffness: 220 }),
      ]),
    ]);
    a.start();
    return () => a.stop();
  }, [active, reducedMotion, glide, stretch]);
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
      style={wide ? styles.sideTabs : [styles.dock, { backgroundColor: web ? c.glass : 'transparent', borderColor: c.glassBorder, bottom: dockBottom(insets.bottom) }, web ? (GLASS_BLUR as object) : { boxShadow: 'none' }, typing && { display: 'none' }]}>
      {!wide && slot > 0 ? (
        // Not a tab trigger, so <Tabs> ignores it; it sits under the buttons.
        <Animated.View
          pointerEvents="none"
          testID="tab-glide"
          style={[
            styles.glide,
            { width: slot - 8, backgroundColor: c.accentSoft, borderColor: c.accent + '33' },
            { transform: [{ translateX: glide.interpolate({ inputRange: [0, TABS.length - 1], outputRange: [0, (TABS.length - 1) * slot] }) }, { scaleX: stretch }] },
          ]}
        />
      ) : null}
      {TABS.map((t) => (
        <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
          <TabButton icon={t.icon} label={t.label} wide={wide} />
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

function TabButton({ icon: Icon, label, wide, isFocused, ...props }: TabTriggerSlotProps & { icon: LucideIcon; label: string; wide: boolean }) {
  const { c, reducedMotion } = useTheme();
  const color = isFocused ? c.accent : c.textMuted;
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
        if (!isFocused) haptic('light');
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
  glide: { position: 'absolute', left: 8, top: 6, bottom: 6, borderRadius: 26, borderWidth: 1 },
  iconPill: { paddingHorizontal: 16, paddingVertical: 4, borderRadius: radius.pill },
  sidebar: { flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', width: 248, borderRightWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.md, gap: 4 },
  sideTabs: { flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', gap: 4 },
  sideItem: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md },
});
