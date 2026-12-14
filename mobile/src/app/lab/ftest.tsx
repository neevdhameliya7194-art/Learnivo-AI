import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { FTEST_ALPHAS, fPdf, parseFTest, showFTest, solveFTest, type FTestAlpha, type FTestMode, type FTestResult, type FTestTail } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  data1: string;
  data2: string;
  n1: string;
  s1: string;
  n2: string;
  s2: string;
}

interface Example {
  label: string;
  mode: FTestMode;
  fields: Fields;
  tail: FTestTail;
  alpha: FTestAlpha;
}

const NO_DATA = { data1: '', data2: '' };
const NO_SUMMARY = { n1: '', s1: '', n2: '', s2: '' };

const EXAMPLES: Example[] = [
  { label: 'Two machines', mode: 'data', fields: { data1: '25 28 26 30 27', data2: '20 35 28 22 30', ...NO_SUMMARY }, tail: 'two', alpha: 0.05 },
  { label: 'Two classes (n and s)', mode: 'summary', fields: { ...NO_DATA, n1: '9', s1: '4.472', n2: '8', s2: '3.606' }, tail: 'greater', alpha: 0.05 },
  { label: 'Similar spread', mode: 'data', fields: { data1: '12 15 11 14 13 16', data2: '14 13 17 12 15 16 13', ...NO_SUMMARY }, tail: 'two', alpha: 0.1 },
];

