import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { MULTTEST_EXAMPLES, MULTTEST_METHODS, fmtMultTest, parseMultTest, solveMultTest, type MultTestMethod, type MultTestFields, type MultTestResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 210;

/** Sorted p-values as dots, with the line of the chosen method. */
function Plot({ r, method }: { r: MultTestResult; method: MultTestMethod }) {
  const { c } = useTheme();
  const m = r.rows.length;
  const top = 1.6 * (r.input.alpha / 100);
  const X = (i: number) => 52 + ((i + 0.5) * (W - 60)) / m;
  const Y = (v: number) => H - 26 - (Math.min(v, top) / top) * (H - 44);
  return (
    <Svg width={W} height={H}>
      <G>
        <Line x1={52} y1={Y(0)} x2={W - 4} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
        {[0, r.input.alpha / 100].map((v) => (
          <SvgText key={v} x={47} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {fmtMultTest(v)}
          </SvgText>
        ))}
        <Polyline points={r.rows.map((q, i) => `${X(i)},${Y(q.line[method])}`).join(' ')} fill="none" stroke={c.warning} strokeWidth={2.5} strokeDasharray="6 4" />
        {r.rows.map((q, i) => {
          const above = q.p > top;
          const hit = q.reject[method];
          return (
            <G key={q.test}>
              <Circle cx={X(i)} cy={Y(q.p)} r={6} fill={hit ? c.accent : c.card} stroke={hit ? c.accent : c.textMuted} strokeWidth={2} />
              {above ? (
                <SvgText x={X(i)} y={Y(q.p) - 9} fontSize={11} textAnchor="middle" fill={c.text}>
                  ↑
                </SvgText>
              ) : null}
              <SvgText x={X(i)} y={H - 8} fontSize={11} textAnchor="middle" fill={c.text}>
                {q.test}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const PROMISE: Record<MultTestMethod, string> = {
  none: 'Each test alone has the stated error. Together they have far more.',
  bonferroni: 'The chance of even one false alarm stays at or below the level, for any tests.',
  holm: 'The same promise as Bonferroni, and it never finds fewer results. So there is no reason to prefer Bonferroni except its simplicity.',
  bh: 'A different promise: on average, at most this share of the results you announce are false. It suits a first search through many ideas.',
};

const START = MULTTEST_EXAMPLES[0]!.fields;

export default function MultTestLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MultTestFields>(START);
  const parsed = parseMultTest(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MultTestResult>(() => solveMultTest(parseMultTest(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMultTest(parsed.values));
  const r = last;
  const [method, setMethod] = useState<MultTestMethod>('holm');

  return (
    <Screen title="Many tests at once" subtitle="Test twenty useless ideas and one will look like a discovery. How to guard against it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MULTTEST_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`mlt-example-${i}`} />
              ))}
            </Row>
            <Input label="p-values of all the tests (2 to 15)" value={t.p} onChangeText={(p) => setT({ ...t, p })} autoCorrect={false} testID="mlt-p" />
            <Input label="Significance level (%)" value={t.alpha} onChangeText={(alpha) => setT({ ...t, alpha })} keyboardType="decimal-pad" testID="mlt-alpha" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mlt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mlt-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which results survive?</T>
            <Row wrap gap={space.xs}>
              {MULTTEST_METHODS.map((q) => (
                <Chip key={q.id} label={q.label} selected={method === q.id} onPress={() => setMethod(q.id)} testID={`mlt-method-${q.id}`} />
              ))}
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`Sorted p-values. Significant: ${r.rows.filter((q) => q.reject[method]).map((q) => `test ${q.test}`).join(', ') || 'none'}.`} style={{ alignItems: 'center' }}>
              <Plot r={r} method={method} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="significant" />
              <LegendItem color={c.textMuted} mark="○" label="not significant" />
              <LegendItem color={c.warning} mark="╍" label="line to be under" />
            </Row>
            <T variant="small" tone="muted">
              {'Smallest p-value first; the number below is the test. An arrow means that the value is off the top.'}
            </T>
            <T variant="small" testID="mlt-promise">
              {PROMISE[method]}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Test by test</T>
            <MonoTable label="Each p-value, its line and the adjusted p-value" header={['test', 'p', 'line', 'adjusted', 'result']} rows={r.rows.map((q) => [String(q.test), fmtMultTest(q.p), fmtMultTest(q.line[method]), fmtMultTest(q.adjusted[method]), q.reject[method] ? 'yes' : 'no'])} testID="mlt-table" />
            <T variant="small" testID="mlt-any">{`If nothing at all were going on, ${r.rows.length} independent tests at ${fmtMultTest(r.input.alpha)}% would still give at least one false alarm with a chance of ${fmtMultTest(100 * r.anyFalse)}%.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"Bonferroni: p ≤ α/m\nHolm:       p(i) ≤ α/(m − i + 1), stop at a failure\nBH:         last i with p(i) ≤ i·α/m"}
            </T>
            <T variant="small">{"Decide how many tests you will do before you look, and count all of them, also the ones that found nothing."}</T>
            <T variant="small">{"An adjusted p-value already contains the correction: compare it with the level itself."}</T>
            <T variant="small">{"With Benjamini–Hochberg a value above its own line can still count, when a later one is below its line."}</T>
            <T variant="caption" tone="faint">
              {"Bonferroni and Holm work for any mix of tests. The promise of Benjamini–Hochberg is proved for independent tests and some kinds of dependence. None of them repairs a test whose own assumptions fail."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="multtest" />
      </Stack>
    </Screen>
  );
}
