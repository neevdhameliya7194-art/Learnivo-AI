import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseSdadc, showSdadc, solveSdadc, type SdadcResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '0.3 of 1 V', vin: '0.3', vref: '1', clocks: '16' },
  { label: 'More clocks', vin: '0.3', vref: '1', clocks: '64' },
  { label: 'Zero input', vin: '0', vref: '1', clocks: '16' },
  { label: 'Negative input', vin: '-1.7', vref: '2.5', clocks: '32' },
  { label: 'Close to full scale', vin: '2.4', vref: '2.5', clocks: '32' },
];

/** Integrator voltage, the bit stream, and the running average closing in on the input. */
function Waves({ r, index, width }: { r: SdadcResult; index: number; width: number }) {
  const { c } = useTheme();
  const { vin, vref, clocks } = r.input;
  const left = 34;
  const right = width - 6;
  const cell = (right - left) / clocks;
  const top = vref + Math.abs(vin);
  const yS = (v: number) => 74 - (v / top) * 50;
  const yA = (v: number) => 244 - (v / vref) * 46;
  const integ = [`${left},${yS(0)}`, ...r.steps.map((s, i) => `${left + i * cell},${yS(s.after)} ${left + (i + 1) * cell},${yS(s.after)}`)].join(' ');
  const avg = r.steps.map((s, i) => `${left + (i + 0.5) * cell},${yA(s.average)}`).join(' ');
  return (
    <Svg width={width} height={312}>
      <Rect x={left + index * cell} y={18} width={Math.max(cell, 3)} height={280} fill={c.warning} fillOpacity={0.22} />
      <SvgText x={left} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        integrator after each clock
      </SvgText>
      <Line x1={left} y1={yS(0)} x2={right} y2={yS(0)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4,4" />
      <SvgText x={left - 5} y={yS(0) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <Polyline points={integ} fill="none" stroke={c.secondary} strokeWidth={2} />
      <SvgText x={left} y={144} fontSize={12} fontWeight="700" fill={c.text}>
        bits
      </SvgText>
      {r.steps.map((s, i) => (
        <Rect key={i} x={left + i * cell} y={s.bit ? 150 : 168} width={Math.max(1, cell - 1)} height={s.bit ? 22 : 4} fill={c.accent} />
      ))}
      <SvgText x={left} y={192} fontSize={12} fontWeight="700" fill={c.text}>
        average so far
      </SvgText>
      {[vref, 0, -vref].map((v) => (
        <SvgText key={v} x={left - 5} y={yA(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {showSdadc(v)}
        </SvgText>
      ))}
      <Line x1={left} y1={yA(vin)} x2={right} y2={yA(vin)} stroke={c.danger} strokeWidth={2} strokeDasharray="6,4" />
      <Polyline points={avg} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <SvgText x={(left + right) / 2} y={308} fontSize={11} textAnchor="middle" fill={c.text}>
        clocks →
      </SvgText>
    </Svg>
  );
}

export default function SigmaDeltaLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSdadc(f.vin, f.vref, f.clocks);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveSdadc(parseSdadc(e0.vin, e0.vref, e0.clocks).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveSdadc(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const last = r.steps.at(-1)!;

  return (
    <Screen title="Sigma-delta ADC" subtitle="One comparator, one bit at a time, very fast. The average of the bits is the voltage." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`sd-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Input Vin (V)" value={f.vin} onChangeText={(vin) => setF({ ...f, vin })} keyboardType="numbers-and-punctuation" testID="sd-vin" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Reference ±Vref (V)" value={f.vref} onChangeText={(vref) => setF({ ...f, vref })} keyboardType="decimal-pad" testID="sd-vref" />
              </View>
            </Row>
            <Input label="Clocks N for one reading" value={f.clocks} onChangeText={(clocks) => setF({ ...f, clocks })} keyboardType="number-pad" testID="sd-clocks" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Bits: ${r.steps.map((x) => x.bit).join('')}. The average ends at ${showSdadc(r.estimate)} volts.`}>
              <Waves r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="Σ" label="integrator" />
              <LegendItem color={c.accent} mark="1" label="bits and their average" />
              <LegendItem color={c.danger} mark="–" label="true input" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">From bits to volts</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="sd-bits">
              {r.steps.map((x) => x.bit).join('')}
            </T>
            <T variant="small" testID="sd-reading">
              {`Reading = Vref · (2 · ones ÷ N − 1) = ${showSdadc(r.input.vref)} · (2 · ${r.ones} ÷ ${r.input.clocks} − 1) = ${showSdadc(r.estimate)} V.`}
            </T>
            <T variant="small" testID="sd-bound">
              {`What is left in the integrator is the error: ${showSdadc(last.after)} ÷ ${r.input.clocks} = ${showSdadc(-r.error)} V. For this input it can never be more than (Vref + |Vin|) ÷ N = ${showSdadc(r.bound)} V.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'bit = (s ≥ 0)\ns ← s + Vin − (±Vref)\nVin − average = s ÷ N'}
            </T>
            <T variant="small">The feedback keeps the integrator near 0. This works only if the bits carry, on average, the same voltage as the input.</T>
            <T variant="small">Twice as many clocks halve the largest error: about one more bit of resolution, for half the speed.</T>
            <T variant="small">Good for slow and exact work: sound, scales, sensors. For fast signals use a flash or pipeline converter.</T>
            <T variant="caption" tone="faint">
              A steady input, ideal parts, one integrator, and a plain counter as the filter. Real converters use two or more integrators and better digital filters, so the noise moves to high frequencies and each doubling of the clock gains more. Noise shaping is not shown here.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sigmadelta" />
      </Stack>
    </Screen>
  );
}
