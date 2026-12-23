import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { Z_ALPHAS, Z_TAILS, parseTestPower, showMean, solveTestPower, testPower, type TestPowerResult, type ZAlpha, type ZTail } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Form = { mu0: string; mu1: string; sigma: string; n: string; want: string; tail: ZTail; alpha: ZAlpha };
const EXAMPLES: (Form & { label: string })[] = [
  { label: 'Too few values', mu0: '50', mu1: '52', sigma: '6', n: '36', want: '80', tail: 'greater', alpha: 0.05 },
  { label: 'Two-tailed', mu0: '100', mu1: '106', sigma: '15', n: '50', want: '80', tail: 'two', alpha: 0.05 },
  { label: 'Small difference', mu0: '500', mu1: '499', sigma: '5', n: '100', want: '90', tail: 'less', alpha: 0.01 },
  { label: 'Wrong side', mu0: '50', mu1: '48', sigma: '6', n: '36', want: '80', tail: 'greater', alpha: 0.05 },
];

const four = (v: number) => String(Number(v.toPrecision(4)) + 0).replace('-', '−');

/** Both curves of the sample mean, with α (rejected although H₀ is true) and β (kept although it is false). */
function Curves({ r, width }: { r: TestPowerResult; width: number }) {
  const { c } = useTheme();
  const { mu0, mu1 } = r.input;
  const h = 230;
  const pad = 10;
  const base = h - 52;
  const lo = Math.min(mu0, mu1) - 3.6 * r.se;
  const hi = Math.max(mu0, mu1) + 3.6 * r.se;
  const x = (v: number) => pad + ((v - lo) / (hi - lo)) * (width - 2 * pad);
  const y = (v: number, mu: number) => base - Math.exp(-0.5 * ((v - mu) / r.se) ** 2) * (base - 30);
  const curve = (mu: number, a: number, b: number) =>
    Array.from({ length: 121 }, (_, i) => {
      const v = a + ((b - a) * i) / 120;
      return `${x(v).toFixed(1)} ${y(v, mu).toFixed(1)}`;
    }).join(' L ');
  const area = (mu: number, a: number, b: number) => {
    const from = Math.max(a, lo);
    const to = Math.min(b, hi);
    return from < to ? `M ${x(from)} ${base} L ${curve(mu, from, to)} L ${x(to)} ${base} Z` : '';
  };
  const limits = [r.low, r.high].filter((v) => Number.isFinite(v) && v > lo && v < hi);
  return (
    <Svg width={width} height={h}>
      <Path d={area(mu1, r.low, r.high)} fill={c.warning} fillOpacity={0.35} />
      {Number.isFinite(r.high) ? <Path d={area(mu0, r.high, Infinity)} fill={c.danger} fillOpacity={0.5} /> : null}
      {Number.isFinite(r.low) ? <Path d={area(mu0, -Infinity, r.low)} fill={c.danger} fillOpacity={0.5} /> : null}
      <Path d={`M ${curve(mu0, lo, hi)}`} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      <Path d={`M ${curve(mu1, lo, hi)}`} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Line x1={pad} y1={base} x2={width - pad} y2={base} stroke={c.textMuted} strokeWidth={1} />
      {[
        { v: mu0, name: 'μ₀' },
        { v: mu1, name: 'μ₁' },
      ].map(({ v, name }) => (
        <G key={name}>
          <SvgText x={x(v)} y={20} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {name}
          </SvgText>
          <Line x1={x(v)} y1={base} x2={x(v)} y2={base + 5} stroke={c.text} strokeWidth={2} />
          <SvgText x={x(v)} y={base + 18} fontSize={11} textAnchor="middle" fill={c.text}>
            {four(v)}
          </SvgText>
        </G>
      ))}
      {limits.map((v) => (
        <G key={v}>
          <Line x1={x(v)} y1={26} x2={x(v)} y2={base + 26} stroke={c.text} strokeWidth={1.5} strokeDasharray="5,4" />
          <SvgText x={Math.max(26, Math.min(width - 26, x(v)))} y={base + 40} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
            {showMean(v, r.se)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function TestPowerLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseTestPower(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveTestPower(parseTestPower(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveTestPower(parsed.values));
  const { input: v } = r;
  const field = (key: 'mu0' | 'mu1' | 'sigma' | 'n' | 'want', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`tp-${key}`} />
    </View>
  );
  const region = v.tail === 'greater' ? `x̄ > ${showMean(r.high, r.se)}` : v.tail === 'less' ? `x̄ < ${showMean(r.low, r.se)}` : `x̄ < ${showMean(r.low, r.se)} or x̄ > ${showMean(r.high, r.se)}`;
  const sizes = [...new Set([Math.max(1, Math.round(v.n / 2)), v.n, v.n * 2, v.n * 4, ...(r.needed ? [r.needed] : [])])].sort((a, b) => a - b);

  return (
    <Screen title="Power of a test" subtitle="A test can miss a real difference. Power is the chance that it does not." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`tp-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('mu0', 'Mean of H₀, μ₀')}
              {field('mu1', 'Real mean, μ₁')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('sigma', 'σ')}
              {field('n', 'Sample size n')}
              {field('want', 'Wanted power (%)')}
            </Row>
            <Row wrap gap={space.xs}>
              {Z_TAILS.map((t) => (
                <Chip key={t.id} label={t.name} selected={f.tail === t.id} onPress={() => setF({ ...f, tail: t.id })} testID={`tp-tail-${t.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {Z_ALPHAS.map((a) => (
                <Chip key={a} label={`α = ${a}`} selected={f.alpha === a} onPress={() => setF({ ...f, alpha: a })} testID={`tp-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Two bell curves around ${four(v.mu0)} and ${four(v.mu1)}. The test rejects for ${region}. Beta is ${four(r.beta)}.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="means if H₀ is true" />
              <LegendItem color={c.accent} mark="—" label="means in reality" />
              <LegendItem color={c.danger} mark="α" label="rejected although true" />
              <LegendItem color={c.warning} mark="β" label="kept although false" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="tp-se">{`Standard error: σ/√n = ${four(v.sigma)}/√${v.n} = ${four(r.se)}.`}</T>
            <T variant="small" testID="tp-region">{`The test rejects H₀ for ${region} (z = ${r.critical}).`}</T>
            <T variant="small" testID="tp-beta">{`The real mean is ${four(v.mu1)}. The chance that x̄ does not get there is β = ${four(r.beta)}, so the power is 1 − β = ${four(r.power)}.`}</T>
            <T variant="small" tone="muted">{`Size of the effect: (μ₁ − μ₀)/σ = ${four(r.effect)}.`}</T>
            <MonoTable label="Power for other sample sizes" header={['n', 'power']} rows={sizes.map((n) => [String(n), `${four(testPower(v, n) * 100)}%`])} testID="tp-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'type 1: H₀ true, rejected    (α)\ntype 2: H₀ false, kept       (β)\npower = 1 − β\nn = ((z_α + z_β)·σ / (μ₁ − μ₀))²'}
            </T>
            <T variant="small">“Not rejected” does not mean “true”. With low power, a real difference is often missed.</T>
            <T variant="small">A smaller α makes β larger, as long as n stays the same. A larger sample makes both curves narrower and the power higher.</T>
            <T variant="small">Half the difference needs four times as many values.</T>
            <T variant="small">Choose the sample size before you collect data. A power of 80% is a common goal.</T>
            <T variant="caption" tone="faint">
              For a z-test: σ is known, and the sample mean follows a normal curve. For a t-test the power is a little lower. The formula for n is for one tail; with two tails use z for α/2. Critical values are rounded as in printed tables. The real mean is not known in practice: use the smallest difference that would matter to you.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="testpower" />
      </Stack>
    </Screen>
  );
}
