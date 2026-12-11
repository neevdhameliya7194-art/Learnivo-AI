/**
 * Motion for the whole app, in one place (ADR-142).
 *
 * - Built on React Native's own Animated API with the native driver on phones, so animations run
 *   on the UI thread and stay smooth while JavaScript is busy (on the web the browser animates).
 * - Only opacity and transform are animated (cheap to draw); nothing moves layout.
 * - Everything is off when the student turns on Profile → Reduce motion, or when the phone or
 *   browser asks for reduced motion (`useTheme().reducedMotion` combines both).
 * - Short and quiet: 160–320 ms with an ease-out curve; springs for touch, without overshoot on
 *   the way down.
 */
import * as Haptics from 'expo-haptics';
import { Children, isValidElement, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { SoftGlow } from './Gradient';

/** The native driver exists only on phones; on the web Animated runs on requestAnimationFrame. */
export const NATIVE_DRIVER = Platform.OS !== 'web';
/** The website (some motion there runs as CSS, which the browser keeps smooth while the app is busy). */
export const WEB = Platform.OS === 'web';
/** The same ease-out as EASE_OUT, for CSS. */
export const CSS_EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';
/** Ease-out (fast start, gentle landing). */
export const EASE_OUT = Easing.bezier(0.22, 1, 0.36, 1);

export { useSystemReducedMotion } from '@/theme/reducedMotion';

/** A springy press: shrinks a little while held, settles back with a small bounce. */
export function usePressScale(to = 0.97) {
  const { reducedMotion } = useTheme();
  const [scale] = useState(() => new Animated.Value(1));
  return {
    scale,
    pressIn: () => {
      if (reducedMotion) return;
      Animated.spring(scale, {
        toValue: to,
        useNativeDriver: NATIVE_DRIVER,
        speed: 60,
        bounciness: 0,
      }).start();
    },
    pressOut: () => {
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: NATIVE_DRIVER,
        speed: 22,
        bounciness: reducedMotion ? 0 : 7,
      }).start();
    },
  };
}

