import Svg, { Circle, Path } from 'react-native-svg';
import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { T } from './ui/core';

/** Original Learnivo mark: an "L" drawn as a rising learning path. */
export function LogoMark({ size = 36 }: { size?: number }) {
  const { c, scheme } = useTheme();
  const teal = scheme === 'dark' ? '#25E8C0' : '#0A9C88';
  return (
    <Svg width={size} height={size} viewBox="200 160 680 680" accessibilityLabel="Learnivo logo">
      <Path d="M330 300 V690 Q330 760 400 760 H560 Q640 760 680 690 L760 520" stroke={teal} strokeWidth={104} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Circle cx={330} cy={268} r={74} fill={scheme === 'dark' ? '#818CF8' : '#4F46E5'} />
      <Circle cx={782} cy={466} r={86} fill={teal} />
      <Circle cx={782} cy={466} r={34} fill={c.bg} />
    </Svg>
  );
}

export function Logo({ size = 32, showText = true }: { size?: number; showText?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessibilityRole="image" accessibilityLabel="Learnivo AI">
      <LogoMark size={size} />
      {showText ? (
        <T variant="h2" style={{ fontSize: size * 0.62, lineHeight: size * 0.8 }}>
          Learnivo<T variant="h2" tone="accent" style={{ fontSize: size * 0.62, lineHeight: size * 0.8 }}> AI</T>
        </T>
      ) : null}
    </View>
  );
}
