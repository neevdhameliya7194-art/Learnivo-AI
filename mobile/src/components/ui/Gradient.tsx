import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Smooth brand gradients drawn with SVG, so they look the same on Android, iPhone and the web
 * (no extra native module). Decorative only: hidden from screen readers and touch-transparent.
 */
type Glow = { color: string; x: `${number}%`; y: `${number}%`; r: `${number}%`; opacity?: number };

export function GradientFill({ colors, glows = [], style, angle = 'diagonal' }: { colors: string[]; glows?: Glow[]; style?: StyleProp<ViewStyle>; angle?: 'diagonal' | 'vertical' | 'horizontal' }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const end = angle === 'vertical' ? { x2: '0', y2: '1' } : angle === 'horizontal' ? { x2: '1', y2: '0' } : { x2: '1', y2: '1' };
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={`lg${id}`} x1="0" y1="0" {...end}>
            {colors.map((col, i) => (
              <Stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={col} />
            ))}
          </LinearGradient>
          {glows.map((g, i) => (
            <RadialGradient key={i} id={`rg${id}${i}`} cx={g.x} cy={g.y} rx={g.r} ry={g.r} fx={g.x} fy={g.y} gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor={g.color} stopOpacity={g.opacity ?? 0.5} />
              <Stop offset="1" stopColor={g.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#lg${id})`} />
        {glows.map((_, i) => (
          <Rect key={i} x="0" y="0" width="100%" height="100%" fill={`url(#rg${id}${i})`} />
        ))}
      </Svg>
    </View>
  );
}

/** A soft glow of one colour, fading to nothing at its edge (used behind headers). */
export function SoftGlow({ color, size, opacity = 0.35, style }: { color: string; size: number; opacity?: number; style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={`sg${id}`} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={size} height={size} fill={`url(#sg${id})`} />
      </Svg>
    </View>
  );
}
