import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseLinRec, showLinRec, solveLinRec, type LinRecResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; c1: string; c2: string; a0: string; a1: string; n: string };
const EXAMPLES: Ex[] = [
  { label: 'Fibonacci', c1: '1', c2: '1', a0: '0', a1: '1', n: '10' },
  { label: 'Repeated root', c1: '4', c2: '-4', a0: '1', a1: '6', n: '8' },
  { label: 'Complex roots', c1: '1', c2: '-1', a0: '1', a1: '2', n: '12' },
  { label: 'Alternating signs', c1: '-1', c2: '6', a0: '2', a1: '1', n: '8' },
];

/** Each term as a stem from zero, so growth, decay, alternation and oscillation are visible. */
function Stems({ r, width }: { r: LinRecResult; width: number }) {
  const { c } = useTheme();
  const t = r.terms;
  const big = Math.max(...t.map((x) => Math.abs(x)), 1e-9);
  const h = 170;
  const mid = h / 2;
  const half = mid - 22;
  const left = 8;
  const step = (width - 16) / t.length;
  const x = (k: number) => left + step * (k + 0.5);
  const y = (v: number) => mid - (v / big) * half;
  const every = Math.ceil(t.length / 12);
  return (
    <Svg width={width} height={h + 18}>
      <Line x1={left} y1={mid} x2={width - 8} y2={mid} stroke={c.text} strokeWidth={1} />
      {t.map((v, k) => (
        <G key={k}>
          <Line x1={x(k)} y1={mid} x2={x(k)} y2={y(v)} stroke={v < 0 ? c.secondary : c.accent} strokeWidth={2} />
          <Circle cx={x(k)} cy={y(v)} r={Math.min(4, step / 3)} fill={v < 0 ? c.secondary : c.accent} />
          {k % every === 0 ? (
            <SvgText x={x(k)} y={h + 12} fontSize={10} textAnchor="middle" fill={c.text}>
              {String(k)}
            </SvgText>
          ) : null}
        </G>
      ))}
      <SvgText x={left} y={12} fontSize={10} fill={c.text}>
        {`top: ${showLinRec(big)}`}
      </SvgText>
      <SvgText x={left} y={h - 2} fontSize={10} fill={c.text}>
        {`bottom: ${showLinRec(-big)}`}
      </SvgText>
    </Svg>
  );
}

export default function LinRecLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseLinRec(v.c1, v.c2, v.a0, v.a1, v.n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LinRecResult>(() => solveLinRec(parseLinRec(e0.c1, e0.c2, e0.a0, e0.a1, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLinRec(parsed.values));
  const r = last;
  const s = showLinRec;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Homogeneous linear recurrences" subtitle="Solve aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ by the characteristic equation: distinct, repeated or complex roots, the constants from a0 and a1, and the closed form." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`lr-example-${i}`} />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {'aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ for n ≥ 2'}
            </T>
            <Row wrap gap={space.sm}>
              {field('c1', 'c1', 'lr-c1')}
              {field('c2', 'c2', 'lr-c2')}
              {field('a0', 'a0', 'lr-a0')}
              {field('a1', 'a1', 'lr-a1')}
              {field('Terms up to n', 'n', 'lr-n')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="lr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The terms</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Stem plot of a0 to a${r.input.n}: ${r.terms.map(s).join(', ')}.`}
            >
              <Stems r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="┃" label="Positive term" />
              <LegendItem color={c.secondary} mark="┃" label="Negative term" />
            </Row>
            <MonoTable label="Each term from the recurrence and from the closed form" header={['n', 'recurrence', 'closed form']} rows={r.terms.map((t, k) => [String(k), s(t), s(r.closed[k]!)])} testID="lr-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Distinct roots: aₙ = A·r1ⁿ + B·r2ⁿ. Repeated root r: aₙ = (A + Bn)·rⁿ. Complex roots ρe^(±iθ): aₙ = ρⁿ(A cos nθ + B sin nθ).'}</T>
            <T variant="small">{'The root with the largest size decides the long-run behaviour: above 1 the terms grow, below 1 they shrink, a negative root makes them alternate, and complex roots make them oscillate.'}</T>
            <T variant="caption" tone="faint">
              {'Second order, homogeneous and constant coefficients only (no f(n) on the right, so no particular solution). Values are decimals with four significant figures, so irrational constants are rounded.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="linrec" />
      </Stack>
    </Screen>
  );
}
