import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { parseNumbers, parsePairs, r4, regression, summarise } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Mode = 'summary' | 'regression';
const DATA = '2, 4, 4, 4, 5, 5, 7, 9';
const PAIRS = '1, 2\n2, 4\n3, 5\n4, 4\n5, 5';

function Figure({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View style={{ minWidth: 96, flexGrow: 1 }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="h3" selectable testID={testID}>
        {value}
      </T>
    </View>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <Card>
      <Stack gap={space.xs}>
        <T variant="h3">Working</T>
        {steps.map((s, i) => (
          <T key={i} variant="small" testID="st-step">
            {i + 1}. {s}
          </T>
        ))}
        <T variant="caption" tone="faint">
          Figures are shown to 4 decimal places; the working keeps full precision.
        </T>
      </Stack>
    </Card>
  );
}

function SummaryMode() {
  const [text, setText] = useState(DATA);
  const parsed = useMemo(() => parseNumbers(text), [text]);
  // The last valid data stays on screen while a mistake is being corrected.
  const [values, setValues] = useState<number[]>(() => parseNumbers(DATA).values!);
  if (parsed.values && parsed.values.join(',') !== values.join(',')) setValues(parsed.values);
  const s = useMemo(() => summarise(values), [values]);
  return (
    <>
      <Card>
        <Input label="Values" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 84 }} hint="Separate the values with commas, spaces or new lines (up to 200)." error={parsed.error} testID="st-data" />
      </Card>
      <Card accent>
        <Stack gap={space.md}>
          <Row wrap gap={space.md}>
            <Figure label="Count n" value={String(s.n)} testID="st-n" />
            <Figure label="Mean" value={r4(s.mean)} testID="st-mean" />
            <Figure label="Median" value={r4(s.median)} testID="st-median" />
            <Figure label="Mode" value={s.modes.length ? s.modes.map(r4).join(', ') : 'None'} testID="st-mode" />
          </Row>
          <Row wrap gap={space.md}>
            <Figure label="Range" value={`${r4(s.range)} (${r4(s.min)} to ${r4(s.max)})`} testID="st-range" />
            <Figure label="Standard deviation σ (population)" value={r4(s.popSd)} testID="st-sd-pop" />
            <Figure label="Standard deviation s (sample)" value={s.sampleSd === null ? 'Needs 2 values' : r4(s.sampleSd)} testID="st-sd-sample" />
          </Row>
          <Row wrap gap={space.md}>
            <Figure label="Variance σ²" value={r4(s.popVariance)} testID="st-var-pop" />
            <Figure label="Variance s²" value={s.sampleVariance === null ? 'Needs 2 values' : r4(s.sampleVariance)} testID="st-var-sample" />
            <Figure label="Quartiles Q1, Q3" value={s.q1 === null || s.q3 === null ? 'Needs 4 values' : `${r4(s.q1)}, ${r4(s.q3)}`} testID="st-quartiles" />
          </Row>
          <T variant="caption" tone="faint">
            Use σ when the values are the whole population and s when they are a sample from it. Textbooks define quartiles in slightly different ways; this uses the medians of the two halves.
          </T>
        </Stack>
      </Card>
      <Steps steps={s.steps} />
    </>
  );
}

function RegressionMode() {
  const [text, setText] = useState(PAIRS);
  const [at, setAt] = useState('6');
  const parsed = useMemo(() => parsePairs(text), [text]);
  const [pairs, setPairs] = useState<[number, number][]>(() => parsePairs(PAIRS).pairs!);
  if (parsed.pairs && parsed.pairs.join(';') !== pairs.join(';')) setPairs(parsed.pairs);
  const r = useMemo(() => regression(pairs), [pairs]);
  const x = /^-?(\d+\.?\d*|\.\d+)$/.test(at.trim()) ? Number(at) : null;
  const xs = pairs.map((p) => p[0]);
  const outside = x !== null && (x < Math.min(...xs) || x > Math.max(...xs));
  return (
    <>
      <Card>
        <Input label="Pairs, one per line: x, y" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 120 }} error={parsed.error} testID="st-pairs" />
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h2" style={{ flex: 1 }} selectable accessibilityLiveRegion="polite" testID="st-r">
              r = {r.r === null ? 'not defined' : r4(r.r)}
            </T>
            {r.r !== null ? <Badge label={`r² = ${r4(r.r ** 2)}`} tone="secondary" /> : null}
          </Row>
          <T variant="small" tone="muted" testID="st-strength">
            {r.strength} Correlation alone does not show that one variable causes the other.
          </T>
          <Figure label="Regression line of y on x (to predict y)" value={r.yOnX?.text ?? 'Not defined: every x is the same'} testID="st-y-on-x" />
          <Figure label="Regression line of x on y (to predict x)" value={r.xOnY?.text ?? 'Not defined: every y is the same'} testID="st-x-on-y" />
        </Stack>
      </Card>
      {r.yOnX ? (
        <Card>
          <Stack gap={space.sm}>
            <Input label="Predict y when x =" value={at} onChangeText={setAt} keyboardType="numbers-and-punctuation" maxLength={12} testID="st-at" />
            {x !== null ? (
              <T variant="bodyStrong" testID="st-predict" accessibilityLiveRegion="polite">
                y ≈ {r4(r.yOnX.a)} + {r4(r.yOnX.b)} × {r4(x)} = {r4(r.yOnX.a + r.yOnX.b * x)}
              </T>
            ) : (
              <T variant="small" tone="danger">
                Type a number for x.
              </T>
            )}
            {outside ? (
              <T variant="small" tone="muted" testID="st-extrapolate">
                {r4(x!)} is outside the data ({r4(Math.min(...xs))} to {r4(Math.max(...xs))}), so this is an extrapolation and may be unreliable.
              </T>
            ) : null}
          </Stack>
        </Card>
      ) : null}
      <Card>
        <Stack gap={space.sm}>
          <T variant="h3">Table of sums</T>
          <MonoTable header={['x', 'y', 'xy', 'x²', 'y²']} rows={[...r.rows, ['Σ ' + r4(r.sx), r4(r.sy), r4(r.sxy), r4(r.sxx), r4(r.syy)]]} label="x, y, xy, x squared and y squared for each pair, with totals in the last row" testID="st-table" />
        </Stack>
      </Card>
      <Steps steps={r.steps} />
    </>
  );
}

export default function StatisticsLab() {
  const [mode, setMode] = useState<Mode>('summary');
  return (
    <Screen title="Statistics" subtitle="Mean, spread, correlation and regression lines for your own data, with the working." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Summary of data" selected={mode === 'summary'} onPress={() => setMode('summary')} testID="st-mode-summary" />
          <Chip label="Correlation and regression" selected={mode === 'regression'} onPress={() => setMode('regression')} testID="st-mode-regression" />
        </Row>
        {mode === 'summary' ? <SummaryMode /> : <RegressionMode />}
      </Stack>
    </Screen>
  );
}
