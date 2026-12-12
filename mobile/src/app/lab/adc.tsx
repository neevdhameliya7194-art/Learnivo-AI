import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { adcBinary, adcTime, adcVolts, parseAdc, sig4, solveAdc, type AdcResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

interface Example {
  label: string;
  bits: string;
  vref: string;
  vin: string;
  clock: string;
}

const EXAMPLES: Example[] = [
  { label: '8-bit, 3.3 V', bits: '8', vref: '5', vin: '3.3', clock: '1000' },
  { label: '4-bit, 6.8 V', bits: '4', vref: '10', vin: '6.8', clock: '100' },
  { label: '10-bit sensor', bits: '10', vref: '3.3', vin: '1.234', clock: '2000' },
  { label: 'Full scale', bits: '6', vref: '5', vin: '5', clock: '500' },
];

/** The DAC trial voltage clock by clock, converging on Vin. */
function Plot({ r, index, width }: { r: AdcResult; index: number; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const left = 50;
  const right = 12;
  const top = 12;
  const bottom = 30;
  const n = r.steps.length;
  const px = (i: number) => left + ((width - left - right) * i) / n;
  const py = (v: number) => top + (h - top - bottom) * (1 - v / r.input.vref);
  const pts: string[] = [];
  r.steps.forEach((s, i) => {
    pts.push(`${px(i).toFixed(1)},${py(s.trialV).toFixed(1)}`, `${px(i + 1).toFixed(1)},${py(s.trialV).toFixed(1)}`);
  });
  const labelEvery = n > 8 ? 2 : 1;
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={left} y1={py(0)} x2={width - right} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={py(r.input.vref) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {`${sig4(r.input.vref)} V`}
        </SvgText>
        <SvgText x={left - 4} y={py(0) + 4} fontSize={10} fill={c.text} textAnchor="end">
          0 V
        </SvgText>
        <Line x1={left} y1={py(r.input.vin)} x2={width - right} y2={py(r.input.vin)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
        <Polyline points={pts.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={px(index + 0.5)} y1={top} x2={px(index + 0.5)} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 3" />
        {r.steps.map((s, i) => (
          <G key={s.bit}>
            <Circle cx={px(i + 0.5)} cy={py(s.trialV)} r={i === index ? 6.5 : 4.5} fill={s.keep ? c.accent : c.bg} stroke={s.keep ? c.accent : c.danger} strokeWidth={2} />
            {i % labelEvery === 0 ? (
              <SvgText x={px(i + 0.5)} y={h - 12} fontSize={10} fill={c.text} textAnchor="middle">
                {`b${s.bit}`}
              </SvgText>
            ) : null}
          </G>
        ))}
      </G>
    </Svg>
  );
}

/** The SAR register after the current clock: decided bits, the bit being tried, bits not yet tried. */
function Register({ r, index }: { r: AdcResult; index: number }) {
  const { c } = useTheme();
  const s = r.steps[index]!;
  const bits = adcBinary(s.code, r.input.bits).split('');
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Register after bit ${s.bit}: ${adcBinary(s.code, r.input.bits)}.`}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, justifyContent: 'center' }}
      testID="adc-register"
    >
      {bits.map((b, i) => {
        const bit = r.input.bits - 1 - i;
        const decided = bit > s.bit;
        const current = bit === s.bit;
        return (
          <View
            key={bit}
            style={{
              width: 30,
              height: 38,
              borderRadius: radius.sm,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: current ? c.accentSoft : c.cardAlt,
              borderWidth: current ? 2 : 1,
              borderColor: current ? c.accent : c.border,
            }}
          >
            <T variant="smallStrong" style={{ color: decided || current ? c.text : c.textFaint }}>
              {decided || current ? b : '·'}
            </T>
          </View>
        );
      })}
    </View>
  );
}

export default function AdcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [bits, setBits] = useState(e0.bits);
  const [vref, setVref] = useState(e0.vref);
  const [vin, setVin] = useState(e0.vin);
  const [clock, setClock] = useState(e0.clock);
  const [width, setWidth] = useState(320);
  const parsed = parseAdc(bits, vref, vin, clock);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AdcResult>(() => solveAdc(parseAdc(e0.bits, e0.vref, e0.vin, e0.clock).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAdc(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const apply = (e: Example) => {
    setBits(e.bits);
    setVref(e.vref);
    setVin(e.vin);
    setClock(e.clock);
  };

  return (
    <Screen title="Successive-approximation ADC" subtitle="An analog voltage becomes a binary code one bit per clock: the DAC tries each bit, the comparator keeps or clears it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={bits === e.bits && vref === e.vref && vin === e.vin && clock === e.clock} onPress={() => apply(e)} testID={`adc-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Bits n (1 to 12)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="adc-bits" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Vref (V)" value={vref} onChangeText={setVref} keyboardType="decimal-pad" testID="adc-vref" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Input Vin (V)" value={vin} onChangeText={setVin} keyboardType="decimal-pad" testID="adc-vin" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Clock (kHz)" value={clock} onChangeText={setClock} keyboardType="decimal-pad" testID="adc-clock" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="adc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="adc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Register r={r} index={s.index} />
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">DAC voltage at each clock</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of the trial DAC voltage for each of ${r.input.bits} bits, closing in on Vin = ${adcVolts(r.input.vin)}.`}
            >
              <Plot r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="┄" label="Vin" />
              <LegendItem color={c.secondary} mark="▁" label="DAC trial voltage" />
              <LegendItem color={c.accent} mark="●" label="Bit kept (Vin ≥ DAC)" />
              <LegendItem color={c.danger} mark="○" label="Bit cleared (Vin < DAC)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every clock</T>
            <MonoTable
              label="Trial code, DAC voltage and decision for each bit"
              header={['Bit', 'Try', 'DAC', 'Keep']}
              rows={r.steps.map((x) => [`b${x.bit}`, adcBinary(x.trial, r.input.bits), adcVolts(x.trialV), x.keep ? '1' : '0'])}
              testID="adc-table"
            />
            <MonoTable
              label="Converter figures"
              header={['Quantity', 'Value']}
              rows={[
                ['LSB = Vref/2ⁿ', adcVolts(r.lsb)],
                ['Resolution', `${sig4(r.resolutionPct)} %`],
                ['Full-scale output', adcVolts(r.fullScale)],
                ['SAR conversion', `${r.input.bits} clocks = ${adcTime(r.sarTime)}`],
                ['Counter ADC, worst case', `${r.counterWorstClocks} clocks = ${adcTime(r.counterWorstClocks / (r.input.clockKHz * 1000))}`],
                ['Flash ADC comparators', String(r.flashComparators)],
              ]}
              testID="adc-figures"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'LSB = Vref / 2ⁿ. An R-2R or binary-weighted DAC gives Vout = code × LSB, so bit k is worth 2ᵏ LSB and the MSB alone is Vref/2.'}</T>
            <T variant="small">{'A SAR ADC is a binary search: n clocks for n bits whatever Vin is. A counter (ramp) ADC may need 2ⁿ − 1 clocks, and a flash ADC is fastest but needs 2ⁿ − 1 comparators.'}</T>
            <T variant="small">{'The result is ⌊Vin / LSB⌋, so the quantisation error lies between 0 and one LSB. Adding half an LSB offset makes it ±½ LSB instead.'}</T>
            <T variant="caption" tone="faint">
              {'An ideal converter: no offset, gain or linearity error, no noise, and Vin held steady by a sample-and-hold during the conversion. Resolution is shown as 100/2ⁿ %; some books use 100/(2ⁿ − 1) %.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="adc" />
      </Stack>
    </Screen>
  );
}
