import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRandVar, showRandVar, solveRandVar, type RandVarResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; xs: string; ps: string; a: string; b: string };
const EXAMPLES: Ex[] = [
  { label: 'Defects per board', xs: '0 1 2 3', ps: '0.1 0.3 0.4 0.2', a: '1', b: '2' },
  { label: 'Fair die', xs: '1 2 3 4 5 6', ps: '1/6 1/6 1/6 1/6 1/6 1/6', a: '2', b: '4' },
  { label: 'A game of chance', xs: '−10 0 50', ps: '0.7 0.25 0.05', a: '0', b: '50' },
];

/** The PMF as bars, with the values inside [a, b] picked out and the mean marked. */
function Pmf({ r, width }: { r: RandVarResult; width: number }) {
  const { c } = useTheme();
  const n = r.rows.length;
  const left = 8;
  const plotW = width - 16;
  const slot = plotW / n;
  const barW = Math.min(slot * 0.6, 48);
  const top = 26;
  const base = 150;
  const maxP = Math.max(...r.input.ps, 0.0001);
  const lo = r.input.xs[0]!;
  const hi = r.input.xs[n - 1]!;
  // Place the mean between the bars of the values on either side of it.
  const centre = (i: number) => left + slot * (i + 0.5);
  let meanX = centre(0);
  const after = r.rows.findIndex((row) => row.x > r.mean);
  if (after === -1) meanX = centre(n - 1);
  else if (hi > lo) {
    const j = Math.max(0, after - 1);
    const k = Math.min(j + 1, n - 1);
    const x0 = r.input.xs[j]!;
    const x1 = r.input.xs[k]!;
    meanX = k === j ? centre(j) : centre(j) + ((r.mean - x0) / (x1 - x0)) * (centre(k) - centre(j));
  }
  return (
    <Svg width={width} height={base + 40}>
      <Line x1={left} y1={base} x2={left + plotW} y2={base} stroke={c.text} strokeWidth={1} />
      {r.rows.map((row, i) => {
        const h = (row.p / maxP) * (base - top);
        const colour = row.inRange ? c.accent : c.secondary;
        return (
          <G key={i}>
            <Rect x={centre(i) - barW / 2} y={base - h} width={barW} height={Math.max(h, 0.5)} fill={colour} fillOpacity={0.35} stroke={colour} strokeWidth={1.5} />
            <SvgText x={centre(i)} y={base - h - 5} fontSize={10} textAnchor="middle" fill={c.text}>
              {showRandVar(row.p)}
            </SvgText>
            <SvgText x={centre(i)} y={base + 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showRandVar(row.x)}
            </SvgText>
          </G>
        );
      })}
      <Line x1={meanX} y1={top - 10} x2={meanX} y2={base} stroke={c.text} strokeWidth={1.5} strokeDasharray="4 3" />
      <SvgText x={Math.min(Math.max(meanX, 50), width - 50)} y={base + 32} fontSize={10} textAnchor="middle" fill={c.text}>
        {`mean ${showRandVar(r.mean)}`}
      </SvgText>
    </Svg>
  );
}

export default function RandVarLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseRandVar(v.xs, v.ps, v.a, v.b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RandVarResult>(() => solveRandVar(parseRandVar(e0.xs, e0.ps, e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRandVar(parsed.values));
  const r = last;
  const s = showRandVar;

  return (
    <Screen title="Random variables: PMF, mean and variance" subtitle="A discrete random variable from its probability mass function: the CDF, expected value, variance, median, mode and the chance of a range." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`rv-example-${i}`} />
              ))}
            </Row>
            <Input label="Values of X, separated by spaces" value={v.xs} onChangeText={set('xs')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rv-xs" />
            <Input label="P(X = x) for each value: decimals or fractions such as 1/6" value={v.ps} onChangeText={set('ps')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rv-ps" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Range from a" value={v.a} onChangeText={set('a')} keyboardType="numbers-and-punctuation" testID="rv-a" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="to b" value={v.b} onChangeText={set('b')} keyboardType="numbers-and-punctuation" testID="rv-b" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="rv-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The distribution</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of the PMF: ${r.rows.map((row) => `P(X = ${s(row.x)}) = ${s(row.p)}`).join(', ')}. Mean ${s(r.mean)}.`}
            >
              <Pmf r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label={`Inside ${s(r.input.a)} ≤ x ≤ ${s(r.input.b)}`} />
              <LegendItem color={c.secondary} mark="■" label="Outside the range" />
              <LegendItem color={c.text} mark="┆" label="Mean" />
            </Row>
            <MonoTable label="PMF, CDF and the products for the mean and E[X²]" header={['x', 'p(x)', 'F(x)', 'x·p', 'x²·p']} rows={r.rows.map((row) => [s(row.x), s(row.p), s(row.cdf), s(row.xp), s(row.x2p)])} testID="rv-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A PMF needs every p(x) ≥ 0 and Σ p(x) = 1. The CDF F(x) = P(X ≤ x) is a staircase that climbs from 0 to 1.'}</T>
            <T variant="small">{'E[X] = Σ x·p(x) is the long-run average, not always a value X can take. Var(X) = E[X²] − (E[X])²; adding a constant to X moves the mean but leaves the variance alone.'}</T>
            <T variant="caption" tone="faint">
              {'Finite discrete distributions only, with at most 12 values. Probabilities must add up to 1 within 0.000001. Continuous distributions and named families are in the Probability lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="randvar" />
      </Stack>
    </Screen>
  );
}
