import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { cauchyAt, CAUCHY_EXAMPLES, fmtCauchy, parseCauchy, solveCauchy, type CauchyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { a: string; b: string; y0: string; d0: string; x: string };

/** The solution from a little left of x = 1 to a little past the chosen x. */
function Curve({ r, width }: { r: CauchyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const [L, top, H, R] = [50, 14, 180, 14];
  const at = r.input.x;
  const [lo, hi] = [Math.min(0.5, at), Math.max(2.5, at * 1.05)];
  const xs = Array.from({ length: 161 }, (_, i) => lo + ((hi - lo) * i) / 160);
  const ys = xs.map((x) => cauchyAt(r, x));
  let [min, max] = [Math.min(0, ...ys), Math.max(0, ...ys)];
  if (max - min < 1e-9) [min, max] = [-1, 1];
  const X = (x: number) => L + ((x - lo) / (hi - lo)) * (w - L - R);
  const Y = (y: number) => top + H - ((y - min) / (max - min)) * H;
  const tick = (v: number) => (
    <SvgText key={v} x={L - 5} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
      {fmtCauchy(Number(v.toPrecision(3)))}
    </SvgText>
  );
  // Labels closer than a line height would overlap.
  const ticks = [0, max, min].filter((v, i, all) => all.slice(0, i).every((u) => Math.abs(Y(u) - Y(v)) > 14));
  return (
    <Svg width={w} height={top + H + 24}>
      <G>
        <Line x1={L} x2={w - R} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.2} />
        <Line x1={L} x2={L} y1={top} y2={top + H} stroke={c.textMuted} strokeWidth={1.2} />
        <Polyline points={xs.map((x, i) => `${X(x).toFixed(1)},${Y(ys[i]!).toFixed(1)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.4} />
        <Circle cx={X(1)} cy={Y(r.input.y0)} r={5} fill={c.secondary} stroke={c.card} strokeWidth={1.6} />
        <Circle cx={X(at)} cy={Y(r.value)} r={6} fill={c.warning} stroke={c.card} strokeWidth={1.6} />
        {ticks.map(tick)}
        {[lo, (lo + hi) / 2, hi].map((x) => (
          <SvgText key={x} x={X(x)} y={top + H + 18} fontSize={11} textAnchor={x === hi ? 'end' : 'middle'} fill={c.textMuted}>
            {fmtCauchy(Number(x.toPrecision(3)))}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ a: e.a, b: e.b, y0: e.y0, d0: e.d0, x: e.x });
const START = pickFields(CAUCHY_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseCauchy(f.a, f.b, f.y0, f.d0, f.x);
  return v.values ? { r: solveCauchy(v.values) } : { error: v.error };
};
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'a', label: 'a, in front of x·y′' },
  { key: 'b', label: 'b, in front of y' },
  { key: 'y0', label: 'y(1)' },
  { key: 'd0', label: 'y′(1)' },
  { key: 'x', label: 'Find y at x =' },
];
const KIND = { real: 'two different real roots', double: 'one double root', complex: 'a complex pair of roots' } as const;

export default function CauchyLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CauchyResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const fm = fmtCauchy;
  const { a, b, y0, d0, x } = r.input;
  const plus = (v: number) => `${v < 0 ? '−' : '+'} ${fm(Math.abs(v))}`;
  const middle = Math.abs(a - 1) < 1e-10 ? '' : ` ${plus(a - 1).replace(/ 1$/, ' ')}m`;
  const roots = r.kind === 'real' ? `m = ${fm(r.p)} and m = ${fm(r.q)}` : r.kind === 'double' ? `m = ${fm(r.p)} twice` : `m = ${fm(r.p)} ± ${fm(r.q)}i`;

  return (
    <Screen title="Cauchy–Euler equation" subtitle="x²y″ + a·xy′ + b·y = 0: each power of x matches a derivative, so powers of x solve it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CAUCHY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`ce-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((q) => (
                <View key={q.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={q.label} value={f[q.key]} onChangeText={(t) => setF({ ...f, [q.key]: t })} autoCorrect={false} testID={`ce-${q.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="ce-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ce-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The solution y against x. It starts from ${fm(y0)} at x = 1 and is ${fm(r.value)} at x = ${fm(x)}.`} style={{ alignItems: 'center' }}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="the solution y(x)" />
              <LegendItem color={c.secondary} mark="●" label="given: y(1)" />
              <LegendItem color={c.warning} mark="●" label={`y(${fm(x)})`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <T variant="small" testID="ce-w1">{`1. Put y = x^m. Then x²y″ = m(m − 1)x^m and xy′ = m·x^m, so m²${middle}${b === 0 ? '' : ` ${plus(b)}`} = 0.`}</T>
            <T variant="small" testID="ce-w2">{`2. The discriminant is (${fm(a)} − 1)² − 4 × (${fm(b)}) = ${fm(r.disc)}: ${KIND[r.kind]}, ${roots}.`}</T>
            <T variant="small" testID="ce-w3">{`3. General solution: ${r.general}.`}</T>
            <T variant="small" testID="ce-w4">
              {`4. At x = 1, ln x = 0 and every power is 1. ${
                r.kind === 'real'
                  ? `C₁ + C₂ = ${fm(y0)} and ${fm(r.p)}·C₁ ${plus(r.q)}·C₂ = ${fm(d0)}`
                  : r.kind === 'double'
                    ? `C₁ = ${fm(y0)} and ${fm(r.p)}·C₁ + C₂ = ${fm(d0)}`
                    : `C₁ = ${fm(y0)} and ${fm(r.p)}·C₁ + ${fm(r.q)}·C₂ = ${fm(d0)}`
              }, so C₁ = ${fm(r.c1)} and C₂ = ${fm(r.c2)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'real:    C₁x^m₁ + C₂x^m₂\ndouble:  x^m(C₁ + C₂ ln x)\ncomplex: x^α(C₁cos(β ln x) + C₂sin(β ln x))'}
            </T>
            <T variant="small">{'With x = e^t the equation gets constant coefficients: y″ + (a − 1)y′ + by = 0 in t. That is where ln x comes from.'}</T>
            <T variant="small">{'Waves in ln x are not evenly spaced in x: each one is a fixed number of times longer than the one before.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: second order, right side 0, and x above 0. For x below 0 use ln |x|. With a right side, add a particular solution, for example by variation of parameters after dividing by x².'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cauchyeuler" />
      </Stack>
    </Screen>
  );
}
