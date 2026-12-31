import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { CREST_SHAPES, CREST_START, crestWave, fmtCrest, parseCrest, solveCrest, type CrestFields, type CrestResult, type CrestShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const LEFT = 8;
const POINTS = 480;

/** Two cycles of the wave (or of its square) with its level lines. */
function Plot({ r, squared }: { r: CrestResult; squared: boolean }) {
  const { c } = useTheme();
  const { peak } = r.input;
  const signed = !squared && ['sine', 'square', 'triangle', 'dimmer'].includes(r.input.shape);
  const height = signed ? 170 : 120;
  const zero = signed ? height / 2 : height - 14;
  const scale = (zero - 12) / peak;
  const x = (i: number) => LEFT + (i / POINTS) * (W - 2 * LEFT);
  const y = (v: number) => zero - v * scale;
  const value = (i: number) => {
    const v = crestWave(r.input, ((2 * (i + 0.5)) / POINTS) % 1);
    return squared ? (v * v) / peak : v;
  };
  const line = Array.from({ length: POINTS }, (_, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(value(i)).toFixed(1)}`).join(' ');
  const mean = (r.rms * r.rms) / peak;
  return (
    <Svg width={W} height={height}>
      <G>
        <Path d={`${line} L ${x(POINTS)} ${zero} L ${x(0)} ${zero} Z`} fill={c.secondary} fillOpacity={0.18} />
        <Line x1={LEFT} y1={zero} x2={W - LEFT} y2={zero} stroke={c.textMuted} strokeWidth={1} />
        <Path d={line} fill="none" stroke={c.secondary} strokeWidth={2} />
        {squared ? (
          <Line x1={LEFT} y1={y(mean)} x2={W - LEFT} y2={y(mean)} stroke={c.accent} strokeWidth={2.5} />
        ) : (
          <G>
            <Line x1={LEFT} y1={y(r.rms)} x2={W - LEFT} y2={y(r.rms)} stroke={c.accent} strokeWidth={2.5} />
            <Line x1={LEFT} y1={y(r.average)} x2={W - LEFT} y2={y(r.average)} stroke={c.warning} strokeWidth={2.5} strokeDasharray="6 4" />
          </G>
        )}
        <SvgText x={W - LEFT} y={height - 2} fontSize={11} textAnchor="end" fill={c.text}>
          2 cycles
        </SvgText>
      </G>
    </Svg>
  );
}

export default function CrestLab() {
  const { c } = useTheme();
  const [t, setT] = useState<CrestFields>(CREST_START);
  const parsed = parseCrest(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CrestResult>(() => solveCrest(parseCrest(CREST_START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCrest(parsed.values));
  const r = last;
  const label = CREST_SHAPES[r.input.shape].label;
  const off = Math.abs(r.error) < 0.05;

  return (
    <Screen title="Form factor and crest factor" subtitle="One peak, many shapes: which one heats the most?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {(Object.keys(CREST_SHAPES) as CrestShape[]).map((k) => (
                <Chip key={k} label={CREST_SHAPES[k].label} selected={t.shape === k} onPress={() => setT({ ...t, shape: k })} testID={`crf-shape-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Peak (V)" value={t.peak} onChangeText={(x) => setT({ ...t, peak: x })} keyboardType="decimal-pad" testID="crf-peak" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Load (Ω)" value={t.load} onChangeText={(x) => setT({ ...t, load: x })} keyboardType="decimal-pad" testID="crf-load" />
              </View>
            </Row>
            {t.shape === 'pulse' ? <Input label="Duty cycle (%)" value={t.duty} onChangeText={(x) => setT({ ...t, duty: x })} keyboardType="decimal-pad" testID="crf-duty" /> : null}
            {t.shape === 'dimmer' ? <Input label="Firing angle (°)" value={t.angle} onChangeText={(x) => setT({ ...t, angle: x })} keyboardType="decimal-pad" testID="crf-angle" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="crf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="crf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Values of the wave"
              rows={[
                ['peak reached', `${fmtCrest(r.top)} V`],
                ['RMS', `${fmtCrest(r.rms)} V`],
                ['average of |v|', `${fmtCrest(r.average)} V`],
                ['mean (DC meter)', `${fmtCrest(r.dc)} V`],
              ]}
              testID="crf-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The wave</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${label} wave, two cycles. RMS line at ${fmtCrest(r.rms)} V, average line at ${fmtCrest(r.average)} V.`} style={{ alignItems: 'center' }}>
              <Plot r={r} squared={false} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="RMS" />
              <LegendItem color={c.warning} mark="- -" label="average of |v|" />
            </Row>
            <T variant="h3">The wave squared</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The square of the wave, never below zero. Its mean is ${fmtCrest(r.rms * r.rms)} V².`} style={{ alignItems: 'center' }}>
              <Plot r={r} squared />
            </View>
            <T variant="small" testID="crf-square">{`Mean of the square = ${fmtCrest(r.rms * r.rms)} V² (the line). Its root is the RMS value, ${fmtCrest(r.rms)} V. A battery of ${fmtCrest(r.rms)} V would heat the load just as much.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What a cheap meter shows</T>
            <T variant="small" testID="crf-meter">
              {`It measures the average of |v| and multiplies by 1.111: ${fmtCrest(r.average)} × 1.111 = ${fmtCrest(r.cheap)} V. ${off ? 'That is right, because 1.111 is the form factor of this wave too.' : `The true RMS is ${fmtCrest(r.rms)} V, so it reads ${fmtCrest(Math.abs(r.error))}% too ${r.error > 0 ? 'high' : 'low'}. A true-RMS meter is needed.`}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'form factor = RMS / average\ncrest factor = peak / RMS\nsine: 1.111 and 1.414'}
            </T>
            <T variant="small">{'Insulation must stand the peak, while heating follows the RMS value. The crest factor links the two.'}</T>
            <T variant="small">{'Neither factor is ever below 1. Only a square wave, or steady DC, reaches 1 for both.'}</T>
            <T variant="caption" tone="faint">
              {'The average here is that of |v|. For a sine this is the textbook average over half a cycle. Ideal shapes and a pure resistance are assumed, and the meters respond to the whole wave with its DC part. Some real AC ranges block DC.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="crestfac" />
      </Stack>
    </Screen>
  );
}
