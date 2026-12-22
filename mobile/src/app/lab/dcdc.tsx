import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { DCDC_KINDS, DCDC_NAMES, parseDcdc, showDcdc, solveDcdc, type DcdcFields, type DcdcKind, type DcdcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: DcdcKind; f: DcdcFields }[] = [
  { label: 'Buck: 24 V to 12 V', kind: 'buck', f: { vin: '24', duty: '50', l: '100', c: '100', f: '50', r: '6' } },
  { label: 'Boost: 12 V to 30 V', kind: 'boost', f: { vin: '12', duty: '60', l: '200', c: '220', f: '40', r: '30' } },
  { label: 'Buck–boost: 12 V to −18 V', kind: 'buckboost', f: { vin: '12', duty: '60', l: '200', c: '220', f: '40', r: '18' } },
  { label: 'Light load: discontinuous', kind: 'buck', f: { vin: '24', duty: '50', l: '100', c: '100', f: '50', r: '60' } },
];

const FIELDS: { key: keyof DcdcFields; label: string }[] = [
  { key: 'vin', label: 'Input voltage (V)' },
  { key: 'duty', label: 'Duty cycle (% of each period the switch is on)' },
  { key: 'l', label: 'Inductance (µH)' },
  { key: 'c', label: 'Output capacitance (µF)' },
  { key: 'f', label: 'Switching frequency (kHz)' },
  { key: 'r', label: 'Load resistance (Ω)' },
];