/** Fades and lifts its children into place once, when first shown. `delay` staggers lists. */
export function FadeIn({
  children,
  delay = 0,
  offset = 10,
  duration = 280,
  style,
  testID,
}: {
  children: ReactNode;
  delay?: number;
  offset?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { reducedMotion } = useTheme();
  const [still] = useState(reducedMotion);
  const [v] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (still) return;
    const a = Animated.timing(v, {
      toValue: 1,
      duration,
      delay: Math.min(delay, 400),
      easing: EASE_OUT,
      useNativeDriver: NATIVE_DRIVER,
    });
    a.start();
    return () => {
      a.stop();
      v.setValue(1);
    };
  }, [still, v, duration, delay]);
  if (still)
    return (
      <View style={style} testID={testID}>
        {children}
      </View>
    );
  return (
    <Animated.View
      testID={testID}
      style={[
        style,
        {
          opacity: v,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [offset, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Shows its children one after another: each fades and lifts in a beat after the one before, so a
 * screen builds up from the top instead of appearing all at once. Each child gets its own wrapper.
 */
export function Stagger({ children, step = 45, start = 0 }: { children: ReactNode; step?: number; start?: number }) {
  return (
    <>
      {Children.toArray(children).map((child, i) => (
        <FadeIn key={isValidElement(child) && child.key != null ? child.key : i} delay={start + i * step}>
          {child}
        </FadeIn>
      ))}
    </>
  );
}

/** A number that counts up when it first appears and glides to each new value after that. */
export function useCountUp(target: number, duration = 750) {
  const { reducedMotion } = useTheme();
  const [shown, setShown] = useState(() => (reducedMotion ? target : 0));
  const from = useRef(reducedMotion ? target : 0);
  useEffect(() => {
    if (reducedMotion || !Number.isFinite(target) || from.current === target) {
      from.current = target;
      setShown(target);
      return;
    }
    const v = new Animated.Value(from.current);
    const id = v.addListener(({ value }) => {
      from.current = value;
      setShown(Math.round(value));
    });
    const a = Animated.timing(v, { toValue: target, duration, easing: EASE_OUT, useNativeDriver: false });
    a.start(({ finished }) => {
      if (finished) {
        from.current = target;
        setShown(target);
      }
    });
    return () => {
      a.stop();
      v.removeListener(id);
    };
  }, [target, reducedMotion, duration]);
  return shown;
}

/** Text whose first whole number counts up, e.g. "Lv 4" or "12". Other text is shown as it is. */
export function CountUpText({ text }: { text: string }) {
  const m = /^(\D*)(\d+)(.*)$/s.exec(text);
  const n = useCountUp(m ? Number(m[2]) : 0);
  return <>{m ? `${m[1]}${n}${m[3]}` : text}</>;
}

/** A quick sideways shake (a wrong answer). Returns the style to put on an Animated.View. */
export function useShake() {
  const { reducedMotion } = useTheme();
  const [x] = useState(() => new Animated.Value(0));
  const shake = useCallback(() => {
    if (reducedMotion) return;
    x.setValue(0);
    Animated.sequence([-9, 8, -6, 4, -2, 0].map((toValue) => Animated.timing(x, { toValue, duration: 50, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }))).start();
  }, [reducedMotion, x]);
  return { shake, style: { transform: [{ translateX: x }] } };
}

/** A small springy pop (a right answer, a ticked task). Returns the style to put on an Animated.View. */
export function usePop(peak = 1.06) {
  const { reducedMotion } = useTheme();
  const [s] = useState(() => new Animated.Value(1));
  const pop = useCallback(() => {
    if (reducedMotion) return;
    s.setValue(1);
    Animated.sequence([
      Animated.timing(s, { toValue: peak, duration: 110, easing: EASE_OUT, useNativeDriver: NATIVE_DRIVER }),
      Animated.spring(s, { toValue: 1, useNativeDriver: NATIVE_DRIVER, speed: 14, bounciness: 12 }),
    ]).start();
  }, [reducedMotion, s, peak]);
  return { pop, style: { transform: [{ scale: s }] } };
}

/** A light band that sweeps across a loading placeholder, left to right, on a loop (0 → 1). */
export function useShimmer() {
  const { reducedMotion } = useTheme();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, v]);
  return reducedMotion ? null : v;
}

/** A soft breathing pulse for loading placeholders. */
export function usePulse() {
  const { reducedMotion } = useTheme();
  const [v] = useState(() => new Animated.Value(0.55));
  useEffect(() => {
    if (reducedMotion) {
      v.setValue(0.8);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: NATIVE_DRIVER,
        }),
        Animated.timing(v, {
          toValue: 0.55,
          duration: 700,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, v]);
  return v;
}

const BURST = 18;
const BURST_DOTS = Array.from({ length: BURST }, (_, i) => {
  // Fixed, evenly spread directions (no randomness: the same every time, and pure during render).
  const angle = (i / BURST) * Math.PI * 2 + (i % 2 ? 0.17 : -0.11);
  const distance = 70 + ((i * 37) % 5) * 14;
  return {
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance * 0.8,
    size: 6 + (i % 3) * 2,
    round: i % 3 !== 0,
  };
});

/** A light tap on supported phones (Profile → Haptic feedback); nothing on the web. */
export function haptic(kind: 'light' | 'success' | 'warning' = 'light') {
  if (Platform.OS === 'web' || !useDb.getState().settings.haptics) return;
  if (kind === 'light') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  else void Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
}

/**
 * A short, quiet burst of dots for a real achievement (a quiz at 90% or more, a finished review).
 * Purely decorative: hidden from screen readers, never blocks touches, skipped with reduced motion.
 * On phones it comes with a short success vibration when Haptic feedback is on.
 * Changing `trigger` to a new value plays it again.
 */
export function Celebrate({ trigger, testID = 'celebrate' }: { trigger: string | number | null | undefined; testID?: string }) {
  const { c, reducedMotion } = useTheme();
  const [p] = useState(() => new Animated.Value(0));
  // The burst shows from a new trigger until its animation ends.
  const [done, setDone] = useState<string | number | null | undefined>(null);
  useEffect(() => {
    if (trigger === null || trigger === undefined || reducedMotion) return;
    p.setValue(0);
    // A success vibration with the burst (phones only, if haptic feedback is on).
    haptic('success');
    const a = Animated.timing(p, {
      toValue: 1,
      duration: 1100,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: NATIVE_DRIVER,
    });
    a.start(({ finished }) => {
      if (finished) setDone(trigger);
    });
    return () => a.stop();
  }, [trigger, reducedMotion, p]);
  if (trigger === null || trigger === undefined || reducedMotion || done === trigger) return null;
  const colors = [c.accent, c.secondary, c.warning, c.success];
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={testID}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: 1,
        alignItems: 'center',
        zIndex: 50,
      }}
    >
      {BURST_DOTS.map((d, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: 60,
            width: d.size,
            height: d.size,
            borderRadius: d.round ? d.size / 2 : 2,
            backgroundColor: colors[i % colors.length],
            opacity: p.interpolate({
              inputRange: [0, 0.1, 0.7, 1],
              outputRange: [0, 1, 0.9, 0],
            }),
            transform: [
              {
                translateX: p.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, d.dx],
                }),
              },
              // Out and up first, then a little gravity.
              {
                translateY: p.interpolate({
                  inputRange: [0, 0.6, 1],
                  outputRange: [0, d.dy - 10, d.dy + 26],
                }),
              },
              {
                scale: p.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0.2, 1, 0.6],
                }),
              },
              {
                rotate: p.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', `${(i % 2 ? 1 : -1) * 180}deg`],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}

/**
 * Two large, very faint brand-coloured glows that drift slowly behind a screen's header.
 * Decorative only: hidden from screen readers, ignores touches, still with reduced motion.
 * Kept at low opacity so text contrast stays within WCAG AA.
 */
export function Aurora({ height = 260 }: { height?: number }) {
  const { c, scheme, reducedMotion } = useTheme();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) {
      t.setValue(0.5);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: NATIVE_DRIVER,
        }),
        Animated.timing(t, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: NATIVE_DRIVER,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, t]);
  const strength = scheme === 'dark' ? 0.42 : 0.26;
  const blob = (color: string, size: number, x: [number, number], y: [number, number], left: number | `${number}%`) => (
    <Animated.View
      style={{
        position: 'absolute',
        top: -size * 0.45,
        left,
        width: size,
        height: size,
        transform: [
          { translateX: t.interpolate({ inputRange: [0, 1], outputRange: x }) },
          { translateY: t.interpolate({ inputRange: [0, 1], outputRange: y }) },
          {
            scale: t.interpolate({
              inputRange: [0, 0.5, 1],
              outputRange: [1, 1.08, 1],
            }),
          },
        ],
      }}>
      {/* A radial fade, so the glow has no visible edge on any platform. */}
      <SoftGlow color={color} size={size} opacity={strength} />
    </Animated.View>
  );
  return (
    <View
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        top: 0,
        left: -24,
        right: -24,
        height,
        overflow: 'hidden',
      }}
    >
      {blob(c.accent, 380, [-10, 30], [0, 18], '-22%')}
      {blob(c.secondary, 340, [20, -20], [10, -6], '45%')}
    </View>
  );
}
