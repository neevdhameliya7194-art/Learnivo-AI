import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { cdfKs, KS_ALPHAS, KS_DISTS, parseKs, showKs, solveKs, type KsAlpha, type KsDist, type KsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; data: string; dist: KsDist; p1: string; p2: string; alpha: KsAlpha }[] = [
  { label: 'Random numbers, U(0, 1)', data: '0.05 0.12 0.18 0.31 0.37 0.44 0.52 0.61 0.73 0.88', dist: 'uniform', p1: '0', p2: '1', alpha: 0.05 },
  { label: 'Exam marks, N(60, 10²)', data: '45 52 55 58 60 61 63 65 66 70 72 48 57 59 62 68 74 53 64 67', dist: 'normal', p1: '60', p2: '10', alpha: 0.05 },
  { label: 'Waiting times, Exp(0.5)', data: '1.8 2.1 2.3 2.4 2.6 2.9 3.1 3.2 3.4 3.8', dist: 'exponential', p1: '0.5', p2: '', alpha: 0.05 },
];

/** The empirical CDF as a staircase, the model CDF as a curve, and the largest gap D. */
function CdfPlot({ r, step, width }: { r: KsResult; step: number; width: number }) {
  const { c } = useTheme();
  const h = 200;
  const { dist, p1, p2 } = r.input;
  const xs = r.rows.map((row) => row.x);
  const lo = Math.min(...xs);
  const hi = Math.max(...xs);
  const pad = (hi - lo) * 0.12 || 1;
  const x0 = lo - pad;
  const x1 = hi + pad;
  const n = r.rows.length;
  const X = (v: number) => 30 + ((v - x0) / (x1 - x0)) * (width - 44);
  const Y = (p: number) => h - 22 - p * (h - 36);
  const curve = Array.from({ length: 161 }, (_, i) => {
    const v = x0 + ((x1 - x0) * i) / 160;
    return `${X(v).toFixed(1)},${Y(cdfKs(dist, p1, p2, v)).toFixed(1)}`;
  }).join(' ');
  // Staircase: flat at (i − 1)/n up to x_i, then up to i/n.
  const stairs: string[] = [`${X(x0).toFixed(1)},${Y(0).toFixed(1)}`];
  r.rows.forEach((row) => {
    stairs.push(`${X(row.x).toFixed(1)},${Y((row.i - 1) / n).toFixed(1)}`);
    stairs.push(`${X(row.x).toFixed(1)},${Y(row.i / n).toFixed(1)}`);
  });
  stairs.push(`${X(x1).toFixed(1)},${Y(1).toFixed(1)}`);
  const big = r.rows[r.at]!;
  const bigTop = r.side === 'plus' ? big.i / n : big.f;
  const bigBottom = r.side === 'plus' ? big.f : (big.i - 1) / n;
  const cur = r.rows[step]!;
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={30} y1={Y(0)} x2={width - 14} y2={Y(0)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={30} y1={Y(1)} x2={width - 14} y2={Y(1)} stroke={c.textFaint} strokeWidth={1} strokeDasharray="3 4" />
        <SvgText x={24} y={Y(0) + 4} fontSize={11} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={24} y={Y(1) + 4} fontSize={11} fill={c.text} textAnchor="end">
          1
        </SvgText>
        <Polyline points={curve} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        <Polyline points={stairs.join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Line x1={X(cur.x)} y1={Y(cur.i / n)} x2={X(cur.x)} y2={Y((cur.i - 1) / n)} stroke={c.text} strokeWidth={6} strokeOpacity={0.25} />
        <Circle cx={X(cur.x)} cy={Y(cur.f)} r={5} fill={c.card} stroke={c.text} strokeWidth={2} />
        <Line x1={X(big.x)} y1={Y(bigTop)} x2={X(big.x)} y2={Y(bigBottom)} stroke={c.danger} strokeWidth={3} />
        <SvgText x={X(big.x) + 6} y={(Y(bigTop) + Y(bigBottom)) / 2 + 4} fontSize={12} fontWeight="bold" fill={c.danger}>
          D
        </SvgText>
      </G>
    </Svg>
  );
}

export default function KsTestLab() {
  const [data, setData] = useState(EXAMPLES[0]!.data);
  const [dist, setDist] = useState<KsDist>(EXAMPLES[0]!.dist);
  const [p1, setP1] = useState(EXAMPLES[0]!.p1);
  const [p2, setP2] = useState(EXAMPLES[0]!.p2);
  const [alpha, setAlpha] = useState<KsAlpha>(EXAMPLES[0]!.alpha);
  const [width, setWidth] = useState(320);
  const { c } = useTheme();
  const parsed = parseKs(data, dist, p1, p2, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KsResult>(() => {
    const e = EXAMPLES[0]!;
    return solveKs(parseKs(e.data, e.dist, e.p1, e.p2, e.alpha).values!);
  });
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKs(parsed.values));
  const r = last;
  const n = r.rows.length;
  const s = useStepper(n, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const info = KS_DISTS.find((d) => d.id === dist)!;
  const note = `x${row.i} = ${showKs(row.x)}: F(x) = ${showKs(row.f)}. Above the curve: ${row.i}/${n} − F = ${showKs(row.plus)}. Below it: F − ${row.i - 1}/${n} = ${showKs(row.minus)}.${s.index === r.at ? ' This is where D is reached.' : ''}`;

  return (
    <Screen title="Kolmogorov–Smirnov test" subtitle="Does your data fit a stated distribution? Compare the empirical CDF with the model's CDF and test the largest gap D." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={data === e.data && dist === e.dist && p1 === e.p1 && p2 === e.p2 && alpha === e.alpha}
                  onPress={() => {
                    setData(e.data);
                    setDist(e.dist);
                    setP1(e.p1);
                    setP2(e.p2);
                    setAlpha(e.alpha);
                  }}
                  testID={`ks-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Data values, separated by spaces or commas" value={data} onChangeText={setData} multiline autoCorrect={false} style={{ minHeight: 80 }} testID="ks-data" />
            <T variant="smallStrong">Model distribution</T>
            <Row wrap gap={space.xs}>
              {KS_DISTS.map((d) => (
                <Chip key={d.id} label={d.name} selected={dist === d.id} onPress={() => setDist(d.id)} testID={`ks-dist-${d.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label={info.p1} value={p1} onChangeText={setP1} keyboardType="numbers-and-punctuation" testID="ks-p1" />
              </View>
              {info.p2 ? (
                <View style={{ flex: 1 }}>
                  <Input label={info.p2} value={p2} onChangeText={setP2} keyboardType="numbers-and-punctuation" testID="ks-p2" />
                </View>
              ) : null}
            </Row>
            <T variant="smallStrong">Significance level α</T>
            <Row wrap gap={space.xs}>
              {KS_ALPHAS.map((a) => (
                <Chip key={a} label={String(a)} selected={alpha === a} onPress={() => setAlpha(a)} testID={`ks-alpha-${a}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ks-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ks-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The empirical CDF of ${n} values as a staircase and the CDF of ${r.model} as a curve; the largest gap D = ${showKs(r.d)} is at x = ${showKs(r.rows[r.at]!.x)}.`}>
              <CdfPlot r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Empirical CDF Fn(x)" />
              <LegendItem color={c.secondary} mark="—" label={`Model CDF, ${r.model}`} />
              <LegendItem color={c.danger} mark="|" label="Largest gap D" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The test</T>
            <T variant="small" testID="ks-dplus">
              {`D+ = max(i/n − F(xᵢ)) = ${showKs(r.dPlus)};  D− = max(F(xᵢ) − (i − 1)/n) = ${showKs(r.dMinus)};  D = ${showKs(r.d)}.`}
            </T>
            <T variant="small" testID="ks-critical">
              {`Critical value at α = ${r.input.alpha}: ${showKs(r.critical)}. ${r.reject ? 'D is larger, so reject the model.' : 'D is smaller, so the model is not rejected.'} p ≈ ${showKs(r.p)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Sort the data. The empirical CDF jumps by 1/n at each value, so check the gap just after each jump (i/n − F) and just before it (F − (i − 1)/n). D is the largest gap.'}</T>
            <T variant="small">{'A large D means the data are unlikely under the model. Not rejecting does not prove the model is right, especially with few points.'}</T>
            <T variant="caption" tone="faint">
              {"The model's parameters must be stated in advance; estimating them from the same data (Lilliefors' case) needs other tables. Critical values and p use Stephens' approximation c(α)/(√n + 0.12 + 0.11/√n), close to the exact tables for n ≥ 5. Continuous models only. Values to 4 significant figures."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kstest" />
      </Stack>
    </Screen>
  );
}
