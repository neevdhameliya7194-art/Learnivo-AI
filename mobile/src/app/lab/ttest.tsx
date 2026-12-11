import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { T_ALPHAS, T_KINDS, T_TAILS, parseT, showT, solveT, tDensity, type TAlpha, type TFields, type TKind, type TResult, type TTail } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; kind: TKind; tail: TTail; alpha: TAlpha; f: TFields };
const BLANK: TFields = { mean1: '', sd1: '', n1: '', mean2: '', sd2: '', n2: '', mu0: '0', first: '', second: '' };
const EXAMPLES: Ex[] = [
  { label: 'Bolt diameter (one sample)', kind: 'one', tail: 'two', alpha: 0.05, f: { ...BLANK, mean1: '0.742', sd1: '0.04', n1: '10', mu0: '0.7' } },
  { label: 'Two teaching methods', kind: 'pooled', tail: 'two', alpha: 0.05, f: { ...BLANK, mean1: '85', sd1: '4', n1: '12', mean2: '80', sd2: '5', n2: '10' } },
  { label: 'Unequal spreads (Welch)', kind: 'welch', tail: 'two', alpha: 0.05, f: { ...BLANK, mean1: '85', sd1: '4', n1: '12', mean2: '80', sd2: '9', n2: '8' } },
  { label: 'Before and after coaching', kind: 'paired', tail: 'greater', alpha: 0.05, f: { ...BLANK, first: '72 75 68 80 77 70', second: '75 79 70 83 76 74' } },
];

/** Student's t density with the rejection region shaded, the observed t marked, and the normal curve dashed for comparison. */
function TCurve({ r, width }: { r: TResult; width: number }) {
  const { c } = useTheme();
  const h = 190;
  const left = 10;
  const right = 10;
  const top = 14;
  const bottom = 34;
  const span = Math.max(4, Math.min(8, Math.ceil(Math.max(Math.abs(r.t), r.critical) + 0.6)));
  const peak = 0.42;
  const x = (t: number) => left + ((t + span) / (2 * span)) * (width - left - right);
  const y = (d: number) => h - bottom - (d / peak) * (h - top - bottom);
  const steps = 160;
  const pts = (f: (t: number) => number, from = -span, to = span) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = from + ((to - from) * i) / steps;
      return `${i === 0 ? 'M' : 'L'}${x(t).toFixed(1)},${y(f(t)).toFixed(1)}`;
    }).join(' ');
  const dens = (t: number) => tDensity(t, r.df);
  const normal = (t: number) => Math.exp(-t * t / 2) / Math.sqrt(2 * Math.PI);
  const area = (from: number, to: number) => (from >= to ? '' : `${pts(dens, from, to)} L${x(to).toFixed(1)},${y(0).toFixed(1)} L${x(from).toFixed(1)},${y(0).toFixed(1)} Z`);
  const tail = r.input.tail;
  const crit = r.critical;
  const regions = [tail !== 'greater' ? area(-span, -crit) : '', tail !== 'less' ? area(crit, span) : ''].filter(Boolean);
  const tShown = Math.max(-span, Math.min(span, r.t));
  const ticks = Array.from({ length: 2 * span + 1 }, (_, i) => i - span).filter((t) => span <= 5 || t % 2 === 0);
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      {ticks.map((t) => (
        <G key={t}>
          <Line x1={x(t)} y1={y(0)} x2={x(t)} y2={y(0) + 4} stroke={c.textMuted} strokeWidth={1} />
          <SvgText x={x(t)} y={y(0) + 15} fontSize={10} textAnchor="middle" fill={c.text}>
            {showT(t)}
          </SvgText>
        </G>
      ))}
      {regions.map((d, i) => (
        <Path key={i} d={d} fill={c.danger} fillOpacity={0.25} stroke="none" />
      ))}
      <Path d={pts(normal)} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
      <Path d={pts(dens)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {[tail !== 'greater' ? -crit : null, tail !== 'less' ? crit : null].map((v, i) =>
        v === null ? null : (
          <G key={`c${i}`}>
            <Line x1={x(v)} y1={y(0)} x2={x(v)} y2={top + 18} stroke={c.danger} strokeWidth={1.5} strokeDasharray="3 3" />
            <SvgText x={x(v)} y={top + 12} fontSize={10} textAnchor="middle" fill={c.text}>
              {showT(v)}
            </SvgText>
          </G>
        ),
      )}
      <Line x1={x(tShown)} y1={y(0)} x2={x(tShown)} y2={top + 26} stroke={c.text} strokeWidth={2.5} />
      <SvgText x={Math.min(width - right - 30, Math.max(left + 30, x(tShown)))} y={h - 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`t = ${showT(r.t)}${Math.abs(r.t) > span ? ' (off the scale)' : ''}`}
      </SvgText>
    </Svg>
  );
}

