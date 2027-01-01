import { router } from 'expo-router';
import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type SwitchProps,
  type TextInputProps,
  type TextProps,
  type TextStyle,
  type ViewStyle,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, MAX_CONTENT_WIDTH, MIN_TOUCH, radius, space, type, type TypeVariant } from '@/theme/tokens';
import { EASE_OUT, FadeIn, haptic, NATIVE_DRIVER, usePressScale, useShimmer } from './motion';
import { KeyboardAvoider, revealFocusedInput } from './keyboard';
import { GradientFill, SoftGlow } from './Gradient';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export { haptic };

type Tone = 'default' | 'muted' | 'faint' | 'accent' | 'secondary' | 'danger' | 'success' | 'warning' | 'onAccent';

export function T({ variant = 'body', tone = 'default', style, ...rest }: TextProps & { variant?: TypeVariant; tone?: Tone }) {
  const { c } = useTheme();
  const color = {
    default: c.text,
    muted: c.textMuted,
    faint: c.textFaint,
    accent: c.accent,
    secondary: c.secondary,
    danger: c.danger,
    success: c.success,
    warning: c.warning,
    onAccent: c.accentText,
  }[tone];
  return <Text maxFontSizeMultiplier={1.8} {...rest} style={[type[variant] as TextStyle, { color }, style]} />;
}

export function Screen({
  title,
  subtitle,
  back,
  right,
  children,
  scroll = true,
  padded = true,
  contentStyle,
  footer,
  background,
}: {
  title?: string;
  subtitle?: string;
  back?: boolean;
  right?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  footer?: ReactNode;
  /** Decoration drawn behind the whole screen (e.g. a gradient); it ignores touches. */
  background?: ReactNode;
}) {
  const { c, scheme } = useTheme();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(0);
  const header =
    title || back ? (
      <View style={styles.header}>
        {back ? (
          <View style={[styles.backWell, { backgroundColor: c.card, borderColor: c.border }]}>
            <IconButton icon={ChevronLeft} label="Go back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          </View>
        ) : null}
        <View style={{ flex: 1, minWidth: 0 }}>
          {title ? (
            <T variant="h1" accessibilityRole="header" numberOfLines={2}>
              {title}
            </T>
          ) : null}
          {subtitle ? (
            <T variant="small" tone="muted" numberOfLines={2}>
              {subtitle}
            </T>
          ) : null}
        </View>
        {right}
      </View>
    ) : null;
  const inner = (
    <View style={[styles.inner, padded && { paddingHorizontal: space.lg }, contentStyle]}>
      {header}
      {children}
    </View>
  );
  const shown = <FadeIn offset={8}>{inner}</FadeIn>;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'left', 'right']}>
      {background ?? <Ambient dark={scheme === 'dark'} />}
      {/* Apps draw edge-to-edge on Android 15+, so the system no longer shrinks the window for the
          keyboard: the avoider pads exactly what the keyboard covers, footer bars included, and the
          focused text box is scrolled into view. */}
      <KeyboardAvoider onAvoid={scroll ? (kb) => revealFocusedInput(scrollRef, scrollY.current, kb) : undefined}>
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={{ paddingBottom: 140 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            scrollEventThrottle={32}
            onScroll={(e) => {
              scrollY.current = e.nativeEvent.contentOffset.y;
            }}>
            {shown}
          </ScrollView>
        ) : (
          <FadeIn offset={8} style={{ flex: 1 }}>
            {inner}
          </FadeIn>
        )}
        {/* Bottom bars stay above the phone's gesture bar / home indicator. */}
        {footer ? (
          <SafeAreaView edges={['bottom']} style={{ backgroundColor: c.bgElevated }}>
            {footer}
          </SafeAreaView>
        ) : null}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

/**
 * A pressable card is named by its visible text, so screen readers read everything the card shows
 * (WCAG 2.5.3). `label` is spoken afterwards as a hint on phones. `checked` turns the card into
 * an on/off choice announced as a checkbox.
 */
