import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtWilcoxon, parseWilcoxon, solveWilcoxon, wilcoxonCounts, type WilcoxonResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; a: string; b: string; alpha: string }[] = [
  { label: 'Classic 10 pairs (a zero, a tie)', a: '125 115 130 140 140 115 140 125 140 135', b: '110 122 125 120 140 124 123 137 135 145', alpha: '0.05' },
  { label: 'Scores after vs before coaching', a: '72 68 80 75 64 70 77 69', b: '66 65 72 76 60 61 70 64', alpha: '0.05' },
  { label: 'One sample: median 7.5?', a: '8.1 7.4 9.0 6.8 7.9 8.6 7.2 8.8 9.3 7.7 8.4 7.0', b: '7.5', alpha: '0.05' },
  { label: 'Ratings, 22 pairs', a: '5 4 3 5 4 2 4 3 5 4 3 4 5 2 4 3 4 5 3 4 2 5', b: '4 4 4 3 3 3 3 4 3 3 4 3 3 3 3 3 3 3 3 3 3 3', alpha: '0.01' },
];

const f = fmtWilcoxon;

/** One bar per nonzero difference, smallest |d| at the top: right for positive, left for negative, with its rank. */
function DiffBars({ r, width }: { r: WilcoxonResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const rowH = r.ranked.length > 14 ? 13 : 18;
  const top = 6;
  const h = top + r.ranked.length * rowH + 8;
  const mid = w / 2;
  const half = w / 2 - 70;
  const max = Math.max(...r.ranked.map((p) => Math.abs(p.d)));
  return (
    <Svg width={w} height={h}>
      {r.ranked.map((p, i) => {
        const y = top + i * rowH;
        const len = (Math.abs(p.d) / max) * half;
        const pos = p.d > 0;
        const col = pos ? c.accent : c.secondary;
        const tied = r.ranked.filter((q) => q.rank === p.rank).length > 1;
        return (
          <G key={`d-${p.index}`}>
            <Rect x={pos ? mid : mid - len} y={y + 2} width={Math.max(1, len)} height={rowH - 5} fill={col} fillOpacity={0.35} stroke={col} strokeWidth={1.2} />
            <SvgText x={pos ? mid + len + 4 : mid - len - 4} y={y + rowH - 5} fontSize={9} textAnchor={pos ? 'start' : 'end'} fill={c.text}>
              {f(p.d)}
            </SvgText>
            <SvgText x={pos ? 4 : w - 4} y={y + rowH - 5} fontSize={9} fontWeight={tied ? 'bold' : 'normal'} textAnchor={pos ? 'start' : 'end'} fill={tied ? c.warning : c.text}>
              {`#${p.index} rank ${f(p.rank!)}`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={mid} y1={top - 2} x2={mid} y2={h - 4} stroke={c.border} strokeWidth={1.5} />
    </Svg>
  );
}

/** Exact distribution of W+ (bars), or the standard normal curve, with the two tails beyond the observed value. */
function NullChart({ r, width }: { r: WilcoxonResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 150;
  const left = 12;
  const right = w - 12;
  const top = 12;
  const bottom = h - 26;
  if (r.pExact !== null) {
    const counts = wilcoxonCounts(r.n);
    const max = Math.max(...counts);
    const total = (r.n * (r.n + 1)) / 2;
    const bw = (right - left) / counts.length;
    return (
      <Svg width={w} height={h}>
        {counts.map((v, k) => {
          const inTail = k <= r.t || k >= total - r.t;
          const bh = (v / max) * (bottom - top);
          return <Rect key={`b-${k}`} x={left + k * bw + 0.25} y={bottom - bh} width={Math.max(0.8, bw - 0.5)} height={bh} fill={inTail ? c.danger : c.secondary} fillOpacity={inTail ? 0.55 : 0.3} stroke={inTail ? c.danger : c.secondary} strokeWidth={0.6} />;
        })}
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text}>
          0
        </SvgText>
        <SvgText x={right} y={bottom + 14} fontSize={9} textAnchor="end" fill={c.text}>
          {`${total}`}
        </SvgText>
        <SvgText x={(left + right) / 2} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
          {`W+ if H0 is true (all 2^${r.n} sign patterns equally likely)`}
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

export default function WilcoxonLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [alpha, setAlpha] = useState(e0.alpha);
  const [width, setWidth] = useState(320);
  const parsed = parseWilcoxon(a, b, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WilcoxonResult>(() => solveWilcoxon(parseWilcoxon(e0.a, e0.b, e0.alpha).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWilcoxon(parsed.values));
  const r = last;

  return (
    <Screen title="Wilcoxon signed-rank test" subtitle="Paired samples, or one sample against a claimed median, without assuming a normal distribution: rank the differences by size and add the ranks by sign." back>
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
                  testID={`wsr-example-${k}`}
                />
              ))}
            </Row>
            <Input label="Sample A (2 to 30 numbers)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="wsr-a" />
            <Input label="Sample B (one per pair, or a single claimed median)" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="wsr-b" />
            <Input label="Significance level α (two-sided)" value={alpha} onChangeText={setAlpha} keyboardType="decimal-pad" testID="wsr-alpha" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wsr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="wsr-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">1. Differences d = A − B, ranked by size</T>
            <T variant="small" testID="wsr-zeros">
              {r.zeros ? `${r.zeros} pair${r.zeros > 1 ? 's have' : ' has'} d = 0 and ${r.zeros > 1 ? 'are' : 'is'} dropped, leaving n = ${r.n}.` : `No zero differences, so n = ${r.n}.`}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Differences from smallest to largest size: ${r.ranked.map((p) => `pair ${p.index} d ${f(p.d)} rank ${f(p.rank!)}`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <DiffBars r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="A larger (d > 0)" />
              <LegendItem color={c.secondary} mark="▮" label="B larger (d < 0)" />
              <LegendItem color={c.warning} mark="=" label="tied |d|, shared mean rank" />
            </Row>
            <T variant="h3">2. Signed rank sums and T</T>
            <MonoTable
              label="Signed rank sums"
              header={['Sign', 'Count', 'Rank sum']}
              rows={[
                ['+', String(r.ranked.filter((p) => p.d > 0).length), f(r.wPlus)],
                ['−', String(r.ranked.filter((p) => p.d < 0).length), f(r.wMinus)],
              ]}
              testID="wsr-table"
            />
            <T variant="small" testID="wsr-working">
              {`W+ + W− = n(n + 1)/2 = ${f((r.n * (r.n + 1)) / 2)}, T = min = ${f(r.t)}. Mean n(n + 1)/4 = ${f(r.mean)}, σ = ${f(r.sd)}${r.ties.length ? ` (tie groups of ${r.ties.join(', ')})` : ''}.`}
            </T>
            <T variant="h3">{r.pExact !== null ? '3. Exact distribution of W+' : '3. Normal approximation'}</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.pExact !== null ? `Exact distribution of W+ from 0 to ${(r.n * (r.n + 1)) / 2}; the two tails at or beyond ${f(r.t)} hold p = ${f(r.pExact)}.` : `Standard normal curve with both tails beyond z = ${f(r.z)} shaded; p = ${f(r.pNormal)}.`}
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
            <T variant="small">{'Use it for paired data (the same students before and after, two methods on the same items) or to test one sample’s median. It uses both the sign and the size of each difference, so it has more power than the sign test.'}</T>
            <T variant="small">{'Zero differences are dropped and n shrinks. Tied |d| share the mean of their ranks. Under H0 each rank is equally likely to be + or −, so W+ is symmetric about n(n + 1)/4.'}</T>
            <T variant="small">{'Tables give a critical T: reject when T ≤ the critical value (for n = 8 at 5% two-sided it is 3). For n above about 20, z with the continuity and tie corrections is close.'}</T>
            <T variant="caption" tone="faint">{'Two-sided test only. The exact p is counted when there are no tied |d| and n ≤ 20; otherwise the normal approximation is used. It assumes the differences are symmetric about their median. Independent samples need the Mann–Whitney U test instead.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="wilcoxon" />
      </Stack>
    </Screen>
  );
}