export default function TTestLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<TKind>(e0.kind);
  const [tail, setTail] = useState<TTail>(e0.tail);
  const [alpha, setAlpha] = useState<TAlpha>(e0.alpha);
  const [f, setF] = useState<TFields>(e0.f);
  const [width, setWidth] = useState(320);
  const set = (key: keyof TFields) => (text: string) => setF((o) => ({ ...o, [key]: text }));
  const parsed = parseT(kind, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TResult>(() => solveT({ ...parseT(e0.kind, e0.f).values!, tail: e0.tail, alpha: e0.alpha }));
  if (parsed.values) {
    const next = { ...parsed.values, tail, alpha };
    if (JSON.stringify(next) !== JSON.stringify(last.input)) setLast(solveT(next));
  }
  const r = last;
  const two = kind === 'pooled' || kind === 'welch';
  const field = (key: keyof TFields, label: string) => (
    <View style={{ flex: 1, minWidth: 100 }}>
      <Input label={label} value={f[key]} onChangeText={set(key)} autoCorrect={false} keyboardType="numbers-and-punctuation" testID={`tt-${key}`} />
    </View>
  );

  return (
    <Screen title="Student's t-test" subtitle="Small samples with σ unknown: one-sample, two-sample (pooled or Welch) and paired t-tests with the p-value and the confidence interval." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && tail === e.tail && alpha === e.alpha && JSON.stringify(f) === JSON.stringify(e.f)}
                  onPress={() => {
                    setKind(e.kind);
                    setTail(e.tail);
                    setAlpha(e.alpha);
                    setF(e.f);
                  }}
                  testID={`tt-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Which test</T>
            <Row wrap gap={space.xs}>
              {T_KINDS.map((k) => (
                <Chip key={k.id} label={k.name} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`tt-kind-${k.id}`} />
              ))}
            </Row>
            {kind === 'paired' ? (
              <>
                <Input label="First measurement of each subject (before)" value={f.first} onChangeText={set('first')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="tt-first" />
                <Input label="Second measurement, same order (after)" value={f.second} onChangeText={set('second')} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="tt-second" />
              </>
            ) : (
              <>
                <Row wrap gap={space.sm}>
                  {field('mean1', two ? 'Mean x̄₁' : 'Sample mean x̄')}
                  {field('sd1', two ? 'Std dev s₁' : 'Std dev s')}
                  {field('n1', two ? 'Size n₁' : 'Size n')}
                </Row>
                {two ? (
                  <Row wrap gap={space.sm}>
                    {field('mean2', 'Mean x̄₂')}
                    {field('sd2', 'Std dev s₂')}
                    {field('n2', 'Size n₂')}
                  </Row>
                ) : null}
              </>
            )}
            <Input
              label={kind === 'one' ? 'Claimed mean μ₀' : kind === 'paired' ? 'Claimed mean difference (usually 0)' : 'Claimed difference μ₁ − μ₂ (usually 0)'}
              value={f.mu0}
              onChangeText={set('mu0')}
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
              testID="tt-mu0"
            />
            <T variant="smallStrong">Alternative hypothesis</T>
            <Row wrap gap={space.xs}>
              {T_TAILS.map((t) => (
                <Chip key={t.id} label={t.name} selected={tail === t.id} onPress={() => setTail(t.id)} testID={`tt-tail-${t.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {T_ALPHAS.map((a) => (
                <Chip key={a} label={`${Math.round(a * 100)}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`tt-alpha-${Math.round(a * 100)}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`tt-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The t distribution with {Number.isInteger(r.df) ? r.df : showT(r.df)} degrees of freedom</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Student's t curve with ${showT(r.df)} degrees of freedom. Rejection region ${r.input.tail === 'two' ? `beyond ±${showT(r.critical)}` : r.input.tail === 'greater' ? `above ${showT(r.critical)}` : `below −${showT(r.critical)}`}. The observed t is ${showT(r.t)}, ${r.reject ? 'inside' : 'outside'} the region.`}
            >
              <TCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label={`t curve, ${showT(r.df)} df`} />
              <LegendItem color={c.secondary} mark="┅" label="Standard normal, for comparison" />
              <LegendItem color={c.danger} mark="■" label={`Rejection region (area ${Math.round(r.input.alpha * 100)}%)`} />
              <LegendItem color={c.text} mark="|" label="Observed t" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Use t instead of z when σ is unknown and estimated by the sample standard deviation s (divisor n − 1). The t curve has heavier tails, so its critical values are larger; with many degrees of freedom it becomes the normal curve.'}</T>
            <T variant="small">{'Pooled: assume both populations have the same variance, df = n₁ + n₂ − 2. Welch: do not assume it; the degrees of freedom come from the Welch–Satterthwaite formula and are usually not whole. Paired: the same subjects measured twice, so test the differences as one sample.'}</T>
            <T variant="caption" tone="faint">
              {'The t-test assumes the data (or the differences) come from a roughly normal population and that the observations are independent. Critical values and p-values here are computed exactly from the t distribution, so they can differ from a printed table in the last digit. The confidence interval is always two-sided.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ttest" />
      </Stack>
    </Screen>
  );
}
