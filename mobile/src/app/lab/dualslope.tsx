import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { DUAL_SLOPE_LIMIT, parseDualSlope, showPlate, solveDualSlope, type DualSlopeResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Multimeter', vin: '1.2', vref: '1', n1: '1000', clock: '50', rc: '10', hum: '0.5', humF: '50' },
  { label: 'Hum gets through', vin: '1.2', vref: '1', n1: '1000', clock: '80', rc: '10', hum: '0.5', humF: '50' },
  { label: 'Small input', vin: '0.3475', vref: '1', n1: '1000', clock: '50', rc: '10', hum: '0', humF: '50' },
  { label: 'RC too small', vin: '1.8', vref: '1', n1: '1000', clock: '50', rc: '2', hum: '0', humF: '50' },
];

/** The integrator's voltage (its size) against time, and the same conversion with RC a third larger. */
function Slopes({ r, width }: { r: DualSlopeResult; width: number }) {
  const { c } = useTheme();
  const { t1, t2, peak, saturates } = r;
  const [left, top, h] = [40, 26, 150];
  const span = Math.max(t1 + t2, t1 * 1.4);
  const most = Math.max(peak, 0.001) * 1.1;
  const X = (t: number) => left + (t / span) * (width - left - 12);
  const Y = (v: number) => top + h * (1 - v / most);
  const tri = (p: number) => `M${X(0)},${Y(0)}L${X(t1)},${Y(p)}L${X(t1 + t2)},${Y(0)}`;
  const label = (t: number) => `${showPlate(t * 1000)} ms`;
  const roomy = X(t1 + t2) - X(t1) > 74;
  return (
    <Svg width={width} height={top + h + 44}>
      <Rect x={X(0)} y={top} width={X(t1) - X(0)} height={h} fill={c.secondary} fillOpacity={0.1} />
      <Rect x={X(t1)} y={top} width={X(t1 + t2) - X(t1)} height={h} fill={c.warning} fillOpacity={0.12} />
      <Line x1={left} y1={Y(0)} x2={width - 6} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={left} y1={top} x2={left} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.5} />
      <Path d={tri(peak * 0.75)} stroke={c.textMuted} strokeWidth={2} strokeDasharray="5 4" fill="none" />
      <Path d={tri(peak)} stroke={saturates ? c.danger : c.accent} strokeWidth={3} fill="none" />
      {saturates ? (
        <G>
          <Line x1={left} y1={Y(DUAL_SLOPE_LIMIT)} x2={width - 6} y2={Y(DUAL_SLOPE_LIMIT)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="3 3" />
          <SvgText x={left + 6} y={Y(DUAL_SLOPE_LIMIT) - 5} fontSize={11} fill={c.text}>
            {`limit ${DUAL_SLOPE_LIMIT} V`}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={left - 5} y={Y(peak) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {`${showPlate(Number(peak.toPrecision(3)))} V`}
      </SvgText>
      <SvgText x={left - 5} y={Y(0) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={(X(0) + X(t1)) / 2} y={16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`${r.input.n1} pulses`}
      </SvgText>
      {roomy ? (
        <SvgText x={(X(t1) + X(t1 + t2)) / 2} y={16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`counts ${r.count}`}
        </SvgText>
      ) : null}
      <SvgText x={(X(0) + X(t1)) / 2} y={Y(0) + 18} fontSize={11} textAnchor="middle" fill={c.text}>
        {`T1 = ${label(t1)}`}
      </SvgText>
      <SvgText x={Math.min(width - 50, Math.max(X(t1) + 46, (X(t1) + X(t1 + t2)) / 2))} y={Y(0) + 36} fontSize={11} textAnchor="middle" fill={c.text}>
        {`T2 = ${label(t2)}`}
      </SvgText>
    </Svg>
  );
}

export default function DualSlopeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseDualSlope(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DualSlopeResult>(() => solveDualSlope(parseDualSlope(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDualSlope(parsed.values));
  const r = last;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`ds-${key}`} />
    </View>
  );

  return (
    <Screen title="Dual-slope ADC" subtitle="How a multimeter turns a voltage into a number with cheap parts and very little error." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ds-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('vin', 'Input (V)')}
              {field('vref', 'Reference (V)')}
            </Row>
            <Row gap={space.sm}>
              {field('n1', 'Fixed count')}
              {field('clock', 'Clock (kHz)')}
            </Row>
            {field('rc', 'Integrator RC (ms)')}
            <Row gap={space.sm}>
              {field('hum', 'Hum, peak (V)')}
              {field('humF', 'Hum (Hz)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ds-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ds-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Integrator voltage: up to ${showPlate(r.peak)} V in ${showPlate(r.t1 * 1000)} ms, then back to zero in ${showPlate(r.t2 * 1000)} ms while the counter runs to ${r.count}. A larger RC gives a lower peak but the same times.`}
            >
              <Slopes r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={r.saturates ? c.danger : c.accent} mark="∧" label="integrator" />
              <LegendItem color={c.textMuted} mark="- -" label="RC a third larger: same times" />
              <LegendItem color={c.secondary} mark="1" label="input connected" />
              <LegendItem color={c.warning} mark="2" label="reference connected" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ds-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Vin × T1 = Vref × T2\ncount = N1 × Vin / Vref'}
            </T>
            <T variant="small">The first slope has a fixed time and a height that depends on the input. The second has a fixed steepness and a time that depends on the height. R, C and the clock act on both slopes alike, so they cancel.</T>
            <T variant="small">Choose the first slope as a whole number of mains periods: 20 ms, 40 ms or 100 ms for 50 Hz. The price is speed: only a few to a few tens of readings each second.</T>
            <T variant="caption" tone="faint">
              An ideal integrator, comparator and switch, and a positive input. The picture shows the size of the voltage; a real op-amp integrator runs downwards. The counter overflows at twice the fixed count. The hum figures are for the worst starting moment and are not added to the count.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dualslope" />
      </Stack>
    </Screen>
  );
}