export function Card({ children, onPress, style, accent, label, testID, action, checked }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; accent?: boolean; label?: string; testID?: string; action?: ReactNode; checked?: boolean }) {
  const { c, scheme } = useTheme();
  const press = usePressScale(0.985);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const a11y = checked === undefined ? ({ accessibilityRole: 'button' } as const) : ({ accessibilityRole: 'checkbox', accessibilityState: { checked }, 'aria-checked': checked } as const);
  // Cards are frosted glass: the screen's soft glows show through (blurred on the web).
  const base = [styles.card, { backgroundColor: c.glass, borderColor: accent ? c.accent : c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object), scheme === 'light' ? styles.cardLift : !accent && styles.cardRim, style];
  if (!onPress)
    return (
      <View style={base} testID={testID}>
        {children}
      </View>
    );
  if (action) {
    // A pressable card with its own button (e.g. delete): keep the two controls side by side,
    // never nested — nested buttons are invalid on the web and confuse screen readers.
    return (
      <View style={[base, { padding: 0 }]}>
        <Pressable
          testID={testID}
          {...a11y}
          accessibilityHint={label}
          onPress={() => {
            haptic();
            onPress();
          }}
          style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => [{ padding: space.lg, paddingRight: space.lg + MIN_TOUCH, gap: space.sm, borderRadius: radius.lg }, (pressed || hovered) && { backgroundColor: c.cardAlt }]}>
          {children}
        </Pressable>
        <View style={{ position: 'absolute', top: space.sm, right: space.sm }}>{action}</View>
      </View>
    );
  }
  return (
    <AnimatedPressable
      testID={testID}
      {...a11y}
      accessibilityHint={label}
      onPress={() => {
        haptic();
        onPress();
      }}
      onPressIn={() => {
        setPressed(true);
        press.pressIn();
      }}
      onPressOut={() => {
        setPressed(false);
        press.pressOut();
      }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[base, (pressed || hovered) && { backgroundColor: c.cardAlt, borderColor: accent ? c.accent : c.textFaint }, { transform: [{ scale: press.scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon: Icon,
  loading,
  disabled,
  size = 'md',
  style,
  accessibilityHint,
  accessibilityLabel,
  testID,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  /** Defaults to the title; must contain the visible title (WCAG 2.5.3). */
  accessibilityLabel?: string;
  testID?: string;
}) {
  const { c } = useTheme();
  const bg = { primary: c.accent, secondary: c.cardAlt, ghost: 'transparent', danger: c.dangerSoft }[variant];
  const fg = { primary: c.accentText, secondary: c.text, ghost: c.accent, danger: c.danger }[variant];
  const border = variant === 'secondary' ? c.border : variant === 'danger' ? c.danger : 'transparent';
  const pad = size === 'sm' ? 12 : size === 'lg' ? 22 : 16;
  const isDisabled = disabled || loading;
  const primary = variant === 'primary';
  const content = (
    <View style={styles.buttonInner}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : Icon ? <Icon size={18} color={fg} strokeWidth={2.2} /> : null}
      <Text style={[type.bodyStrong, { color: fg, flexShrink: 1 }]} maxFontSizeMultiplier={1.5} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
  return (
    <ButtonPressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      onPress={() => {
        haptic();
        onPress();
      }}
      hoverStyle={variant === 'primary' ? { opacity: 0.92 } : { backgroundColor: variant === 'ghost' ? c.accentSoft : c.cardAlt }}
      style={[styles.button, { backgroundColor: bg, borderColor: border, paddingHorizontal: pad, minHeight: size === 'sm' ? 44 : MIN_TOUCH }, primary && !isDisabled && { boxShadow: `0 6px 18px ${c.accent}40` }, isDisabled && { opacity: 0.5 }, style]}>
      {/* The main action gets a soft two-tone sheen in the brand teal. */}
      {primary ? <GradientFill colors={c.accentGradient} /> : null}
      {content}
    </ButtonPressable>
  );
}

/** A pressable with a spring press and a hover style, for buttons and chips. */
function ButtonPressable({ style, hoverStyle, onPressIn, onPressOut, scaleTo = 0.96, children, ...rest }: Omit<PressableProps, 'style' | 'children'> & { style: StyleProp<ViewStyle>; hoverStyle?: ViewStyle; scaleTo?: number; children: ReactNode }) {
  const press = usePressScale(scaleTo);
  const [hovered, setHovered] = useState(false);
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        press.pressIn();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        press.pressOut();
        onPressOut?.(e);
      }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[style, hovered && !rest.disabled && hoverStyle, { transform: [{ scale: press.scale }] }]}>
      {children}
    </AnimatedPressable>
  );
}

export function IconButton({ icon: Icon, label, onPress, tone = 'default', size = 22, disabled, testID }: { icon: LucideIcon; label: string; onPress: () => void; tone?: 'default' | 'accent' | 'danger' | 'muted'; size?: number; disabled?: boolean; testID?: string }) {
  const { c } = useTheme();
  const color = { default: c.text, accent: c.accent, danger: c.danger, muted: c.textMuted }[tone];
  return (
    <ButtonPressable
      scaleTo={0.9}
      hoverStyle={{ backgroundColor: c.cardAlt }}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={6}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={[styles.iconButton, disabled && { opacity: 0.4 }]}>
      <Icon size={size} color={color} strokeWidth={2} />
    </ButtonPressable>
  );
}

export function Chip({ label, selected, onPress, icon: Icon, testID }: { label: string; selected?: boolean; onPress?: () => void; icon?: LucideIcon; testID?: string }) {
  const { c } = useTheme();
  return (
    <ButtonPressable
      scaleTo={0.94}
      disabled={!onPress}
      hoverStyle={{ borderColor: selected ? c.accent : c.textFaint }}
      testID={testID}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected: !!selected }}
      // React Native Web does not turn accessibilityState.selected into an attribute on a button, so
      // screen readers could not tell a chosen chip from the others: say it as a toggle button.
      aria-pressed={onPress ? !!selected : undefined}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: selected ? c.accentSoft : c.card, borderColor: selected ? c.accent : c.border }]}>
      {Icon ? <Icon size={15} color={selected ? c.accent : c.textMuted} /> : null}
      <T variant="smallStrong" tone={selected ? 'accent' : 'muted'}>
        {label}
      </T>
    </ButtonPressable>
  );
}

