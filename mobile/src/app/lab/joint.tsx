import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseJoint, showJoint, solveJoint, type JointResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; xs: string; ys: string; table: string; given: string };
const EXAMPLES: Ex[] = [
  { label: 'Faults and alarms', xs: '0 1 2', ys: '0 1', table: '0.1 0.2; 0.2 0.3; 0.1 0.1', given: '1' },
  { label: 'Independent', xs: '0 1', ys: '0 1 2', table: '0.12 0.18 0.1; 0.18 0.27 0.15', given: '0' },
  { label: 'Zero covariance, still linked', xs: '−1 0 1', ys: '0 1', table: '0 1/3; 1/3 0; 0 1/3', given: '0' },
  { label: 'Positive link', xs: '1 2', ys: '1 2', table: '0.5 0.1; 0.1 0.3', given: '2' },
];

/** The joint table as a grid: tinted by probability, with row and column sums and the first cell that breaks independence. */
function JointGrid({ r, width }: { r: JointResult; width: number }) {
  const { c } = useTheme();
  const { xs, ys, p, given } = r.input;
  const s = showJoint;
  const cols = ys.length + 2;
  const cw = Math.min((width - 4) / cols, 90);
  const ch = 38;
  const left = 2;
  const top = 2;
  const maxP = Math.max(...p.flat(), 0.0001);
  const cx = (k: number) => left + cw * k;
  const cy = (k: number) => top + ch * k;
  const label = (x: number, y: number, text: string, bold = false) => (
    <SvgText x={x} y={y} fontSize={11} fontWeight={bold ? '700' : '400'} textAnchor="middle" fill={c.text}>
      {text}
    </SvgText>
  );
  return (
    <Svg width={width} height={ch * (xs.length + 2) + 4}>
      {label(cx(0) + cw / 2, cy(0) + ch / 2 + 4, 'X \\ Y', true)}
      {ys.map((y, j) => (
        <G key={`h${j}`}>{label(cx(j + 1) + cw / 2, cy(0) + ch / 2 + 4, `Y = ${s(y)}`, true)}</G>
      ))}
      {label(cx(ys.length + 1) + cw / 2, cy(0) + ch / 2 + 4, 'p_X', true)}
      {xs.map((x, i) => (
        <G key={`r${i}`}>
          {i === given ? <Rect x={cx(0) + 1} y={cy(i + 1) + 1} width={cw * cols - 2} height={ch - 2} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 3" /> : null}
          {label(cx(0) + cw / 2, cy(i + 1) + ch / 2 + 4, `X = ${s(x)}`, true)}
          {ys.map((_, j) => {
            const v = p[i]![j]!;
            const bad = r.breaks?.i === i && r.breaks?.j === j;
            return (
              <G key={j}>
                <Rect x={cx(j + 1) + 3} y={cy(i + 1) + 4} width={cw - 6} height={ch - 8} rx={5} fill={c.accent} fillOpacity={0.05 + 0.3 * (v / maxP)} stroke={bad ? c.danger : c.accent} strokeWidth={bad ? 2.5 : 1} />
                {label(cx(j + 1) + cw / 2, cy(i + 1) + ch / 2 + 4, s(v))}
              </G>
            );
          })}
          <Rect x={cx(ys.length + 1) + 3} y={cy(i + 1) + 4} width={cw - 6} height={ch - 8} rx={5} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={1} />
          {label(cx(ys.length + 1) + cw / 2, cy(i + 1) + ch / 2 + 4, s(r.px[i]!), true)}
        </G>
      ))}
      {label(cx(0) + cw / 2, cy(xs.length + 1) + ch / 2 + 4, 'p_Y', true)}
      {ys.map((_, j) => (
        <G key={`m${j}`}>
          <Rect x={cx(j + 1) + 3} y={cy(xs.length + 1) + 4} width={cw - 6} height={ch - 8} rx={5} fill={c.secondary} fillOpacity={0.18} stroke={c.secondary} strokeWidth={1} />
          {label(cx(j + 1) + cw / 2, cy(xs.length + 1) + ch / 2 + 4, s(r.py[j]!), true)}
        </G>
      ))}
      {label(cx(ys.length + 1) + cw / 2, cy(xs.length + 1) + ch / 2 + 4, '1')}
    </Svg>
  );
}

export default function JointLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseJoint(v.xs, v.ys, v.table, v.given);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JointResult>(() => solveJoint(parseJoint(e0.xs, e0.ys, e0.table, e0.given).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJoint(parsed.values));
  const r = last;
  const s = showJoint;
  const { xs, ys, p } = r.input;

  return (
    <Screen title="Joint distributions" subtitle="Two discrete random variables from one table: marginals, covariance, correlation, independence and a conditional distribution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`jd-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Input label="Values of X (rows)" value={v.xs} onChangeText={set('xs')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="jd-xs" />
              </View>
              <View style={{ flex: 1, minWidth: 140 }}>
                <Input label="Values of Y (columns)" value={v.ys} onChangeText={set('ys')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="jd-ys" />
              </View>
            </Row>
            <Input label="p(x, y): one row for each X value, rows separated by ;" value={v.table} onChangeText={set('table')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="jd-table" />
            <Input label="Conditional distribution of Y given X =" value={v.given} onChangeText={set('given')} keyboardType="numbers-and-punctuation" testID="jd-given" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="jd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="jd-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The joint table</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Joint probability table. ${xs.map((x, i) => `X = ${s(x)}: ${ys.map((y, j) => `p(${s(x)}, ${s(y)}) = ${s(p[i]![j]!)}`).join(', ')}, row sum ${s(r.px[i]!)}`).join('. ')}. Column sums ${r.py.map(s).join(', ')}.`}
            >
              <JointGrid r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="p(x, y): darker is more likely" />
              <LegendItem color={c.secondary} mark="Σ" label="Row and column sums (marginals)" />
              <LegendItem color={c.secondary} mark="┅" label={`Row for X = ${s(xs[r.input.given]!)}`} />
              {r.breaks ? <LegendItem color={c.danger} mark="□" label="First cell where p(x, y) ≠ p_X·p_Y" /> : null}
            </Row>
            <MonoTable
              label="Each cell against the product of its marginals"
              header={['x', 'y', 'p(x,y)', 'p_X·p_Y', 'x·y·p']}
              rows={xs.flatMap((x, i) => ys.map((y, j) => [s(x), s(y), s(p[i]![j]!), s(r.px[i]! * r.py[j]!), s(x * y * p[i]![j]!)]))}
              testID="jd-table-out"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Marginals are the row and column sums. X and Y are independent only if p(x, y) = p_X(x)·p_Y(y) in every single cell.'}</T>
            <T variant="small">{'Cov(X, Y) = E[XY] − E[X]·E[Y] and ρ = Cov / (σX·σY), always between −1 and 1. Independent means zero covariance, but zero covariance does not mean independent: ρ only measures a straight-line link.'}</T>
            <T variant="small">{'A conditional distribution is one row divided by its row sum: P(Y = y | X = x) = p(x, y) / p_X(x).'}</T>
            <T variant="caption" tone="faint">
              {'Finite discrete variables only, with 2 to 5 values each. Probabilities must add up to 1 within 0.000001. Continuous joint densities need integrals and are not covered here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="joint" />
      </Stack>
    </Screen>
  );
}
