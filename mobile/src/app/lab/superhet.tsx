import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseSuperhet, showSuperhet, showSuperhetFreq, solveSuperhet, superhetRejection, type SuperhetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Form {
  low: string;
  high: string;
  station: string;
  inter: string;
  q: string;
  stages: number;
  side: 'high' | 'low';
  unit: 'kHz' | 'MHz';
}

const EXAMPLES: (Form & { label: string })[] = [
  { label: 'AM radio', low: '540', high: '1600', station: '1000', inter: '455', q: '100', stages: 1, side: 'high', unit: 'kHz' },
  { label: 'FM radio', low: '88', high: '108', station: '100', inter: '10.7', q: '50', stages: 1, side: 'high', unit: 'MHz' },
  { label: 'Short wave, same IF', low: '20', high: '30', station: '25', inter: '0.455', q: '100', stages: 2, side: 'high', unit: 'MHz' },
];

/** Station, oscillator and image on one axis, under the response of the tuned circuits. */
function Spectrum({ r, width }: { r: SuperhetResult; width: number }) {
  const { c } = useTheme();
  const { station, inter, q, stages } = r.input;
  const lo = Math.min(station, r.image) - 0.6 * inter;
  const hi = Math.max(station, r.image) + 0.6 * inter;
  const left = 8;
  const right = width - 8;
  const top = 34;
  const h = 130;
  const X = (f: number) => left + ((f - lo) / (hi - lo)) * (right - left);
  const Y = (v: number) => top + h - v * h;
  const pass = (f: number) => 1 / superhetRejection(q, station, f) ** stages;
  // Extra points close to the station keep a sharp peak from being cut off.
  const near = Array.from({ length: 41 }, (_, i) => station * (1 + ((i - 20) / 20) * (4 / q)));
  const points = [...Array.from({ length: 121 }, (_, i) => lo + (i / 120) * (hi - lo)), ...near].filter((f) => f > 0 && f >= lo && f <= hi).sort((a, b) => a - b);
  const marks = [
    { f: station, v: 1, color: c.accent, name: 'station' },
    { f: r.oscillator, v: 0.72, color: c.secondary, name: 'oscillator' },
    { f: r.image, v: 1, color: c.danger, name: 'image' },
  ];
  return (
    <Svg width={width} height={top + h + 42}>
      <Polyline points={points.map((f) => `${X(f).toFixed(1)},${Y(pass(f)).toFixed(1)}`).join(' ')} fill="none" stroke={c.warning} strokeWidth={2.2} />
      <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.text} strokeWidth={1.2} />
      {marks.map((m) => (
        <G key={m.name}>
          <Line x1={X(m.f)} y1={Y(0)} x2={X(m.f)} y2={Y(m.v)} stroke={m.color} strokeWidth={3} strokeDasharray={m.name === 'oscillator' ? '5 4' : undefined} />
          <SvgText x={X(m.f)} y={Y(m.v) - 8} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
            {m.name}
          </SvgText>
          <SvgText x={X(m.f)} y={Y(0) + 15} fontSize={11} textAnchor="middle" fill={c.text}>
            {showSuperhetFreq(m.f)}
          </SvgText>
        </G>
      ))}
      {[station, r.image].map((f) => (
        <SvgText key={f} x={(X(f) + X(r.oscillator)) / 2} y={Y(0) + 32} fontSize={11} textAnchor="middle" fill={c.text}>
          {`← IF ${showSuperhetFreq(inter)} →`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function SuperhetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Form>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSuperhet(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuperhetResult>(() => solveSuperhet(parseSuperhet(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSuperhet(parsed.values));
  const r = last;

  return (
    <Screen title="Superheterodyne receiver" subtitle="Every station is moved to one fixed frequency. An unwanted one can come along with it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={(['low', 'high', 'station', 'inter', 'q', 'stages', 'side', 'unit'] as const).every((k) => f[k] === x[k])} onPress={() => setF(x)} testID={`sh-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {(['kHz', 'MHz'] as const).map((unit) => (
                <Chip key={unit} label={unit} selected={f.unit === unit} onPress={() => setF({ ...f, unit })} testID={`sh-unit-${unit}`} />
              ))}
            </Row>
            <Input label={`Band starts at (${f.unit})`} value={f.low} onChangeText={(low) => setF({ ...f, low })} keyboardType="decimal-pad" testID="sh-low" />
            <Input label={`Band ends at (${f.unit})`} value={f.high} onChangeText={(high) => setF({ ...f, high })} keyboardType="decimal-pad" testID="sh-high" />
            <Input label={`Tuned station (${f.unit})`} value={f.station} onChangeText={(station) => setF({ ...f, station })} keyboardType="decimal-pad" testID="sh-station" />
            <Input label={`Intermediate frequency, IF (${f.unit})`} value={f.inter} onChangeText={(inter) => setF({ ...f, inter })} keyboardType="decimal-pad" testID="sh-if" />
            <Input label="Q of each tuned circuit before the mixer" value={f.q} onChangeText={(q) => setF({ ...f, q })} keyboardType="decimal-pad" testID="sh-q" />
            <Row wrap gap={space.xs}>
              {[1, 2, 3].map((n) => (
                <Chip key={n} label={n === 1 ? '1 tuned circuit' : `${n} circuits`} selected={f.stages === n} onPress={() => setF({ ...f, stages: n })} testID={`sh-stages-${n}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Oscillator above" selected={f.side === 'high'} onPress={() => setF({ ...f, side: 'high' })} testID="sh-above" />
              <Chip label="Oscillator below" selected={f.side === 'low'} onPress={() => setF({ ...f, side: 'low' })} testID="sh-below" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Frequency axis in ${r.input.unit}: station ${showSuperhetFreq(r.input.station)}, oscillator ${showSuperhetFreq(r.oscillator)}, image ${showSuperhetFreq(r.image)}. The tuned circuits pass the station fully and the image at 1/${showSuperhet(r.alpha)} of its strength.`}
            >
              <Spectrum r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="∩" label="What the tuned circuits let through" />
              <LegendItem color={c.accent} mark="┃" label="Wanted station" />
              <LegendItem color={c.secondary} mark="┆" label="Local oscillator" />
              <LegendItem color={c.danger} mark="┃" label="Image" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sh-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'f_LO = f_s + IF\nf_i  = f_s + 2·IF\nρ = f_i/f_s − f_s/f_i\nα = √(1 + Q²ρ²)'}
            </T>
            <T variant="small">The mixer gives the difference between its two inputs. A signal the same distance on the other side of the oscillator gives the same difference, so after the mixer nothing can separate the two. The image must be removed before it.</T>
            <T variant="small">A higher IF moves the image further away and makes it easier to reject. A lower IF makes it easier to separate neighbouring stations. Double conversion uses one of each.</T>
            <T variant="caption" tone="faint">
              Identical, perfectly tuned circuits with the same Q at every frequency. Real circuits track the oscillator only approximately, and Q changes along the band. Images through oscillator harmonics are left out.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="superhet" />
      </Stack>
    </Screen>
  );
}
