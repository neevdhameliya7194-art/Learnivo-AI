import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { dacOutput, parseDac, sig4, solveDac, type DacResult, type DacType } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; type: DacType; bits: string; vref: string; r: string; rf: string }[] = [
  { label: '4-bit R-2R, 1011', type: 'r2r', bits: '1011', vref: '10', r: '10', rf: '10' },
  { label: '8-bit R-2R', type: 'r2r', bits: '10000000', vref: '5', r: '10', rf: '10' },
  { label: 'Weighted, Rf = R/2', type: 'weighted', bits: '1011', vref: '10', r: '10', rf: '5' },
  { label: '6-bit weighted', type: 'weighted', bits: '110101', vref: '12', r: '1', rf: '1' },
];

/** |Vout| against the input code: the staircase, with the current input marked. */
function Staircase({ r, width }: { r: DacResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 460));
  const h = 190;
  const left = 44;
  const right = w - 10;
  const top = 12;
  const bottom = h - 30;
  const { type, vref, r: R, rf } = r.input;
  const fs = Math.abs(r.fullScale);
  const X = (d: number) => left + ((right - left) * d) / (r.maxCode + 1);
  const Y = (v: number) => bottom - ((bottom - top) * Math.abs(v)) / fs;
  // Up to 64 steps are drawn one by one; longer staircases are sampled.
  const every = Math.max(1, Math.ceil((r.maxCode + 1) / 64));
  const pts: string[] = [];
  for (let d = 0; d <= r.maxCode; d += every) {
    const v = dacOutput(type, r.n, d, vref, R, rf);
    pts.push(`${X(d)},${Y(v)}`, `${X(d + every)},${Y(v)}`);
  }
  const cx = X(r.code + 0.5);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.border} strokeWidth={1.5} />
        <Polyline points={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
        <Line x1={cx} y1={bottom} x2={cx} y2={Y(r.vout)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />
        <Circle cx={cx} cy={Y(r.vout)} r={5} fill={c.warning} stroke={c.text} strokeWidth={1} />
        <SvgText x={left - 4} y={top + 4} fontSize={9} fill={c.text} textAnchor="end">
          {`${sig4(fs)} V`}
        </SvgText>
        <SvgText x={left - 4} y={bottom + 4} fontSize={9} fill={c.text} textAnchor="end">
          0 V
        </SvgText>
        <SvgText x={left} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="middle">
          0
        </SvgText>
        <SvgText x={right} y={bottom + 14} fontSize={9} fill={c.text} textAnchor="end">
          {String(r.maxCode)}
        </SvgText>
        <SvgText x={(left + right) / 2} y={h - 3} fontSize={9} fill={c.text} textAnchor="middle">
          {'Input code D (|Vout| upwards)'}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function DacLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [type, setType] = useState<DacType>(e0.type);
  const [bits, setBits] = useState(e0.bits);
  const [vref, setVref] = useState(e0.vref);
  const [R, setR] = useState(e0.r);
  const [rf, setRf] = useState(e0.rf);
  const [width, setWidth] = useState(320);
  const parsed = parseDac(type, bits, vref, R, rf);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DacResult>(() => solveDac(parseDac(e0.type, e0.bits, e0.vref, e0.r, e0.rf).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDac(parsed.values));
  const r = last;
  const ladder = r.input.type === 'r2r';
  const toggle = (k: number) => setBits(r.input.bits.split('').map((b, i) => (i === k ? (b === '1' ? '0' : '1') : b)).join(''));

  return (
    <Screen title="Digital-to-analog converters" subtitle="An R-2R ladder or binary-weighted resistors into an inverting op-amp: every bit's current, the output voltage, the step size and the resolution." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={type === e.type && bits === e.bits && vref === e.vref && R === e.r && rf === e.rf}
                  onPress={() => {
                    setType(e.type);
                    setBits(e.bits);
                    setVref(e.vref);
                    setR(e.r);
                    setRf(e.rf);
                  }}
                  testID={`dac-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="R-2R ladder" selected={type === 'r2r'} onPress={() => setType('r2r')} testID="dac-type-r2r" />
              <Chip label="Weighted resistors" selected={type === 'weighted'} onPress={() => setType('weighted')} testID="dac-type-weighted" />
            </Row>
            <Input label="Digital input, MSB first" value={bits} onChangeText={setBits} keyboardType="number-pad" autoCorrect={false} testID="dac-bits" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Vref (V)" value={vref} onChangeText={setVref} keyboardType="numbers-and-punctuation" testID="dac-vref" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="R (kΩ)" value={R} onChangeText={setR} keyboardType="decimal-pad" testID="dac-r" />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Rf (kΩ)" value={rf} onChangeText={setRf} keyboardType="decimal-pad" testID="dac-rf" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dac-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Tap a bit below to switch it. The op-amp is ideal: its input is a virtual ground and the output never saturates.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dac-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              {r.input.bits.split('').map((b, k) => (
                <Chip key={k} label={`b${k + 1} = ${b}`} selected={b === '1'} onPress={() => toggle(k)} testID={`dac-bit-${k + 1}`} />
              ))}
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Staircase of output against input code, from 0 to ${sig4(r.fullScale)} volts in ${r.maxCode} steps of ${sig4(r.step)} volts. The input ${r.input.bits} is code ${r.code}, giving ${sig4(r.vout)} volts.`}
            >
              <Staircase r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="|Vout| for each code" />
              <LegendItem color={c.warning} mark="●" label="This input" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="small" testID="dac-step-1">
              {`1. ${r.input.bits} in binary is D = ${r.code}; with ${r.n} bits the largest code is 2^${r.n} − 1 = ${r.maxCode}.`}
            </T>
            <T variant="small" testID="dac-step-2">
              {ladder
                ? `2. Every switch branch of the ladder is 2R = ${sig4(2 * r.input.r)} kΩ; the ladder halves the current at each node, so bit k carries Vref/(2^k·R). The bits that are on send ${sig4(r.current)} mA into the op-amp.`
                : `2. Bit k goes through 2^(k−1)·R, from ${sig4(r.input.r)} kΩ for the MSB to ${sig4(r.bitRows[r.n - 1]!.resistance)} kΩ for the LSB (a spread of ${r.spread} : 1), carrying Vref/(2^(k−1)·R). The bits that are on send ${sig4(r.current)} mA into the op-amp.`}
            </T>
            <T variant="small" testID="dac-step-3">
              {`3. Vout = −Rf × I = −${sig4(r.input.rf)} kΩ × ${sig4(r.current)} mA = ${sig4(r.vout)} V. One step (D = 1) is ${sig4(r.step)} V and full scale (D = ${r.maxCode}) is ${sig4(r.fullScale)} V.`}
            </T>
            <MonoTable
              label="Each bit"
              header={['Bit', 'Value', 'R (kΩ)', 'I if on (mA)', 'On', 'Vout part (V)']}
              rows={r.bitRows.map((b) => [`b${b.k}`, String(b.weight), sig4(b.resistance), sig4(b.current), b.on ? '1' : '0', sig4(b.vout)])}
              testID="dac-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Resolution is one step: Vfs/(2ⁿ − 1). Each extra bit halves the step.'}</T>
            <T variant="small">{'Weighted resistors need values spread over 2ⁿ⁻¹ : 1, which is hard to make accurately for many bits; the R-2R ladder uses only R and 2R, so it is the usual choice.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal switches, resistors and op-amp. Settling time, switch resistance, resistor tolerance (and the non-linearity it causes) and output saturation at the supply are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dac" />
      </Stack>
    </Screen>
  );
}
