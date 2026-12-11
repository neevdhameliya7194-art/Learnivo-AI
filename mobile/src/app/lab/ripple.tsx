import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseRipple, rippleBinary, solveRipple, type RippleResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Fields {
  modulus: string;
  clock: string;
  tpd: string;
}
const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Decade counter', f: { modulus: '10', clock: '100', tpd: '10' } },
  { label: 'Mod-6', f: { modulus: '6', clock: '60', tpd: '20' } },
  { label: 'Mod-16, no reset', f: { modulus: '16', clock: '160', tpd: '10' } },
  { label: 'Mod-12 clock divider', f: { modulus: '12', clock: '1000', tpd: '25' } },
  { label: 'Clock too fast', f: { modulus: '10', clock: '30000', tpd: '10' } },
];

/** Ideal timing diagram: the clock and every Q output, each stage changing on the falling edge before it. */
function Timing({ r, width }: { r: RippleResult; width: number }) {
  const { c } = useTheme();
  const n = r.flipflops;
  const N = r.input.modulus;
  const pulses = Math.min(40, 2 * N);
  const left = 34;
  const rowH = 26;
  const top = 8;
  const height = top + (n + 1) * rowH + 18;
  const w = (width - left - 8) / pulses;
  const hi = (row: number) => top + row * rowH + 4;
  const lo = (row: number) => top + row * rowH + rowH - 6;
  // Clock: high for the first half of each period, falling edge at the middle.
  const clk: string[] = [`M${left},${lo(0)}`];
  for (let k = 0; k < pulses; k++) {
    const x0 = left + k * w;
    clk.push(`L${x0},${lo(0)} L${x0},${hi(0)} L${x0 + w / 2},${hi(0)} L${x0 + w / 2},${lo(0)} L${x0 + w},${lo(0)}`);
  }
  // Count after each falling edge k (k = 0 is before the first edge).
  const value = (k: number) => (k <= 0 ? 0 : k % N);
  const wave = (bit: number) => {
    const row = bit + 1;
    const d: string[] = [];
    let prev = -1;
    for (let k = 0; k <= pulses; k++) {
      const v = (value(k) >> bit) & 1;
      const x = k === 0 ? left : left + (k - 1) * w + w / 2;
      const y = v ? hi(row) : lo(row);
      if (prev === -1) d.push(`M${x},${y}`);
      else if (v !== prev) d.push(`L${x},${prev ? hi(row) : lo(row)} L${x},${y}`);
      prev = v;
    }
    d.push(`L${left + pulses * w},${prev ? hi(row) : lo(row)}`);
    return d.join(' ');
  };
  const resets = r.clearInputs.length ? Array.from({ length: pulses }, (_, k) => k + 1).filter((k) => k % N === 0) : [];
  return (
    <Svg width={width} height={height}>
      <G>
        <SvgText x={0} y={lo(0)} fontSize={10} fill={c.text} fontWeight="bold">
          CLK
        </SvgText>
        <Path d={clk.join(' ')} stroke={c.secondary} strokeWidth={1.5} fill="none" />
        {Array.from({ length: n }, (_, bit) => (
          <G key={bit}>
            <SvgText x={0} y={lo(bit + 1)} fontSize={10} fill={c.text} fontWeight="bold">
              {`Q${bit}`}
            </SvgText>
            <Path d={wave(bit)} stroke={bit === n - 1 ? c.warning : c.accent} strokeWidth={2} fill="none" />
          </G>
        ))}
        {resets.map((k) => {
          const x = left + (k - 1) * w + w / 2;
          return <Line key={k} x1={x} y1={top} x2={x} y2={top + (n + 1) * rowH} stroke={c.danger} strokeDasharray="3 3" strokeWidth={1.5} />;
        })}
        <SvgText x={left} y={height - 4} fontSize={9} fill={c.text}>
          {`${pulses} clock pulses${pulses < 2 * N ? ' (first 40)' : ''}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RippleLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseRipple(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RippleResult>(() => solveRipple(parseRipple(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRipple(parsed.values));
  const r = last;
  const n = r.flipflops;
  const N = r.input.modulus;
  const seq = N <= 16 ? r.states.map((v) => rippleBinary(v, n)).join(', ') : `${r.states.slice(0, 8).map((v) => rippleBinary(v, n)).join(', ')}, …, ${r.states.slice(-2).map((v) => rippleBinary(v, n)).join(', ')}`;
  const field = (key: keyof Fields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 110 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`rp-${key}`} />
    </View>
  );

  return (
    <Screen title="Ripple counters" subtitle="Asynchronous mod-N up counters: how many flip-flops, the reset gate, the timing diagram, the largest clock frequency and the divided output." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`rp-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('modulus', 'Modulus N')}
              {field('clock', 'Clock (kHz)')}
              {field('tpd', 'Flip-flop delay tpd (ns)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rp-seq">
              {`Count sequence (Q${n - 1} … Q0): ${seq}, then back to ${rippleBinary(0, n)}.`}
            </T>
            <Stack gap={space.xs}>
              {r.steps.map((s, i) => (
                <T key={i} variant="small" testID="rp-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Timing diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timing diagram of the clock and outputs Q0 to Q${n - 1} for a mod-${N} counter. Q0 changes on every falling clock edge and each later output on the falling edge of the one before.${r.clearInputs.length ? ` Dashed lines mark the clears every ${N} pulses.` : ''} Q${n - 1} completes one cycle every ${N} pulses.`}
            >
              <Timing r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="━" label="Clock" />
              <LegendItem color={c.accent} mark="━" label="Q outputs" />
              <LegendItem color={c.warning} mark="━" label={`Last stage Q${n - 1} (clock ÷ ${N})`} />
              {r.clearInputs.length ? <LegendItem color={c.danger} mark="┊" label="Clear by the NAND gate" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A ripple counter uses toggle (T or JK with J = K = 1) flip-flops; only the first gets the clock, each later one is clocked by the output before it. Negative-edge flip-flops clocked from Q count up; clocked from Q̄ (or positive-edge from Q) they count down.'}</T>
            <T variant="small">{'n = ⌈log₂ N⌉ flip-flops. For a mod-N counter, NAND the Q outputs that are 1 in N and feed the active-low clear: state N appears for a moment, then everything resets.'}</T>
            <T variant="small">{'Delays add up: the outputs settle n·tpd after the clock edge, so fmax = 1/(n·tpd). A synchronous counter clocks every flip-flop together and is faster, at the cost of more gates.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal waveforms: the drawing does not show each stage’s delay or the brief state N. Strobe time, the extra gate and clear delays, and presettable or up/down ripple counters are not covered. Values are shown to four significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ripple" />
      </Stack>
    </Screen>
  );
}
