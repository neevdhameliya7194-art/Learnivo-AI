import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { nhSub, parseNhRec, showLinRec, solveNhRec, type NhRecResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'f(n) = 7ⁿ', c1: '5', c2: '-6', f: '7^n', a0: '1', a1: '2', n: '8' },
  { label: '2ⁿ is a root', c1: '5', c2: '-6', f: '2^n', a0: '1', a1: '0', n: '8' },
  { label: 'Double root 3', c1: '6', c2: '-9', f: '3^n', a0: '1', a1: '1', n: '8' },
  { label: 'Fibonacci + n + 1', c1: '1', c2: '1', f: 'n + 1', a0: '0', a1: '1', n: '10' },
];

/** The terms aₙ as dots, with the homogeneous and particular parts of the closed form as lines. */
function TermChart({ r, width }: { r: NhRecResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 440));
  const h = 200;
  const left = 12;
  const right = w - 12;
  const top = 14;
  const bottom = h - 24;
  const all = [...r.terms, ...r.homPart, ...r.partPart, 0];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const N = r.terms.length - 1;
  const X = (k: number) => left + ((right - left) * k) / N;
  const Y = (v: number) => bottom - ((bottom - top) * (v - lo)) / span;
  const pts = (xs: number[]) => xs.map((v, k) => `${X(k)},${Y(v)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.border} strokeWidth={1.5} />
        <Polyline points={pts(r.homPart)} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={pts(r.partPart)} fill="none" stroke={c.warning} strokeWidth={2} />
        {r.terms.map((v, k) => (
          <G key={k}>
            <Circle cx={X(k)} cy={Y(v)} r={4.5} fill={c.accent} stroke={c.text} strokeWidth={0.8} />
            <SvgText x={X(k)} y={h - 8} fontSize={10} fill={c.text} textAnchor="middle">
              {String(k)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function NhRecLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [c1, setC1] = useState(e0.c1);
  const [c2, setC2] = useState(e0.c2);
  const [f, setF] = useState(e0.f);
  const [a0, setA0] = useState(e0.a0);
  const [a1, setA1] = useState(e0.a1);
  const [n, setN] = useState(e0.n);
  const [width, setWidth] = useState(320);
  const parsed = parseNhRec(c1, c2, f, a0, a1, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NhRecResult>(() => solveNhRec(parseNhRec(e0.c1, e0.c2, e0.f, e0.a0, e0.a1, e0.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNhRec(parsed.values));
  const r = last;
  const { c1: C1, c2: C2 } = r.input;
  const recText = `aₙ = ${showLinRec(C1)}·aₙ₋₁ ${C2 < 0 ? '−' : '+'} ${showLinRec(Math.abs(C2))}·aₙ₋₂ + ${r.fText}`;

  return (
    <Screen title="Non-homogeneous recurrences" subtitle="Solve aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ + f(n): the homogeneous solution, the trial form of the particular solution, its coefficients and the constants from a0 and a1." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={c1 === e.c1 && c2 === e.c2 && f === e.f && a0 === e.a0 && a1 === e.a1 && n === e.n}
                  onPress={() => {
                    setC1(e.c1);
                    setC2(e.c2);
                    setF(e.f);
                    setA0(e.a0);
                    setA1(e.a1);
                    setN(e.n);
                  }}
                  testID={`nh-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="c1" value={c1} onChangeText={setC1} keyboardType="numbers-and-punctuation" testID="nh-c1" />
              </View>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="c2" value={c2} onChangeText={setC2} keyboardType="numbers-and-punctuation" testID="nh-c2" />
              </View>
            </Row>
            <Input label="f(n), such as 3·2^n + n − 1" value={f} onChangeText={setF} autoCapitalize="none" autoCorrect={false} testID="nh-f" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="a0" value={a0} onChangeText={setA0} keyboardType="numbers-and-punctuation" testID="nh-a0" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="a1" value={a1} onChangeText={setA1} keyboardType="numbers-and-punctuation" testID="nh-a1" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Terms up to n" value={n} onChangeText={setN} keyboardType="number-pad" testID="nh-n" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'f(n) may have a polynomial part up to n^2 and terms k·s^n with up to two bases s between −10 and 10. Put a × (or *) between a number and s^n: 3·2^n.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="small" tone="muted" testID="nh-rec">
              {recText}
            </T>
            <T variant="h3" testID="nh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Terms a0 to a${r.input.n}: ${r.terms.map(showLinRec).join(', ')}, with the homogeneous and particular parts of the solution.`}>
              <TermChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="aₙ from the recurrence" />
              <LegendItem color={c.secondary} mark="╌" label="Homogeneous part" />
              <LegendItem color={c.warning} mark="━" label="Particular part" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="nh-step-1">
              1. Homogeneous part: {r.characteristic}, {r.repeated ? `a repeated root ${showLinRec(r.roots[0]!)}` : `roots ${r.roots.map(showLinRec).join(' and ')}`}, so aₙ(h) = {r.homogeneous}.
            </T>
            <T variant="small" testID="nh-step-2">
              2. Trial form for f(n) = {r.fText}: aₙ(p) = {r.trial}. {r.trialNote}
            </T>
            <T variant="small" testID="nh-step-3">
              3. Put the trial into the recurrence and match terms: {r.unknowns.length ? r.unknowns.map((u) => `${u.name} = ${showLinRec(u.value)}`).join(', ') : 'nothing to find'}, so aₙ(p) = {r.particular}.
            </T>
            <T variant="small" testID="nh-step-4">
              4. From a0 = {showLinRec(r.input.a0)} and a1 = {showLinRec(r.input.a1)}: A = {showLinRec(r.A)}, B = {showLinRec(r.B)}.
            </T>
            <MonoTable
              label="Terms by the recurrence and by the closed form"
              header={['n', 'aₙ (recurrence)', 'Closed form']}
              rows={r.terms.map((t, k) => [String(k), showLinRec(t), showLinRec(r.closed[k]!)])}
              testID="nh-table"
            />
            <T variant="caption" tone="faint">
              {`Every row agrees, so the closed form is checked against the recurrence up to ${nhSub(r.input.n)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The general solution is the homogeneous solution plus any one particular solution: aₙ = aₙ(h) + aₙ(p). Find the constants A and B last, from a0 and a1 applied to the whole sum.'}</T>
            <T variant="small">{'The trial copies the shape of f(n): a polynomial of the same degree, or P·sⁿ. If s (or 1, for a polynomial) is a characteristic root of multiplicity m, multiply the trial by nᵐ.'}</T>
            <T variant="caption" tone="faint">
              {'Second-order recurrences with real characteristic roots only (the homogeneous recurrence lab handles complex roots). Irrational roots and coefficients are shown to 4 significant figures, but the terms are computed exactly from the recurrence.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nhrec" />
      </Stack>
    </Screen>
  );
}