/** The F density with the rejection region shaded and the statistic marked. */
function Curve({ r, width }: { r: FTestResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 170;
  const L = 12;
  const R = 12;
  const top = 12;
  const bottom = 30;
  const xMax = Math.max(r.crit * 1.5, Math.min(r.f * 1.15, r.crit * 3), 3);
  const n = 200;
  const xs = Array.from({ length: n + 1 }, (_, i) => 0.0001 + (xMax * i) / n);
  const ys = xs.map((x) => fPdf(x, r.d1, r.d2));
  const yMax = Math.max(...ys.filter(Number.isFinite).slice(2)) * 1.1 || 1;
  const X = (x: number) => L + (x / xMax) * (w - L - R);
  const Y = (y: number) => top + (1 - Math.min(y, yMax) / yMax) * (h - top - bottom);
  const pts = xs.map((x, i) => `${X(x)},${Y(ys[i]!)}`).join(' ');
  const tail = xs.filter((x) => x >= r.crit);
  const area = tail.length ? `M${X(r.crit)},${Y(0)} ${tail.map((x) => `L${X(x)},${Y(fPdf(x, r.d1, r.d2))}`).join(' ')} L${X(xMax)},${Y(0)} Z` : '';
  const fx = Math.min(r.f, xMax);
  return (
    <Svg width={w} height={h}>
      <G>
        {area ? <Path d={area} fill={c.danger} fillOpacity={0.25} /> : null}
        <Line x1={L} y1={Y(0)} x2={w - R} y2={Y(0)} stroke={c.text} strokeWidth={1} />
        <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={3} />
        <Line x1={X(r.crit)} y1={top} x2={X(r.crit)} y2={Y(0)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="4 4" />
        <Line x1={X(fx)} y1={top} x2={X(fx)} y2={Y(0)} stroke={c.secondary} strokeWidth={2.5} />
        <SvgText x={X(r.crit)} y={h - bottom + 16} fontSize={11} fill={c.text} textAnchor="middle">
          {showFTest(r.crit)}
        </SvgText>
        <SvgText x={X(fx)} y={top + 10} fontSize={11} fontWeight="bold" fill={c.text} textAnchor={fx > xMax * 0.8 ? 'end' : 'start'} dx={fx > xMax * 0.8 ? -4 : 4}>
          {`F = ${showFTest(r.f)}${r.f > xMax ? ' →' : ''}`}
        </SvgText>
        <SvgText x={L} y={h - bottom + 16} fontSize={11} fill={c.text}>
          0
        </SvgText>
      </G>
    </Svg>
  );
}

/** The two sample standard deviations side by side. */
function Spread({ r }: { r: FTestResult }) {
  const { c } = useTheme();
  const s = [Math.sqrt(r.input.v1), Math.sqrt(r.input.v2)];
  const max = Math.max(...s);
  return (
    <Svg width={280} height={70}>
      <G>
        {s.map((v, i) => (
          <G key={i}>
            <SvgText x={0} y={22 + i * 30} fontSize={11} fill={c.text}>
              {`Sample ${i + 1}`}
            </SvgText>
            <Rect x={64} y={10 + i * 30} width={Math.max(2, (v / max) * 150)} height={16} fill={i ? c.warning : c.accent} fillOpacity={0.5} stroke={i ? c.warning : c.accent} strokeWidth={1.5} />
            <SvgText x={70 + (v / max) * 150} y={22 + i * 30} fontSize={11} fill={c.text}>
              {`s = ${showFTest(v)}`}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function FTestLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<FTestMode>(e0.mode);
  const [fields, setFields] = useState<Fields>(e0.fields);
  const [tail, setTail] = useState<FTestTail>(e0.tail);
  const [alpha, setAlpha] = useState<FTestAlpha>(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseFTest(mode, fields, tail, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FTestResult>(() => solveFTest(parseFTest(e0.mode, e0.fields, e0.tail, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFTest(parsed.values));
  const r = last;
  const set = (k: keyof Fields) => (v: string) => setFields((f) => ({ ...f, [k]: v }));
  const field = (label: string, k: keyof Fields, id: string, numeric = true) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={fields[k]} onChangeText={set(k)} keyboardType={numeric ? 'numbers-and-punctuation' : 'default'} autoCorrect={false} testID={id} />
    </View>
  );

  return (
    <Screen title="F-test for two variances" subtitle="Do two normal populations have the same spread? The variance ratio, critical value, p-value, decision and a confidence interval." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && tail === e.tail && alpha === e.alpha && JSON.stringify(fields) === JSON.stringify(e.fields)}
                  onPress={() => {
                    setMode(e.mode);
                    setFields(e.fields);
                    setTail(e.tail);
                    setAlpha(e.alpha);
                  }}
                  testID={`ft-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Raw data" selected={mode === 'data'} onPress={() => setMode('data')} testID="ft-mode-data" />
              <Chip label="n and s of each sample" selected={mode === 'summary'} onPress={() => setMode('summary')} testID="ft-mode-summary" />
            </Row>
            {mode === 'data' ? (
              <Stack gap={space.sm}>
                {field('Sample 1 values', 'data1', 'ft-data1', false)}
                {field('Sample 2 values', 'data2', 'ft-data2', false)}
              </Stack>
            ) : (
              <Stack gap={space.sm}>
                <Row wrap gap={space.sm}>
                  {field('n1', 'n1', 'ft-n1')}
                  {field('s1 (standard deviation)', 's1', 'ft-s1')}
                </Row>
                <Row wrap gap={space.sm}>
                  {field('n2', 'n2', 'ft-n2')}
                  {field('s2 (standard deviation)', 's2', 'ft-s2')}
                </Row>
              </Stack>
            )}
            <Row wrap gap={space.xs}>
              <Chip label="σ1² ≠ σ2² (two-tailed)" selected={tail === 'two'} onPress={() => setTail('two')} testID="ft-tail-two" />
              <Chip label="σ1² > σ2² (one-tailed)" selected={tail === 'greater'} onPress={() => setTail('greater')} testID="ft-tail-greater" />
            </Row>
            <Row wrap gap={space.xs}>
              {FTEST_ALPHAS.map((a) => (
                <Chip key={a} label={`α = ${a}`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`ft-alpha-${a}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ft-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ft-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line) => (
                <T key={line.id} variant="small" testID={`ft-${line.id}`}>
                  {line.text}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The F distribution with (${r.d1}, ${r.d2}) degrees of freedom`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`F = ${showFTest(r.f)}; the rejection region starts at ${showFTest(r.crit)}. ${r.reject ? 'F falls in it.' : 'F is outside it.'}`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="F density" />
              <LegendItem color={c.danger} mark="■" label={r.input.tail === 'two' ? 'Rejection region (α/2, upper tail)' : 'Rejection region (α)'} />
              <LegendItem color={c.secondary} mark="┃" label="Your F" />
            </Row>
            <T variant="h3">Spread of each sample</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Standard deviations: sample 1 ${showFTest(Math.sqrt(r.input.v1))}, sample 2 ${showFTest(Math.sqrt(r.input.v2))}.`}>
              <Spread r={r} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'s² = Σ(x − x̄)² ÷ (n − 1). F = s1² ÷ s2² with (n1 − 1, n2 − 1) degrees of freedom.'}</T>
            <T variant="small">{'Two-tailed: put the larger variance on top so F ≥ 1 and compare with the upper α/2 point; tables give only upper points. One-tailed (σ1² > σ2²): compare s1² ÷ s2² with the upper α point.'}</T>
            <T variant="small">{'The F-test is often run before a pooled t-test, which assumes equal variances.'}</T>
            <T variant="caption" tone="faint">
              {'Assumes both populations are normal and the samples independent; the F-test is very sensitive to non-normal data (Levene’s test is more robust). Critical values and p-values are computed, not read from a table.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ftest" />
      </Stack>
    </Screen>
  );
}
