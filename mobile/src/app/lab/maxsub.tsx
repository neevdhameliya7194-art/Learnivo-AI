import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseMaxSub, showMaxSub, solveMaxSub, type MaxSubResult, type MaxSubRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; text: string }[] = [
  { label: 'Classic: −2 1 −3 4 −1 2 1 −5 4', text: '-2 1 -3 4 -1 2 1 -5 4' },
  { label: 'All negative', text: '-8 -3 -6 -2 -5' },
  { label: 'Stock price changes', text: '13 -3 -25 20 -3 -16 -23 18 20 -7 12 -5 -22 15 -4 7' },
  { label: 'Restart pays off', text: '5 -9 6 -2 3' },
  { label: 'All positive', text: '3 1 4 1 5' },
];

const s = showMaxSub;

/** One bar per element: the current run and the best subarray so far are marked under the bars. */
function Bars({ r, row, width }: { r: MaxSubResult; row: MaxSubRow; width: number }) {
  const { c } = useTheme();
  const a = r.input.a;
  const w = Math.min(Math.max(width, 280), 440);
  const h = 200;
  const left = 8;
  const right = w - 8;
  const top = 16;
  const bottom = h - 54;
  const big = Math.max(1, ...a.map(Math.abs));
  const hasNeg = a.some((v) => v < 0);
  const hasPos = a.some((v) => v > 0);
  const zero = hasNeg && hasPos ? top + ((bottom - top) * big) / (2 * big) : hasNeg ? top : bottom;
  const scale = (hasNeg && hasPos ? (bottom - top) / 2 : bottom - top) / big;
  const step = (right - left) / a.length;
  const bw = Math.max(6, step * 0.7);
  const X = (i: number) => left + step * (i + 0.5);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={zero} x2={right} y2={zero} stroke={c.textMuted} strokeWidth={1} />
      {a.map((v, i) => {
        const seen = i <= row.i;
        const color = v >= 0 ? c.accent : c.danger;
        const y = v >= 0 ? zero - v * scale : zero;
        return (
          <G key={`b-${i}`}>
            <Rect x={X(i) - bw / 2} y={y} width={bw} height={Math.max(1, Math.abs(v) * scale)} fill={color} fillOpacity={seen ? 0.55 : 0.15} stroke={color} strokeWidth={i === row.i ? 2.5 : 1} />
            <SvgText x={X(i)} y={v >= 0 ? y - 3 : y + Math.abs(v) * scale + 10} fontSize={9} textAnchor="middle" fill={c.text}>
              {s(v)}
            </SvgText>
            <SvgText x={X(i)} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
              {String(i)}
            </SvgText>
          </G>
        );
      })}
      <Line x1={X(row.curStart) - bw / 2} y1={bottom + 24} x2={X(row.i) + bw / 2} y2={bottom + 24} stroke={c.secondary} strokeWidth={4} />
      <SvgText x={X(row.curStart) - bw / 2} y={bottom + 36} fontSize={9} fontWeight="bold" fill={c.text}>
        {`run ${s(row.cur)}`}
      </SvgText>
      <Line x1={X(row.bestL) - bw / 2} y1={bottom + 42} x2={X(row.bestR) + bw / 2} y2={bottom + 42} stroke={c.warning} strokeWidth={4} />
      <SvgText x={Math.min(X(row.bestL) - bw / 2, right - 60)} y={bottom + 54} fontSize={9} fontWeight="bold" fill={c.text}>
        {`best ${s(row.best)}`}
      </SvgText>
    </Svg>
  );
}

