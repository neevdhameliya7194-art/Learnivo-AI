import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseBootstrap, sig4, solveBootstrap, type BootStat, type BootstrapResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  data: string;
  stat: BootStat;
  b: string;
  conf: string;
  seed: string;
}

const EXAMPLES: Example[] = [
  { label: 'Exam marks (mean)', data: '12 15 9 20 17 11 14 18 10 16', stat: 'mean', b: '1000', conf: '95', seed: '1' },
  { label: 'Skewed times (median)', data: '2.1 2.4 2.2 3.0 2.6 8.5 2.3 12.0 2.8 2.5 3.1 2.7', stat: 'median', b: '2000', conf: '90', seed: '4' },
  { label: 'Tiny sample', data: '4 7 5', stat: 'mean', b: '500', conf: '95', seed: '9' },
];

type Key = 'data' | 'b' | 'conf' | 'seed';

/** Histogram of the bootstrap statistics with the interval and the sample value. */
function Histogram({ r, width }: { r: BootstrapResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 440);
  const h = 190;
  const left = 10;
  const right = 10;
  const top = 12;
  const bottom = 30;
  const lo = r.bins[0]!.from;
  const hi = r.bins[r.bins.length - 1]!.to;
  const span = hi - lo || 1;
  const X = (v: number) => left + ((v - lo) / span) * (w - left - right);
  const most = Math.max(...r.bins.map((b) => b.count), 1);
  const H = (n: number) => (n / most) * (h - top - bottom);
  const bw = (w - left - right) / r.bins.length;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.bins.map((b, i) => {
          const inside = b.to > r.lower && b.from <= r.upper;
          return <Rect key={`b${i}`} x={left + i * bw + 1} y={h - bottom - H(b.count)} width={Math.max(bw - 2, 1)} height={H(b.count)} fill={inside ? c.accent : c.secondary} fillOpacity={inside ? 0.55 : 0.3} />;
        })}
        <Line x1={left} y1={h - bottom} x2={w - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={X(r.lower)} y1={top} x2={X(r.lower)} y2={h - bottom} stroke={c.danger} strokeWidth={2} strokeDasharray="5 4" />
        <Line x1={X(r.upper)} y1={top} x2={X(r.upper)} y2={h - bottom} stroke={c.danger} strokeWidth={2} strokeDasharray="5 4" />
        <Line x1={X(r.estimate)} y1={top} x2={X(r.estimate)} y2={h - bottom} stroke={c.text} strokeWidth={2} />
        <SvgText x={X(r.lower)} y={h - 14} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(r.lower)}
        </SvgText>
        <SvgText x={X(r.upper)} y={h - 14} fontSize={10} fill={c.text}>
          {sig4(r.upper)}
        </SvgText>
        <SvgText x={left} y={h - 2} fontSize={10} fill={c.text}>
          {sig4(lo)}
        </SvgText>
        <SvgText x={w - right} y={h - 2} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(hi)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function BootstrapLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Record<Key, string>>({ data: e0.data, b: e0.b, conf: e0.conf, seed: e0.seed });
  const [stat, setStat] = useState<BootStat>(e0.stat);
  const [width, setWidth] = useState(320);
  const parsed = parseBootstrap(f.data, stat, f.b, f.conf, f.seed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BootstrapResult>(() => solveBootstrap(parseBootstrap(e0.data, e0.stat, e0.b, e0.conf, e0.seed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBootstrap(parsed.values));
  const r = last;
  const fields: [Key, string][] = [
    ['b', 'Resamples B'],
    ['conf', 'Confidence (%)'],
    ['seed', 'Seed'],
  ];

  return (
    <Screen title="Bootstrap confidence interval" subtitle="Resample your own data with replacement thousands of times to see how much a mean or median could vary, without assuming a normal distribution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f.data === e.data && f.b === e.b && f.conf === e.conf && f.seed === e.seed && stat === e.stat}
                  onPress={() => {
                    setF({ data: e.data, b: e.b, conf: e.conf, seed: e.seed });
                    setStat(e.stat);
                  }}
                  testID={`bs-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Data (spaces or commas)" value={f.data} onChangeText={(t) => setF((o) => ({ ...o, data: t }))} keyboardType="numbers-and-punctuation" testID="bs-data" />
            <Row wrap gap={space.xs}>
              <Chip label="Mean" selected={stat === 'mean'} onPress={() => setStat('mean')} testID="bs-stat-mean" />
              <Chip label="Median" selected={stat === 'median'} onPress={() => setStat('median')} testID="bs-stat-median" />
            </Row>
            <Row wrap gap={space.sm}>
              {fields.map(([key, label]) => (
                <View key={key} style={{ flexBasis: '30%', flexGrow: 1 }}>
                  <Input label={label} value={f[key]} onChangeText={(t) => setF((o) => ({ ...o, [key]: t }))} keyboardType="numbers-and-punctuation" testID={`bs-${key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="bs-details">
              <T variant="small">{`The interval ends are the sorted statistics at ranks ${r.lowerRank} and ${r.upperRank} of ${r.input.b}. Estimated bias: ${sig4(r.bias)}.`}</T>
              {r.idealSe !== null && r.tLower !== null && r.tUpper !== null ? (
                <T variant="small">{`For comparison: the ideal bootstrap SE σ̂/√n is ${sig4(r.idealSe)}, and the t interval x̄ ± t·s/√n is ${sig4(r.tLower)} to ${sig4(r.tUpper)}.`}</T>
              ) : (
                <T variant="small">The median has no simple standard error formula, which is exactly where the bootstrap helps.</T>
              )}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The ${r.input.b} resampled ${r.input.stat}s`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Histogram of ${r.input.b} bootstrap ${r.input.stat}s with the sample value ${sig4(r.estimate)} and the interval from ${sig4(r.lower)} to ${sig4(r.upper)} marked.`}
            >
              <Histogram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Bars inside the interval" />
              <LegendItem color={c.danger} mark="┄" label="Interval ends" />
              <LegendItem color={c.text} mark="│" label={`Sample ${r.input.stat}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each resample has the same size n as the data and is drawn with replacement, so some values repeat and others are left out.'}</T>
            <T variant="small">{'The spread of the resampled statistics estimates the standard error. The percentile interval takes the values that cut off α/2 at each end of the sorted list.'}</T>
            <T variant="small">{'More resamples (B) only reduce the randomness of the bootstrap itself; they cannot add information that a small sample does not have. Change the seed to see how much the answer moves.'}</T>
            <T variant="caption" tone="faint">
              {'The data are treated as a random sample of independent values. The percentile interval can be too narrow for very small samples (n below about 10) and is biased for skewed statistics; the BCa interval corrects this. Dependent data such as time series need a block bootstrap.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bootstrap" />
      </Stack>
    </Screen>
  );
}
