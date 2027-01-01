import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { legendreValues, legFracText, legShow, parseLegendrePoly, solveLegendrePoly, type LegResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  n: string;
  x: string;
  f: string;
}
const EXAMPLES: { label: string; form: Form }[] = [
  { label: 'P3 and x³', form: { n: '3', x: '0.5', f: '1 0 0 0' } },
  { label: 'P2 and a cubic', form: { n: '2', x: '-0.4', f: '2 7 6 4' } },
  { label: 'P6 and x⁴', form: { n: '6', x: '0.9', f: '1 0 0 0 0' } },
];
const show = legShow;
const read = (f: Form) => parseLegendrePoly(f.n, f.x, f.f);

function Curves({ r, width }: { r: LegResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 560));
  const h = 216;
  const { n, x } = r.input;
  const sx = (v: number) => 30 + ((v + 1) / 2) * (w - 44);
  const sy = (v: number) => 10 + ((1 - v) / 2) * (h - 36);
  const rows = Array.from({ length: 121 }, (_, i) => -1 + i / 60).map((t) => ({ t, v: legendreValues(n, t) }));
  const path = (k: number) => rows.map((p, i) => `${i ? 'L' : 'M'}${sx(p.t).toFixed(1)} ${sy(p.v[k]!).toFixed(1)}`).join('');
  const y = r.values[n]!;
  return (
    <Svg width={w} height={h}>
      <G>
        {[-1, 0, 1].map((v) => (
          <G key={v}>
            <Line x1={sx(-1)} y1={sy(v)} x2={sx(1)} y2={sy(v)} stroke={c.border} />
            <SvgText x={24} y={sy(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
              {show(v)}
            </SvgText>
            <Line x1={sx(v)} y1={sy(1)} x2={sx(v)} y2={sy(-1)} stroke={c.border} />
            <SvgText x={sx(v)} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
              {show(v)}
            </SvgText>
          </G>
        ))}
        {Array.from({ length: n }, (_, k) => (
          <Path key={k} d={path(k)} stroke={c.secondary} strokeWidth={1.2} strokeOpacity={0.55} strokeDasharray="4,3" fill="none" />
        ))}
        <Path d={path(n)} stroke={c.accent} strokeWidth={2.6} fill="none" />
        <Line x1={sx(x)} y1={sy(0)} x2={sx(x)} y2={sy(y)} stroke={c.warning} strokeDasharray="3,3" />
        <Circle cx={sx(x)} cy={sy(y)} r={5} fill={c.warning} stroke={c.card} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

export default function LegendrePolyLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = read(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LegResult>(() => solveLegendrePoly(read(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLegendrePoly(parsed.values));
  const r = last;

  return (
    <Screen title="Legendre polynomials" subtitle="Polynomials at right angles to each other on −1 to 1, and how to build any polynomial from them." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={JSON.stringify(form) === JSON.stringify(ex.form)} onPress={() => setForm(ex.form)} testID={`lg-example-${i}`} />
              ))}
            </Row>
            <Input label="n, from 0 to 8" value={form.n} onChangeText={(t) => setForm({ ...form, n: t })} autoCorrect={false} testID="lg-n" />
            <Input label="x, from −1 to 1" value={form.x} onChangeText={(t) => setForm({ ...form, x: t })} autoCorrect={false} testID="lg-x" />
            <Input label="Polynomial f to rewrite: coefficients, highest power first" value={form.f} onChangeText={(t) => setForm({ ...form, f: t })} autoCorrect={false} testID="lg-f" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Curve of P${r.input.n} from x = −1 to 1${r.input.n ? `, with P0 to P${r.input.n - 1} behind it` : ''}. At x = ${show(r.input.x)} it is ${show(r.values[r.input.n]!)}. It ends at ${r.input.n % 2 ? '−1 on the left' : '1 on the left'} and 1 on the right.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label={`P${r.input.n}`} />
              {r.input.n > 0 ? <LegendItem color={c.secondary} mark="- -" label={r.input.n === 1 ? 'P0' : `P0 to P${r.input.n - 1}`} /> : null}
              <LegendItem color={c.warning} mark="●" label="Value at x" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`P${r.input.n}(${show(r.input.x)}) by the recurrence`}</T>
            <View testID="lg-recurrence">
              <Stack gap={space.xs}>
                {r.recurrence.map((t) => (
                  <T key={t} variant="small">
                    {t}
                  </T>
                ))}
              </Stack>
            </View>
            <T variant="small" testID="lg-norm">
              {`The integral of P${r.input.n}² from −1 to 1 is 2/(2 × ${r.input.n} + 1) = ${legFracText(r.norm)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lg-series">{`${r.fText} = ${r.seriesText}`}</T>
            <T variant="small">Start with the highest power: choose the coefficient that matches it, subtract that multiple, and go down.</T>
            <View testID="lg-series-steps">
              <Stack gap={space.xs}>
                {r.seriesSteps.map((t) => (
                  <T key={t} variant="small">
                    {t}
                  </T>
                ))}
              </Stack>
            </View>
            <MonoTable label="Coefficients of the Legendre series" header={['k', 'c_k', 'Decimal']} rows={r.series.map((v, k) => [String(k), legFracText(v), show(v.p / v.q)])} testID="lg-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'n·Pₙ = (2n − 1)·x·Pₙ₋₁ − (n − 1)·Pₙ₋₂\nPₙ = 1/(2ⁿ n!) · dⁿ/dxⁿ (x² − 1)ⁿ\n∫ PₘPₙ dx = 0 if m ≠ n, 2/(2n + 1) if m = n\ncₖ = (2k + 1)/2 · ∫ f Pₖ dx'}
            </T>
            <T variant="small">{"Every Pₙ is 1 at x = 1. Even n gives an even curve and odd n an odd one, so an even f needs only even terms."}</T>
            <T variant="small">{"Pₙ solves (1 − x²)y″ − 2xy′ + n(n + 1)y = 0. That equation comes from Laplace’s equation on a sphere, with x = cos θ."}</T>
            <T variant="small">{"Because the polynomials are orthogonal, each coefficient can be found on its own with the integral. For a polynomial f, matching powers gives the same numbers with less work."}</T>
            <T variant="caption" tone="faint">
              {"The integrals run from −1 to 1. Only polynomials are expanded here, where the series ends; for other functions it goes on for ever. Coefficients are exact fractions, and the values at x are rounded to 4 significant figures."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="legendrepoly" />
      </Stack>
    </Screen>
  );
}
