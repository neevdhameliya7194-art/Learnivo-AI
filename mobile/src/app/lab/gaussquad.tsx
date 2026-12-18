import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { evalExpr, gqErr, gqFix, parseExpr, parseGaussQuad, solveGaussQuad, type GaussQuadResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '1/(1 + x), 0 to 1, 2 points', f: '1/(1+x)', a: '0', b: '1', n: '2' },
  { label: 'e^(−x²), 0 to 1, 3 points', f: 'exp(-x^2)', a: '0', b: '1', n: '3' },
  { label: 'sin x, 0 to π, 4 points', f: 'sin(x)', a: '0', b: 'pi', n: '4' },
  { label: 'x⁵ − 2x, −1 to 2, 3 points (exact)', f: 'x^5 - 2x', a: '-1', b: '2', n: '3' },
];

const trim = (s: string) => s.replace(/\.?0+$/, '');

/**
 * The curve with one bar per Gauss point: bar i is wᵢ·(b − a)/2 wide and f(xᵢ) high, so the bars'
 * total area is the estimate. The bars sit side by side from a and each one contains its own node.
 */
function Plot({ r, step, width }: { r: GaussQuadResult; step: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const h = 210;
  const pad = 22;
  const f = parseExpr(r.input.f).expr!;
  const { a, b } = r.input;
  const xs = Array.from({ length: 161 }, (_, k) => a + ((b - a) * k) / 160);
  const ys = xs.map((x) => evalExpr(f, x)).map((y) => (Number.isFinite(y) ? y : 0));
  const all = [...ys, ...r.points.map((q) => q.fx)];
  const ylo = Math.min(0, ...all);
  const yhi = Math.max(0, ...all) || 1;
  const px = (x: number) => pad + ((x - a) / (b - a)) * (w - 2 * pad);
  const py = (y: number) => h - pad - ((y - ylo) / (yhi - ylo || 1)) * (h - 2 * pad);
  const half = (b - a) / 2;
  const bars = r.points.map((q, k) => {
    const lo = a + half * r.points.slice(0, k).reduce((s, p) => s + p.w, 0);
    return { lo, hi: lo + q.w * half, q };
  });
  const curve = xs.map((x, k) => `${k ? 'L' : 'M'}${px(x).toFixed(1)},${py(ys[k]!).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        {bars.map(({ lo, hi, q }, k) => {
          const top = Math.min(py(q.fx), py(0));
          const ht = Math.abs(py(q.fx) - py(0));
          const on = k === step || step >= r.points.length;
          return <Rect key={k} x={px(lo)} y={top} width={Math.max(1, px(hi) - px(lo))} height={ht} fill={c.accent} fillOpacity={on ? 0.32 : 0.1} stroke={c.accent} strokeWidth={on ? 1.6 : 0.8} />;
        })}
        <Line x1={pad} y1={py(0)} x2={w - pad} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
        <Path d={curve} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        {r.points.map((q, k) => (
          <G key={k}>
            <Line x1={px(q.x)} y1={py(0)} x2={px(q.x)} y2={py(q.fx)} stroke={c.text} strokeWidth={1} strokeDasharray="3,3" />
            <Circle cx={px(q.x)} cy={py(q.fx)} r={k === step ? 6 : 4} fill={c.text} />
            <SvgText x={px(q.x)} y={py(0) + 13} fontSize={10} fill={c.text} textAnchor="middle">
              {`x${k + 1}`}
            </SvgText>
          </G>
        ))}
        <SvgText x={px(a)} y={h - 4} fontSize={11} fill={c.text} textAnchor="start">
          {`a = ${trim(gqFix(a))}`}
        </SvgText>
        <SvgText x={px(b)} y={h - 4} fontSize={11} fill={c.text} textAnchor="end">
          {`b = ${trim(gqFix(b))}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function GaussQuadLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0.f);
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseGaussQuad(f, a, b, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GaussQuadResult>(() => solveGaussQuad(parseGaussQuad(e0.f, e0.a, e0.b, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGaussQuad(parsed.values));
  const r = last;
  const count = r.points.length;
  const s = useStepper(count + 1, JSON.stringify(r.input));
  const i = s.index;
  let running = 0;
  for (let k = 0; k <= Math.min(i, count - 1); k++) running += r.points[k]!.term;
  const half = (r.input.b - r.input.a) / 2;
  const note =
    i < count
      ? `Point ${i + 1} of ${count}: t = ${gqFix(r.points[i]!.t)} maps to x = ${gqFix(r.points[i]!.x)}; w·f(x) = ${gqFix(r.points[i]!.w)} × ${gqFix(r.points[i]!.fx)} = ${gqFix(r.points[i]!.term)}; running sum ${gqFix(running)}.`
      : `All ${count} points: Σ w·f(x) = ${gqFix(r.sum)}, times (b − a)/2 = ${trim(gqFix(half))} gives ${gqFix(r.value)}.`;

  return (
    <Screen title="Gaussian quadrature" subtitle="Pick the sample points as cleverly as the weights: n well-placed points integrate every polynomial up to degree 2n − 1 exactly." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={f === e.f && a === e.a && b === e.b && n === e.n}
                  onPress={() => {
                    setF(e.f);
                    setA(e.a);
                    setB(e.b);
                    setN(e.n);
                  }}
                  testID={`gq-example-${k}`}
                />
              ))}
            </Row>
            <Input label="f(x), such as 1/(1+x), sin(x), exp(-x^2)" value={f} onChangeText={setF} autoCapitalize="none" autoCorrect={false} testID="gq-f" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Lower limit a" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="gq-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Upper limit b" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="gq-b" />
              </View>
            </Row>
            <Input label="Number of Gauss points n (1 to 5)" value={n} onChangeText={setN} keyboardType="number-pad" testID="gq-n" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="gq-compare">
              {`With the same ${count} point${count > 1 ? 's' : ''} equally spaced, ${r.ncName} gives ${gqFix(r.nc)}, an error of ${gqErr(r.ncError)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the points go</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`f(x) from a to b with ${count} Gauss points at x = ${r.points.map((q) => trim(gqFix(q.x))).join(', ')}; the bars have total area ${gqFix(r.value)}.`}
            >
              <Plot r={r} step={i} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="f(x)" />
              <LegendItem color={c.text} mark="●" label="Gauss point (xᵢ, f(xᵢ))" />
              <LegendItem color={c.accent} mark="■" label="bar: width wᵢ·(b − a)/2, height f(xᵢ)" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Nodes, weights and terms</T>
            <MonoTable
              label="Gauss points"
              header={['i', 't', 'w', 'x', 'f(x)', 'w·f(x)']}
              rows={r.points.map((q, k) => [String(k + 1), gqFix(q.t), gqFix(q.w), gqFix(q.x), gqFix(q.fx), gqFix(q.term)])}
              testID="gq-table"
            />
            <T variant="smallStrong">Working</T>
            {r.lines.map((l, k) => (
              <T key={k} variant="small" testID={`gq-line-${k}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Newton–Cotes rules fix n equally spaced points and choose only the weights, so they are exact up to degree n − 1 (n for odd n). Gauss chooses the points too: the n roots of the Legendre polynomial Pₙ, which makes the rule exact up to degree 2n − 1.'}</T>
            <T variant="small">{'Two points: t = ±1/√3, weights 1 and 1. Three points: t = 0 with weight 8/9 and t = ±√0.6 with weight 5/9. Change the interval with x = (b − a)/2 · t + (a + b)/2 and multiply the sum by (b − a)/2.'}</T>
            <T variant="small">{'The points never touch the ends, so the rule copes with an end where f is awkward. It works best for smooth functions; for long or wiggly intervals split them into panels and use the rule on each (composite Gauss).'}</T>
            <T variant="caption" tone="faint">
              {'Values are shown to 6 decimal places. The reference value is composite 5-point Gauss on 400 panels (2000 values of f), so f must be finite on the whole interval, ends included; it is very accurate for smooth f but not a proof. Angles are in radians; ln is the natural log.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gaussquad" />
      </Stack>
    </Screen>
  );
}
