import { chartScale, type VisualSection } from '@learnivo/shared';
import { useEffect, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Badge, Row, T } from '@/components/ui/core';
import { NATIVE_DRIVER } from '@/components/ui/motion';
import { useTheme } from '@/theme/ThemeProvider';

type Chart = Extract<VisualSection, { kind: 'chart' }>;

const H = 200;
const PAD = { l: 44, r: 12, t: 14, b: 34 };

/** A bar or line chart drawn with SVG; it grows in from the axis (instant with reduced motion). */
export function VisualChart({ s }: { s: Chart }) {
  const { c, reducedMotion } = useTheme();
  const [w, setW] = useState(0);
  const [grow] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));
  useEffect(() => {
    if (reducedMotion || !w) return;
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: NATIVE_DRIVER }).start();
  }, [w, reducedMotion, grow]);

  const values = s.points.map((p) => p.value);
  const { min, max, step } = chartScale(values);
  const iw = Math.max(1, w - PAD.l - PAD.r);
  const ih = H - PAD.t - PAD.b;
  const y = (v: number) => PAD.t + ih - ((v - min) / (max - min || 1)) * ih;
  const slot = iw / s.points.length;
  const xc = (i: number) => PAD.l + slot * i + slot / 2;
  const ticks: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) ticks.push(Number(v.toFixed(6)));
  const fmt = (v: number) => (Math.abs(v) >= 1000 ? `${+(v / 1000).toFixed(1)}k` : `${+v.toFixed(2)}`);
  const line = s.points.map((p, i) => `${i ? 'L' : 'M'}${xc(i)} ${y(p.value)}`).join(' ');
  const area = `${line} L${xc(s.points.length - 1)} ${y(Math.max(min, 0))} L${xc(0)} ${y(Math.max(min, 0))} Z`;
  const summary = s.points.map((p) => `${p.label}: ${p.value}${s.unit ? ` ${s.unit}` : ''}`).join(', ');

  return (
    <View style={{ gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="caption" tone="faint">
          {s.yLabel}
          {s.unit && !s.yLabel.toLowerCase().includes(s.unit.toLowerCase()) ? ` (${s.unit})` : ''}
        </T>
        {s.illustrative ? <Badge label="Illustrative values" tone="warning" /> : null}
      </Row>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${s.chartType === 'bar' ? 'Bar' : 'Line'} chart, ${s.title}. ${summary}`} style={{ height: H }}>
        {w > 0 ? (
          <Animated.View style={{ position: 'absolute', inset: 0, transform: [{ translateY: grow.interpolate({ inputRange: [0, 1], outputRange: [ih / 2, 0] }) }, { scaleY: grow }], opacity: grow }}>
            <Svg width={w} height={H}>
              <Defs>
                <LinearGradient id="vbar" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.accent} stopOpacity={1} />
                  <Stop offset="1" stopColor={c.secondary} stopOpacity={0.85} />
                </LinearGradient>
                <LinearGradient id="varea" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={c.accent} stopOpacity={0.35} />
                  <Stop offset="1" stopColor={c.accent} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {ticks.map((t) => (
                <Line key={`g${t}`} x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={c.border} strokeWidth={1} strokeDasharray={t === 0 ? undefined : '3 5'} />
              ))}
              {ticks.map((t) => (
                <SvgText key={`t${t}`} x={PAD.l - 8} y={y(t) + 4} fontSize={11} fill={c.textFaint} textAnchor="end">
                  {fmt(t)}
                </SvgText>
              ))}
              {s.chartType === 'bar'
                ? s.points.map((p, i) => {
                    const bw = Math.min(46, slot * 0.62);
                    const top = y(Math.max(p.value, 0));
                    const h = Math.max(2, Math.abs(y(p.value) - y(0)));
                    return <Rect key={i} x={xc(i) - bw / 2} y={p.value >= 0 ? top : y(0)} width={bw} height={h} rx={Math.min(8, bw / 3)} fill="url(#vbar)" />;
                  })
                : [
                    <Path key="a" d={area} fill="url(#varea)" />,
                    <Path key="l" d={line} stroke={c.accent} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />,
                    ...s.points.map((p, i) => <Circle key={`c${i}`} cx={xc(i)} cy={y(p.value)} r={4} fill={c.bg} stroke={c.accent} strokeWidth={2} />),
                  ]}
              {s.points.map((p, i) => (
                <SvgText key={`x${i}`} x={xc(i)} y={H - 12} fontSize={11} fill={c.textMuted} textAnchor="middle">
                  {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
                </SvgText>
              ))}
            </Svg>
          </Animated.View>
        ) : null}
      </View>
      <T variant="caption" tone="faint" style={{ textAlign: 'center' }}>
        {s.xLabel}
      </T>
      <T variant="small" tone="muted">
        {s.caption}
      </T>
    </View>
  );
}
