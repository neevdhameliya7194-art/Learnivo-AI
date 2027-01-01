import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseSolar, showSolar, solarCurrent, solveSolar, type SolarInput, type SolarResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { isc: '9', voc: '38', cells: '60', n: '1.2', sun: '1000', temp: '25', alpha: '0.05', beta: '−0.3', load: '10' };
const EXAMPLES = [
  { label: 'Test conditions', ...BASE },
  { label: 'Hot roof', ...BASE, temp: '65' },
  { label: 'Cloudy', ...BASE, sun: '250' },
  { label: 'Matched load', ...BASE, load: '3.83' },
  { label: 'Small resistor', ...BASE, load: '1' },
];

/** Current (left scale) and power (right scale) against voltage. */
function Curves({ r, width }: { r: SolarResult; width: number }) {
  const { c } = useTheme();
  const h = 260;
  const left = 38;
  const right = 40;
  const top = 26;
  const bottom = 38;
  const vMax = Math.max(r.voc, r.input.voc) * 1.05;
  const iMax = Math.max(r.isc, r.input.isc) * 1.15;
  const pMax = r.pmax * 1.15;
  const x = (v: number) => left + (v / vMax) * (width - left - right);
  const yi = (i: number) => h - bottom - (i / iMax) * (h - top - bottom);
  const yp = (p: number) => h - bottom - (p / pMax) * (h - top - bottom);
  // More points near the open-circuit voltage, where the curve is steep.
  const volts = Array.from({ length: 81 }, (_, k) => r.voc * (1 - (1 - k / 80) ** 2));
  const vEnd = Math.min(vMax, iMax * r.input.load);
  return (
    <Svg width={width} height={h}>
      <Line x1={left} y1={h - bottom} x2={width - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={width - right} y1={top} x2={width - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <Rect x={x(0)} y={yi(r.imp)} width={x(r.vmp) - x(0)} height={yi(0) - yi(r.imp)} fill={c.accent} fillOpacity={0.14} />
      <Line x1={x(0)} y1={yi(0)} x2={x(vEnd)} y2={yi(vEnd / r.input.load)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6,4" />
      <Polyline points={volts.map((v) => `${x(v)},${yp(v * solarCurrent(v, r))}`).join(' ')} fill="none" stroke={c.warning} strokeWidth={2} />
      <Polyline points={volts.map((v) => `${x(v)},${yi(solarCurrent(v, r))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      <Circle cx={x(r.vmp)} cy={yp(r.pmax)} r={5} fill={c.warning} />
      <Circle cx={x(r.vmp)} cy={yi(r.imp)} r={6} fill={c.accent} />
      <Circle cx={x(r.vLoad)} cy={yi(r.iLoad)} r={6} fill={c.secondary} stroke={c.text} strokeWidth={1.5} />
      {[
        { v: 0, key: 'zero', text: '0' },
        { v: r.vmp, key: 'mp', text: showSolar(Number(r.vmp.toPrecision(3))) },
        { v: r.voc, key: 'oc', text: showSolar(Number(r.voc.toPrecision(3))) },
      ].map((t) => (
        <G key={t.key}>
          <SvgText x={x(t.v)} y={h - bottom + 15} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {t.text}
          </SvgText>
        </G>
      ))}
      <SvgText x={left - 5} y={yi(r.isc) + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
        {showSolar(Number(r.isc.toPrecision(3)))}
      </SvgText>
      <SvgText x={width - right + 5} y={yp(r.pmax) + 4} fontSize={11} fontWeight="700" fill={c.text}>
        {showSolar(Number(r.pmax.toPrecision(3)))}
      </SvgText>
      <SvgText x={left} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
        A
      </SvgText>
      <SvgText x={width - right} y={14} fontSize={12} textAnchor="middle" fill={c.text}>
        W
      </SvgText>
      <SvgText x={(left + width - right) / 2} y={h - 6} fontSize={12} textAnchor="middle" fill={c.text}>
        voltage in V
      </SvgText>
    </Svg>
  );
}

export default function SolarCellLab() {
  const { c } = useTheme();
  const [f, setF] = useState(BASE);
  const [width, setWidth] = useState(320);
  const parsed = parseSolar(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveSolar(parseSolar(BASE).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveSolar(parsed.values));
  const field = (key: keyof SolarInput, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`sc-${key}`} />
    </View>
  );

  return (
    <Screen title="Solar panel" subtitle="One point on the curve gives the most power. Sun, heat and load decide how close you get." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`sc-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('sun', 'Sun (W/m²)')}
              {field('temp', 'Cells (°C)')}
              {field('load', 'Load (Ω)')}
            </Row>
            <T variant="smallStrong">From the data sheet (1000 W/m², 25 °C)</T>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('isc', 'Isc (A)')}
              {field('voc', 'Voc (V)')}
              {field('cells', 'Cells')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('alpha', 'Isc change (%/°C)')}
              {field('beta', 'Voc change (%/°C)')}
              {field('n', 'Ideality n')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Current and power against voltage. Short circuit ${showSolar(r.isc)} A, open circuit ${showSolar(r.voc)} V, best point ${showSolar(r.vmp)} V and ${showSolar(r.imp)} A, load point ${showSolar(r.vLoad)} V and ${showSolar(r.iLoad)} A.`}
            >
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="current, best point" />
              <LegendItem color={c.warning} mark="●" label="power" />
              <LegendItem color={c.secondary} mark="- -" label="load line" />
            </Row>
            <T variant="small" testID="sc-duty">
              {`An ideal buck–boost converter with the duty cycle D = ${showSolar(Number(r.duty.toPrecision(3)))} makes this load look like ${showSolar(Number(r.best.toPrecision(3)))} Ω. Then the panel gives its full power.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            <View testID="sc-working">
              {r.working.map((w) => (
                <T key={w} variant="small">
                  {w}
                </T>
              ))}
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'I = Isc − I₀·(e^(V/a) − 1)\nfill factor = Pmax/(Voc·Isc)'}
            </T>
            <T variant="small">Less sun lowers the current in proportion, but the voltage only a little.</T>
            <T variant="small">Heat lowers the voltage. A hot roof costs a silicon panel about 0.3 to 0.5 % of its power for every degree.</T>
            <T variant="small">A resistor or a battery holds the panel at its own point. A maximum power point tracker (MPPT) is a converter that keeps changing its duty cycle to stay at the top of the power curve.</T>
            <T variant="caption" tone="faint">
              Series and shunt resistance are left out, so real panels give a little less: their fill factor is about 0.75 to 0.8. Shaded cells and bypass diodes, which can make several peaks, are not covered. Converter losses are not counted.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="solarcell" />
      </Stack>
    </Screen>
  );
}