export function Badge({ label, tone = 'accent' }: { label: string; tone?: 'accent' | 'secondary' | 'warning' | 'danger' | 'muted' }) {
  const { c } = useTheme();
  const map = {
    accent: [c.accentSoft, c.accent],
    secondary: [c.secondarySoft, c.secondary],
    warning: [c.warningSoft, c.warning],
    danger: [c.dangerSoft, c.danger],
    muted: [c.cardAlt, c.textMuted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[type.caption, { color: fg }]} maxFontSizeMultiplier={1.4}>
        {label}
      </Text>
    </View>
  );
}

export function Input({ label, hint, error, style, ...rest }: TextInputProps & { label?: string; hint?: string; error?: string | null }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? <T variant="smallStrong">{label}</T> : null}
      <TextInput
        placeholderTextColor={c.textFaint}
        accessibilityLabel={label ?? rest.placeholder}
        maxFontSizeMultiplier={1.6}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[
          styles.input,
          type.body,
          { color: c.text, backgroundColor: c.bgElevated, borderColor: error ? c.danger : focused ? c.accent : c.border },
          focused && !error && { boxShadow: `0 0 0 3px ${c.accentSoft}` },
          rest.multiline && { minHeight: 110, textAlignVertical: 'top', paddingTop: 12 },
          style,
        ]}
      />
      {error ? (
        <T variant="small" tone="danger">
          {error}
        </T>
      ) : hint ? (
        <T variant="small" tone="faint">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/**
 * On/off switch in the app's colours. On the web the switch's clickable area is only 40×20 px,
 * so it is enlarged to a 48×44 target (the product spec §3); phones already use their native size.
 */
export function Toggle({ label, style, ...props }: Omit<SwitchProps, 'accessibilityLabel'> & { label: string }) {
  const { c } = useTheme();
  return (
    <Switch
      {...props}
      accessibilityLabel={label}
      trackColor={{ true: c.accent, false: c.textFaint }}
      style={[Platform.OS === 'web' && styles.webSwitch, style]}
    />
  );
}

/** Text for screen readers only (e.g. the full date behind a "Sun 6" calendar cell). */
export function SrOnly({ children }: { children: string }) {
  return <Text style={styles.srOnly}>{children}</Text>;
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
        <SectionMark />
        <T variant="h2" accessibilityRole="header" style={{ flexShrink: 1 }}>
          {title}
        </T>
      </View>
      {action && onAction ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
          <T variant="smallStrong" tone="accent">
            {action}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressBar({ value, color, height = 8, label }: { value: number; color?: string; height?: number; label?: string }) {
  const { c } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  const { reducedMotion } = useTheme();
  // The fill is a full-width bar slid in from the left (a transform, so phones animate it on the
  // native thread and the rounded end keeps its shape).
  const [track, setTrack] = useState(0);
  const [w] = useState(() => new Animated.Value(reducedMotion ? pct : 0));
  useEffect(() => {
    if (reducedMotion) {
      w.setValue(pct);
      return;
    }
    const a = Animated.timing(w, { toValue: pct, duration: 620, easing: EASE_OUT, useNativeDriver: NATIVE_DRIVER });
    a.start();
    return () => a.stop();
  }, [pct, reducedMotion, w]);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      onLayout={(e) => setTrack(e.nativeEvent.layout.width)}
      style={{ height, borderRadius: height, backgroundColor: c.cardAlt, overflow: 'hidden' }}>
      {track > 0 ? (
        <Animated.View style={{ width: track, height, borderRadius: height, backgroundColor: color ?? c.accent, transform: [{ translateX: w.interpolate({ inputRange: [0, 1], outputRange: [-track, 0] }) }] }} />
      ) : null}
    </View>
  );
}

export function EmptyState({ icon: Icon, title, body, action, onAction }: { icon: LucideIcon; title: string; body?: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={[styles.empty, { borderColor: c.border, backgroundColor: c.card }]}>
      <View style={styles.emptyArt}>
        <SoftGlow color={c.accent} size={150} opacity={0.3} style={{ top: -45, left: -45 }} />
        <View style={[styles.emptyIcon, { backgroundColor: c.accentSoft, borderColor: c.accent + '55' }]}>
          <Icon size={28} color={c.accent} />
        </View>
      </View>
      <T variant="h3" style={{ textAlign: 'center' }}>
        {title}
      </T>
      {body ? (
        <T variant="small" tone="muted" style={{ textAlign: 'center', maxWidth: 420 }}>
          {body}
        </T>
      ) : null}
      {action && onAction ? <Button title={action} onPress={onAction} size="sm" style={{ marginTop: space.sm }} /> : null}
    </View>
  );
}

export function Skeleton({ height = 16, width = '100%' as const, style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const { c, scheme } = useTheme();
  // A soft band of light sweeps across (still when motion is reduced).
  const sweep = useShimmer();
  const [w, setW] = useState(0);
  const band = Math.max(60, w * 0.5);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading" onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height, width, borderRadius: radius.sm, backgroundColor: c.cardAlt, overflow: 'hidden' }, style]}>
      {sweep && w > 0 ? (
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: band, transform: [{ translateX: sweep.interpolate({ inputRange: [0, 1], outputRange: [-band, w] }) }] }}>
          <GradientFill angle="horizontal" colors={['rgba(255,255,255,0)', scheme === 'dark' ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']} />
        </Animated.View>
      ) : null}
    </View>
  );
}

export function Segmented<V extends string>({ options, value, onChange }: { options: { value: V; label: string; icon?: LucideIcon }[]; value: V; onChange: (v: V) => void }) {
  const { c, reducedMotion } = useTheme();
  const [width, setWidth] = useState(0);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const [x] = useState(() => new Animated.Value(index));
  useEffect(() => {
    if (reducedMotion) {
      x.setValue(index);
      return;
    }
    const a = Animated.spring(x, { toValue: index, useNativeDriver: NATIVE_DRIVER, speed: 18, bounciness: 6 });
    a.start();
    return () => a.stop();
  }, [index, reducedMotion, x]);
  const n = options.length;
  const seg = width > 0 ? (width - 8 - 4 * (n - 1)) / n : 0;
  return (
    <View style={[styles.segmented, { backgroundColor: c.cardAlt }]} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {/* A pill that slides to the chosen option. */}
      {seg > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[styles.segPill, { width: seg, backgroundColor: c.card, borderColor: c.border, transform: [{ translateX: x.interpolate({ inputRange: [0, Math.max(1, n - 1)], outputRange: [0, Math.max(1, n - 1) * (seg + 4)] }) }] }]}
        />
      ) : null}
      {options.map((o) => {
        const sel = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: sel }}
            aria-selected={sel}
            onPress={() => {
              haptic();
              onChange(o.value);
            }}
            style={[styles.segment, n >= 5 && { paddingHorizontal: 2 }, sel && seg === 0 && { backgroundColor: c.card, borderColor: c.border }]}>
            {o.icon ? <o.icon size={16} color={sel ? c.accent : c.textMuted} /> : null}
            <T variant="smallStrong" tone={sel ? 'accent' : 'muted'} numberOfLines={2} style={{ textAlign: 'center' }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Row({ children, gap = space.sm, style, wrap, testID }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; wrap?: boolean; testID?: string }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, wrap && { flexWrap: 'wrap' }, style]} testID={testID}>
      {children}
    </View>
  );
}

export function Stack({ children, gap = space.md, style, testID }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  return (
    <View style={[{ gap }, style]} testID={testID}>
      {children}
    </View>
  );
}

/** Aurora Glass: soft teal and indigo light behind every screen, seen through the glass cards. */
export function Ambient({ dark }: { dark: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <SoftGlow color="#25E8C0" size={520} opacity={dark ? 0.38 : 0.22} style={{ top: -200, left: -200 }} />
      <SoftGlow color="#818CF8" size={560} opacity={dark ? 0.34 : 0.18} style={{ top: 120, right: -280 }} />
      <SoftGlow color="#25E8C0" size={480} opacity={dark ? 0.16 : 0.12} style={{ bottom: -240, left: -140 }} />
    </View>
  );
}

/** The small teal-to-indigo bar in front of section titles. */
function SectionMark() {
  const { c } = useTheme();
  return (
    <View aria-hidden style={styles.sectionMark}>
      <GradientFill colors={[c.accent, c.secondary]} angle="vertical" />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.lg, paddingBottom: space.lg },
  inner: { width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center', gap: space.lg },
  card: { borderRadius: radius.xl, borderWidth: 1, padding: space.lg, gap: space.sm },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, overflow: 'hidden' },
  buttonInner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, flexShrink: 1 },
  backWell: { borderRadius: radius.pill, borderWidth: 1 },
  cardLift: { boxShadow: '0 8px 28px rgba(11,19,37,0.07), 0 1px 2px rgba(11,19,37,0.04)' },
  cardRim: { borderTopColor: 'rgba(255,255,255,0.10)' },
  sectionMark: { width: 4, height: 18, borderRadius: 2, overflow: 'hidden' },
  emptyArt: { width: 60, height: 60, marginBottom: space.xs },
  segPill: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: radius.pill, borderWidth: 1 },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  webSwitch: { minWidth: 48, minHeight: 44, justifyContent: 'center' },
  iconButton: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, minHeight: 44, minWidth: 44, borderRadius: radius.pill, borderWidth: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
  input: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, minHeight: MIN_TOUCH },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.sm },
  empty: { alignItems: 'center', gap: space.sm, padding: space.xl, borderRadius: radius.xl, borderWidth: 1, overflow: 'hidden' },
  emptyIcon: { width: 60, height: 60, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: radius.pill, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', gap: 2, borderRadius: radius.pill, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 8 },
});
