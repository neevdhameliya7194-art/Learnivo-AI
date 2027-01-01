import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtMann, mannCounts, parseMann, solveMann, type MannResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; a: string; b: string; alpha: string }[] = [
  { label: 'Small textbook case', a: '19 22 16 29 24', b: '20 11 17 12', alpha: '0.05' },
  { label: 'Two batteries (hours)', a: '1.2 1.5 1.1 1.9 1.4 1.3', b: '2.1 1.8 2.4 1.7 2.2 2.0', alpha: '0.05' },
  { label: 'Ratings with ties', a: '7 3 6 2 4 3 5 5', b: '3 5 6 4 6 5 7 5', alpha: '0.05' },
  { label: 'Two classes, 13 each', a: '85 90 78 92 88 76 95 89 84 91 87 93 80', b: '72 75 81 70 79 74 83 77 71 82 73 78 76', alpha: '0.01' },
];

const f = fmtMann;

/** The pooled sample in rank order: one dot per value, coloured by sample, with tied ranks bracketed. */
function RankStrip({ r, width }: { r: MannResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const n = r.pooled.length;
  const perRow = Math.min(n, Math.max(8, Math.floor((w - 20) / 26)));
  const rows = Math.ceil(n / perRow);
  const step = (w - 20) / perRow;
  const rowH = 62;
  return (
    <Svg width={w} height={rows * rowH + 6}>
      {r.pooled.map((p, i) => {
        const row = Math.floor(i / perRow);
        const cx = 10 + step * (i % perRow) + step / 2;
        const cy = row * rowH + 28;
        const col = p.group === 'A' ? c.accent : c.secondary;
        const tied = r.pooled.filter((q) => q.rank === p.rank).length > 1;
        return (
          <G key={`p-${i}`}>
            <SvgText x={cx} y={cy - 12} fontSize={9} textAnchor="middle" fill={c.text}>
              {f(p.value)}
            </SvgText>
            <Circle cx={cx} cy={cy} r={8} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={2} />
            <SvgText x={cx} y={cy + 3.5} fontSize={9} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {p.group}
            </SvgText>
            <SvgText x={cx} y={cy + 22} fontSize={9} fontWeight={tied ? 'bold' : 'normal'} textAnchor="middle" fill={tied ? c.warning : c.text}>
              {f(p.rank)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** Exact distribution of U_A (bars), or the standard normal curve, with the two tails beyond the observed value. */
function NullChart({ r, width }: { r: MannResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 150;
  const left = 12;
  const right = w - 12;
  const top = 12;
  const bottom = h - 26;
  if (r.pExact !== null) {
    const counts = mannCounts(r.nA, r.nB);
    const max = Math.max(...counts);
    const bw = (right - left) / counts.length;
    const lo = r.u;
    const hi = r.nA * r.nB - r.u;
    return (
      <Svg width={w} height={h}>
        {counts.map((v, u) => {
          const inTail = u <= lo || u >= hi;
          const bh = (v / max) * (bottom - top);
          return <Rect key={`b-${u}`} x={left + u * bw + 0.5} y={bottom - bh} width={Math.max(1, bw - 1)} height={bh} fill={inTail ? c.danger : c.secondary} fillOpacity={inTail ? 0.55 : 0.3} stroke={inTail ? c.danger : c.secondary} strokeWidth={0.8} />;
        })}
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={right} y={bottom + 14} fontSize={9} textAnchor="end" fill={c.text}>
          {`${r.nA * r.nB}`}
        </SvgText>
        <SvgText x={(left + right) / 2} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
          {`U_A if H0 is true (all ${counts.reduce((s, v) => s + v, 0)} orders equally likely)`}
        </SvgText>
      </Svg>
    );
  }
  const zMax = Math.max(4, Math.ceil(r.z + 0.5));
  const X = (z: number) => left + ((z + zMax) / (2 * zMax)) * (right - left);
  const Y = (z: number) => bottom - (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI) / 0.4) * (bottom - top);
  const curve = (a: number, b: number) => {
    const pts: string[] = [];
    for (let k = 0; k <= 60; k++) {
      const z = a + ((b - a) * k) / 60;
      pts.push(`${X(z)},${Y(z)}`);
    }
    return pts;
  };
  return (
    <Svg width={w} height={h}>
      <Path d={`M ${X(-zMax)},${bottom} L ${curve(-zMax, -r.z).join(' L ')} L ${X(-r.z)},${bottom} Z`} fill={c.danger} fillOpacity={0.45} />
      <Path d={`M ${X(r.z)},${bottom} L ${curve(r.z, zMax).join(' L ')} L ${X(zMax)},${bottom} Z`} fill={c.danger} fillOpacity={0.45} />
      <Path d={`M ${curve(-zMax, zMax).join(' L ')}`} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
      <Line x1={X(r.z)} y1={top} x2={X(r.z)} y2={bottom} stroke={c.danger} strokeWidth={1.5} strokeDasharray="3 3" />
      <SvgText x={X(r.z)} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
        {`z = ${f(r.z)}`}
      </SvgText>
      <SvgText x={X(0)} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
        0
      </SvgText>
    </Svg>
  );
}

export default function MannWhitneyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [alpha, setAlpha] = useState(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseMann(a, b, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MannResult>(() => solveMann(parseMann(e0.a, e0.b, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMann(parsed.values));
  const r = last;

  return (
    <Screen title="Mann–Whitney U test" subtitle="Compare two independent samples without assuming a normal distribution: rank everything together, add up the ranks and test U." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && alpha === e.alpha}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setAlpha(e.alpha);
                  }}
                  testID={`mw-example-${k}`}
                />
              ))}
            </Row>
            <Input label="Sample A (2 to 30 numbers)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="mw-a" />
            <Input label="Sample B (2 to 30 numbers)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="mw-b" />
            <Input label="Significance level α (two-sided)" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="mw-alpha" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">1. Rank the pooled values</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Pooled values in rank order: ${r.pooled.map((p) => `${f(p.value)} from ${p.group} rank ${f(p.rank)}`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <RankStrip r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="A" label="sample A" />
              <LegendItem color={c.secondary} mark="B" label="sample B" />
              <LegendItem color={c.warning} mark="=" label="tied, shared mean rank" />
            </Row>
            <T variant="h3">2. Rank sums and U</T>
            <MonoTable
              label="Rank sums and U"
              header={['', 'n', 'Rank sum', 'U']}
              rows={[
                ['A', String(r.nA), f(r.rA), f(r.uA)],
                ['B', String(r.nB), f(r.rB), f(r.uB)],
              ]}
              testID="mw-table"
            />
            <T variant="small" testID="mw-working">
              {`U_A = R_A − nA(nA + 1)/2 = ${f(r.rA)} − ${f((r.nA * (r.nA + 1)) / 2)} = ${f(r.uA)}; U_B = nA·nB − U_A = ${f(r.uB)}. Mean ${f(r.mean)}, σ = ${f(r.sd)}${r.ties.length ? ` (tie groups of ${r.ties.join(', ')})` : ''}.`}
            </T>
            <T variant="h3">{r.pExact !== null ? '3. Exact distribution of U' : '3. Normal approximation'}</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.pExact !== null ? `Exact distribution of U_A from 0 to ${r.nA * r.nB}; the two tails at or beyond ${f(r.u)} and ${f(r.nA * r.nB - r.u)} hold p = ${f(r.pExact)}.` : `Standard normal curve with both tails beyond z = ${f(r.z)} shaded; p = ${f(r.pNormal)}.`}
              style={{ alignItems: 'center' }}
            >
              <NullChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="▮" label={`as extreme as observed: p = ${f(r.pExact ?? r.pNormal)}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'U_A counts, over every pair (a, b), how often the A value is larger (a tie counts ½). U_A + U_B = nA·nB, so only one needs working out; tables use U = the smaller one.'}</T>
            <T variant="small">{'It needs no normal distribution, only independent samples on at least an ordinal scale, so it suits ratings, ranks and skewed data. It tests whether one sample tends to give larger values, not whether the means differ.'}</T>
            <T variant="small">{'For small samples without ties use the exact distribution (or the table of critical U); for larger ones z with the continuity and tie corrections is close.'}</T>
            <T variant="caption" tone="faint">{'Two-sided test only. The exact p is counted when there are no ties and both samples have at most 12 values; otherwise the normal approximation is used. Paired samples need the Wilcoxon signed-rank test instead.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="mannwhitney" />
      </Stack>
    </Screen>
  );
}
