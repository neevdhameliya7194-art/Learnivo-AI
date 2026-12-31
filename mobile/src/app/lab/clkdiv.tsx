import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { CLKDIV_EXAMPLES, fmtClkDiv, parseClkDiv, solveClkDiv, type ClkDivResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { mhz: string; n: string; duty: string };

/** Two output periods: clock, count, the two helper signals and the output. */
function Waves({ r, width }: { r: ClkDivResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 560);
  const cell = (w - 48) / r.clock.length;
  const X = (i: number) => 42 + i * cell;
  const lines = [
    { name: 'clock', v: r.clock, color: c.textMuted, y: 34 },
    ...(r.gate === 'none'
      ? [{ name: 'out', v: r.out, color: c.accent, y: 98 }]
      : [
          { name: 'A', v: r.a, color: c.secondary, y: 98 },
          { name: 'B', v: r.b, color: c.warning, y: 138 },
          { name: 'out', v: r.out, color: c.accent, y: 178 },
        ]),
  ];
  const height = lines[lines.length - 1]!.y + 12;
  const wave = (v: number[], y: number) => v.flatMap((b, i) => [`${X(i)},${y - b * 22}`, `${X(i + 1)},${y - b * 22}`]).join(' ');
  return (
    <Svg width={w} height={height}>
      <G>
        {[0, 1, 2].map((k) => (
          <Line key={k} x1={X(2 * r.input.n * k)} x2={X(2 * r.input.n * k)} y1={6} y2={height - 4} stroke={c.border} strokeWidth={1.4} strokeDasharray="4 4" />
        ))}
        {lines.map((l) => (
          <G key={l.name}>
            <SvgText x={36} y={l.y - 6} fontSize={12} textAnchor="end" fill={c.text}>
              {l.name}
            </SvgText>
            <Polyline points={wave(l.v, l.y)} fill="none" stroke={l.color} strokeWidth={l.name === 'out' ? 3 : 2} />
          </G>
        ))}
        <SvgText x={36} y={60} fontSize={12} textAnchor="end" fill={c.text}>
          count
        </SvgText>
        {r.count.map((v, i) =>
          i % 2 === 0 && (cell >= 7 || v % 3 === 0) ? (
            <SvgText key={i} x={X(i + 1)} y={60} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(v)}
            </SvgText>
          ) : null,
        )}
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'mhz', label: 'Input clock (MHz)' },
  { key: 'n', label: 'Divide by (2 to 12)' },
  { key: 'duty', label: 'Duty cycle wanted (%)' },
];
const pickFields = (e: Fields): Fields => ({ mhz: e.mhz, n: e.n, duty: e.duty });
const START = pickFields(CLKDIV_EXAMPLES[0]!);

export default function ClkDivLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseClkDiv(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClkDivResult>(() => solveClkDiv(parseClkDiv(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveClkDiv(parsed.values));
  const r = last;
  const f = fmtClkDiv;
  const { n } = r.input;

  return (
    <Screen title="Dividing a clock" subtitle="Count the input cycles to make a slower clock, even with an odd ratio." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CLKDIV_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`cdv-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`cdv-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cdv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cdv-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Two periods of the output</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Waveforms. In each period of ${n} input cycles the output is high for ${f(r.halves / 2)}.`} style={{ alignItems: 'center' }}>
              <Waves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="⊓" label="input clock" />
              {r.gate === 'none' ? null : <LegendItem color={c.secondary} mark="A" label="made on the rising edge" />}
              {r.gate === 'none' ? null : <LegendItem color={c.warning} mark="B" label="A, half a cycle later" />}
              <LegendItem color={c.accent} mark="⊓" label="output" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">How it is built</T>
            <T variant="small" testID="cdv-counter">{`A counter runs from 0 to ${n - 1} and starts again. It needs ${r.bits} flip-flop${r.bits === 1 ? '' : 's'}, because 2^${r.bits} = ${2 ** r.bits} is enough for ${n} states.`}</T>
            <T variant="small" testID="cdv-build">
              {r.gate === 'none'
                ? `The output is high while the count is below ${r.high}. The rising edge alone is enough.`
                : r.gate === 'or'
                  ? `A is high while the count is below ${r.high}. B copies A on the falling edge. A OR B is high for ${r.high} + 0.5 = ${f(r.halves / 2)} cycles.`
                  : 'A is high for one count. B copies A on the falling edge. A AND B is high only for the half cycle where both are.'}
            </T>
            <T variant="small" testID="cdv-real">{`Duty cycle: ${f(r.halves / 2)} ÷ ${n} = ${f(r.real)}%. With both edges it can change in steps of ${f(100 / (2 * n))}%.`}</T>
            <T variant="small" testID="cdv-times">{`One input cycle lasts ${f(1000 / r.input.mhz)} ns, one output period ${f(1000 / r.outMhz)} ns.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'f(out) = f(in) ÷ n'}
            </T>
            <T variant="small">{'An even n gives a 50% output with the rising edge alone. An odd n needs half a cycle more, so a second flip-flop works on the falling edge.'}</T>
            <T variant="small">{'Never take the output straight from counter gates. They can glitch. Let a flip-flop hold A first.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: ideal signals without delay, and an input clock that is itself high half the time. In a real chip a clock enable is often better than a divided clock, and an FPGA has clock blocks for this. Fractions such as ÷2.5 need other circuits.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="clkdiv" />
      </Stack>
    </Screen>
  );
}