/** Two periods: inductor voltage above, inductor current with its average and the load current below. */
function Waveforms({ r, width }: { r: DcdcResult; width: number }) {
  const { c } = useTheme();
  const D = r.input.duty / 100;
  const left = 10;
  const right = width - 10;
  const per = (right - left) / 2;
  const X = (t: number) => left + t * per;
  const vTop = 22;
  const vH = 84;
  const vMax = Math.max(r.vOn, 0) || 1;
  const vMin = Math.min(r.vOff, 0);
  const VY = (v: number) => vTop + ((vMax - v) / (vMax - vMin)) * vH;
  const iTop = vTop + vH + 38;
  const iH = 100;
  const load = Math.abs(r.iout);
  const iPeak = Math.max(r.iMax, load) * 1.08;
  const IY = (i: number) => iTop + iH - (i / iPeak) * iH;
  const height = iTop + iH + 26;
  const end = D + r.d2;
  const current = [0, 1].flatMap((p) => [
    [p, r.iMin],
    [p + D, r.iMax],
    [p + end, r.iMin],
    [p + 1, r.iMin],
  ]);
  const line = current.map(([t, i]) => `${X(t!).toFixed(1)},${IY(i!).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      {[0, 1].map((p) => (
        <G key={p}>
          <Rect x={X(p)} y={vTop} width={D * per} height={iTop + iH - vTop} fill={c.accent} fillOpacity={0.1} />
          <Rect x={X(p)} y={Math.min(VY(0), VY(r.vOn))} width={D * per} height={Math.abs(VY(r.vOn) - VY(0))} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
          <Rect x={X(p + D)} y={VY(0)} width={r.d2 * per} height={VY(r.vOff) - VY(0)} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} />
        </G>
      ))}
      <Line x1={left} y1={VY(0)} x2={right} y2={VY(0)} stroke={c.text} strokeWidth={1} />
      <SvgText x={left} y={14} fontSize={11} fill={c.text}>
        {`Inductor voltage: ${showDcdc(r.vOn)} V, then ${showDcdc(r.vOff)} V`}
      </SvgText>
      <SvgText x={left} y={iTop - 10} fontSize={11} fill={c.text}>
        {`Inductor current: ${showDcdc(r.iMin)} to ${showDcdc(r.iMax)} A`}
      </SvgText>
      <Polygon points={`${X(0)},${IY(0)} ${line} ${X(2)},${IY(0)}`} fill={c.text} fillOpacity={0.08} />
      <Polyline points={line} fill="none" stroke={c.text} strokeWidth={2.2} />
      <Line x1={left} y1={IY(r.iL)} x2={right} y2={IY(r.iL)} stroke={c.warning} strokeWidth={1.6} strokeDasharray="7 4" />
      {Math.abs(load - r.iL) > iPeak * 0.01 ? <Line x1={left} y1={IY(load)} x2={right} y2={IY(load)} stroke={c.danger} strokeWidth={1.6} strokeDasharray="2 4" /> : null}
      <Line x1={left} y1={IY(0)} x2={right} y2={IY(0)} stroke={c.text} strokeWidth={1} />
      <SvgText x={left} y={height - 8} fontSize={10} fill={c.text}>
        0
      </SvgText>
      <SvgText x={X(1)} y={height - 8} fontSize={10} textAnchor="middle" fill={c.text}>
        {`${showDcdc(1000 / r.input.f)} µs`}
      </SvgText>
      <SvgText x={right} y={height - 8} fontSize={10} textAnchor="end" fill={c.text}>
        {`${showDcdc(2000 / r.input.f)} µs`}
      </SvgText>
    </Svg>
  );
}

export default function DcdcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<DcdcKind>(e0.kind);
  const [f, setF] = useState<DcdcFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseDcdc(kind, f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DcdcResult>(() => solveDcdc(parseDcdc(e0.kind, e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDcdc(parsed.values));
  const r = last;
  const sameLoad = Math.abs(Math.abs(r.iout) - r.iL) < 1e-9;

  return (
    <Screen title="DC–DC converters" subtitle="Buck, boost and buck–boost: how a switch, a diode and an inductor turn one DC voltage into another." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={kind === x.kind && JSON.stringify(f) === JSON.stringify(x.f)}
                  onPress={() => {
                    setKind(x.kind);
                    setF(x.f);
                  }}
                  testID={`dcdc-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Converter</T>
            <Row wrap gap={space.xs}>
              {DCDC_KINDS.map((k) => (
                <Chip key={k} label={DCDC_NAMES[k]} selected={kind === k} onPress={() => setKind(k)} testID={`dcdc-kind-${k}`} />
              ))}
            </Row>
            {FIELDS.map((x) => (
              <Input key={x.key} label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="decimal-pad" testID={`dcdc-${x.key}`} />
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dcdc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="dcdc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="dcdc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Two switching periods</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The inductor voltage is ${showDcdc(r.vOn)} volts while the switch is on and ${showDcdc(r.vOff)} volts while the diode conducts. The inductor current rises from ${showDcdc(r.iMin)} to ${showDcdc(r.iMax)} amperes and falls back${r.mode === 'DCM' ? ' to zero, where it rests until the next period' : ''}; its average is ${showDcdc(r.iL)} amperes.`}
            >
              <Waveforms r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▭" label="Switch on: current rises" />
              <LegendItem color={c.secondary} mark="▭" label="Diode on: current falls" />
              <LegendItem color={c.warning} mark="┅" label={sameLoad ? 'Average inductor current = load current' : 'Average inductor current'} />
              {sameLoad ? null : <LegendItem color={c.danger} mark="┈" label="Load current" />}
            </Row>
            <T variant="small">The two shaded voltage areas are always equal: what the inductor stores while the switch is on, it gives back while the diode conducts.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'buck:       Vout = D·Vin\nboost:      Vout = Vin/(1 − D)\nbuck–boost: Vout = −D·Vin/(1 − D)'}
            </T>
            <T variant="small">{'These hold only in continuous conduction. With a light load or a small inductor the current reaches 0 before the period ends, and then the output rises and depends on the load too.'}</T>
            <T variant="small">{'A higher switching frequency lets you use a smaller inductor and capacitor for the same ripple.'}</T>
            <T variant="caption" tone="faint">
              {'Steady state with ideal parts: no switch, diode or winding losses, no capacitor resistance, and an output ripple small enough to treat Vout as constant. A real boost converter cannot reach the very high gains that a duty cycle near 100% suggests.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dcdc" />
      </Stack>
    </Screen>
  );
}