/** Prefix sums P[0..n]: the best subarray runs from the lowest point before the highest rise. */
function PrefixChart({ r, width }: { r: MaxSubResult; width: number }) {
  const { c } = useTheme();
  const P = r.prefix;
  const w = Math.min(Math.max(width, 280), 440);
  const h = 150;
  const left = 30;
  const right = w - 12;
  const top = 14;
  const bottom = h - 22;
  const lo = Math.min(...P);
  const hi = Math.max(...P);
  const spanY = hi - lo || 1;
  const X = (k: number) => left + (k / (P.length - 1 || 1)) * (right - left);
  const Y = (v: number) => bottom - ((v - lo) / spanY) * (bottom - top);
  const from = r.bestL;
  const to = r.bestR + 1;
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
      <Polyline points={P.map((v, k) => `${X(k).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Line x1={X(to)} y1={Y(P[from]!)} x2={X(to)} y2={Y(P[to]!)} stroke={c.warning} strokeWidth={2.5} />
      <Line x1={X(from)} y1={Y(P[from]!)} x2={X(to)} y2={Y(P[from]!)} stroke={c.warning} strokeWidth={1} strokeDasharray="2 2" />
      <Circle cx={X(from)} cy={Y(P[from]!)} r={4.5} fill={c.danger} />
      <Circle cx={X(to)} cy={Y(P[to]!)} r={4.5} fill={c.accent} />
      <SvgText x={X(to) + 5} y={(Y(P[from]!) + Y(P[to]!)) / 2 + 3} fontSize={10} fontWeight="bold" fill={c.text}>
        {`+${s(r.best)}`}
      </SvgText>
      <SvgText x={left - 4} y={Y(hi) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        {s(hi)}
      </SvgText>
      <SvgText x={left - 4} y={Y(lo) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        {s(lo)}
      </SvgText>
      <SvgText x={left} y={h - 4} fontSize={9} fill={c.text}>
        {`prefix sums P[0..${P.length - 1}]; best = P[${to}] − P[${from}]`}
      </SvgText>
    </Svg>
  );
}

export default function MaxSubLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseMaxSub(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MaxSubResult>(() => solveMaxSub(parseMaxSub(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMaxSub(parsed.values));
  const r = last;
  const st = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[st.index]!;

  return (
    <Screen title="Kadane's maximum subarray" subtitle="The largest sum of a contiguous run of numbers, found in one pass: at each element, extend the running sum or start again." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ms-example-${k}`} />
              ))}
            </Row>
            <Input label="Array (whole numbers, up to 20)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="ms-array" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ms-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ms-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The scan</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After a[${row.i}]: the running subarray a[${row.curStart}..${row.i}] sums to ${s(row.cur)}; the best so far is a[${row.bestL}..${row.bestR}] with ${s(row.best)}.`}
              style={{ alignItems: 'center' }}
            >
              <Bars r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="positive" />
              <LegendItem color={c.danger} mark="▮" label="negative" />
              <LegendItem color={c.secondary} mark="—" label="running subarray (cur)" />
              <LegendItem color={c.warning} mark="—" label="best so far" />
            </Row>
            <StepControls s={st} note={`${st.index + 1}. ${row.note}`} />
            <T variant="small" testID="ms-state">{`cur = ${s(row.cur)}, best = ${s(row.best)} (a[${row.bestL}..${row.bestR}])`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Kadane's scan"
              header={['i', 'a[i]', 'choice', 'cur', 'best', 'best run']}
              rows={r.rows.map((x) => [String(x.i), s(x.value), x.choice, s(x.cur), s(x.best), `${x.bestL}..${x.bestR}`])}
              testID="ms-table"
            />
            <T variant="h3">Prefix-sum view</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Prefix sums ${r.prefix.map(s).join(', ')}. The best subarray is the biggest rise from a low point to a later high point: P[${r.bestR + 1}] − P[${r.bestL}] = ${s(r.best)}.`}
              style={{ alignItems: 'center' }}
            >
              <PrefixChart r={r} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'cur is the best sum of a subarray that ends exactly here. A negative cur can only make the next sum smaller, so drop it and start again; otherwise extend it. The answer is the largest cur ever seen.'}</T>
            <T variant="small">{'One pass, O(n) time and O(1) extra space. Trying every subarray takes n(n + 1)/2 sums (O(n²), or O(n³) done naively); divide and conquer takes O(n log n).'}</T>
            <T variant="small">{'With prefix sums P, a subarray sum is P[r] − P[l]: the best subarray is the largest rise of P from a low point to a later high point, the same idea as the best day to buy and sell a share.'}</T>
            <T variant="caption" tone="faint">{'Subarrays here are contiguous and non-empty, so an all-negative array gives its largest element; some books allow the empty subarray (sum 0). On a tie the earliest best subarray is kept. Indices are 0-based. Two-dimensional and circular versions are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="maxsub" />
      </Stack>
    </Screen>
  );
}
