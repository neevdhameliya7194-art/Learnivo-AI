import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { Z_ALPHAS, parseProp, showProp, solveProp, type PropResult, type ZAlpha, type ZTail } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  x: string;
  n: string;
  p0: string;
  margin: string;
  tail: ZTail;
  alpha: ZAlpha;
}

const EXAMPLES: Example[] = [
  { label: 'Defectives above 10%?', x: '56', n: '400', p0: '0.1', margin: '', tail: 'greater', alpha: 0.05 },
  { label: 'Fair coin? 60 heads in 100', x: '60', n: '100', p0: '0.5', margin: '0.03', tail: 'two', alpha: 0.05 },
  { label: 'Small sample', x: '3', n: '10', p0: '0.1', margin: '', tail: 'greater', alpha: 0.05 },
];

const TAILS: { id: ZTail; name: string }[] = [
  { id: 'two', name: 'Two-tailed (p ≠ p₀)' },
  { id: 'greater', name: 'Right-tailed (p > p₀)' },
  { id: 'less', name: 'Left-tailed (p < p₀)' },
];

/** Standard normal curve with the rejection region shaded and the test statistic marked. */
function Curve({ r, width }: { r: PropResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 440));
  const h = 150;
  const base = 118;
  const lim = 4;
  const X = (z: number) => 12 + ((z + lim) / (2 * lim)) * (w - 24);
  const pdf = (z: number) => Math.exp((-z * z) / 2);
  const Y = (z: number) => base - pdf(z) * 92;
  const path = (a: number, b: number, close: boolean) => {
    const pts: string[] = [];
    const steps = 60;
    for (let i = 0; i <= steps; i++) {
      const z = a + ((b - a) * i) / steps;
      pts.push(`${i === 0 ? 'M' : 'L'}${X(z).toFixed(1)},${Y(z).toFixed(1)}`);
    }
    return close ? `${pts.join(' ')} L${X(b).toFixed(1)},${base} L${X(a).toFixed(1)},${base} Z` : pts.join(' ');
  };
  const k = r.critical;
  const regions: [number, number][] = r.input.tail === 'two' ? [[-lim, -k], [k, lim]] : r.input.tail === 'greater' ? [[k, lim]] : [[-lim, -k]];
  const zShown = Math.max(-lim, Math.min(lim, r.z));
  return (
    <Svg width={w} height={h}>
      <G>
        {regions.map(([a, b], i) => (
          <Path key={i} d={path(a, b, true)} fill={c.danger} fillOpacity={0.45} stroke="none" />
        ))}
        <Path d={path(-lim, lim, false)} stroke={c.accent} strokeWidth={2.5} fill="none" />
        <Line x1={X(-lim)} y1={base} x2={X(lim)} y2={base} stroke={c.text} strokeWidth={1} />
        {[-3, -2, -1, 0, 1, 2, 3].map((z) => (
          <SvgText key={z} x={X(z)} y={base + 14} fontSize={10} fill={c.text} textAnchor="middle">
            {z < 0 ? `−${-z}` : String(z)}
          </SvgText>
        ))}
        <Line x1={X(zShown)} y1={base} x2={X(zShown)} y2={18} stroke={c.secondary} strokeWidth={3} />
        <SvgText x={X(zShown)} y={12} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
          {`z = ${showProp(r.z)}`}
        </SvgText>
        <SvgText x={X(0)} y={base + 30} fontSize={10} fill={c.text} textAnchor="middle">
          {`critical ${r.input.tail === 'two' ? '±' : r.input.tail === 'less' ? '−' : ''}${k}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PropTestLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [x, setX] = useState(e0.x);
  const [n, setN] = useState(e0.n);
  const [p0, setP0] = useState(e0.p0);
  const [margin, setMargin] = useState(e0.margin);
  const [tail, setTail] = useState<ZTail>(e0.tail);
  const [alpha, setAlpha] = useState<ZAlpha>(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseProp(x, n, p0, margin, tail, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PropResult>(() => solveProp(parseProp(e0.x, e0.n, e0.p0, e0.margin, e0.tail, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveProp(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" autoCorrect={false} testID={id} />
    </View>
  );

  return (
    <Screen title="Test for a proportion" subtitle="The one-sample z-test for a proportion, the exact binomial p-value, a confidence interval and the sample size for a margin of error." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && n === e.n && p0 === e.p0 && margin === e.margin && tail === e.tail && alpha === e.alpha}
                  onPress={() => {
                    setX(e.x);
                    setN(e.n);
                    setP0(e.p0);
                    setMargin(e.margin);
                    setTail(e.tail);
                    setAlpha(e.alpha);
                  }}
                  testID={`pt-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Successes x', x, setX, 'pt-x')}
              {field('Sample size n', n, setN, 'pt-n')}
              {field('Claimed proportion p₀', p0, setP0, 'pt-p0')}
              {field('Margin of error (optional)', margin, setMargin, 'pt-margin')}
            </Row>
            <T variant="smallStrong">Alternative hypothesis</T>
            <Row wrap gap={space.xs}>
              {TAILS.map((t) => (
                <Chip key={t.id} label={t.name} selected={tail === t.id} onPress={() => setTail(t.id)} testID={`pt-tail-${t.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {Z_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`pt-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="pt-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The standard normal curve</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Standard normal curve. Rejection region beyond ${r.critical}. The test statistic z = ${showProp(r.z)} is ${r.reject ? 'inside' : 'outside'} it.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="▮" label="Reject H₀" />
              <LegendItem color={c.secondary} mark="┃" label="Test statistic z" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Under H₀ the standard error uses p₀: SE = √(p₀(1 − p₀)/n). The confidence interval uses p̂ instead, because there is no claimed value there.'}</T>
            <T variant="small">{'The normal approximation needs np₀ and n(1 − p₀) to be large enough (at least 5 here; some books ask for 10). Otherwise use the exact binomial probability.'}</T>
            <T variant="small">{'Sample size n = z²p(1 − p)/E², rounded up. With no idea of p, p = 0.5 gives the largest (safest) n.'}</T>
            <T variant="caption" tone="faint">
              {'Critical values come from the usual table (1.645, 1.96, 2.576 and 1.282, 2.326). The interval is the simple Wald interval; the two-tailed exact p-value doubles the smaller tail. No continuity correction.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="proptest" />
      </Stack>
    </Screen>
  );
}
