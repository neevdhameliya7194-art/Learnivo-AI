import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtNotchFilt, NOTCHFILT_EXAMPLES, notchFiltGain, notchFiltRun, parseNotchFilt, solveNotchFilt, type NotchFiltResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { fs: string; f0: string; bw: string; keep: string };

/** Gain from 0 Hz to half the sampling rate. */
function Gain({ r, width }: { r: NotchFiltResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 270), 520);
  const { fs, f0, keep } = r.input;
  const X = (hz: number) => 42 + (hz / (fs / 2)) * (w - 56);
  const Y = (g: number) => 140 - g * 118;
  // Even steps, and extra ones where the curve is steep.
  const at = [...Array.from({ length: 161 }, (_, i) => (i * fs) / 320), ...Array.from({ length: 121 }, (_, i) => f0 + ((i - 60) / 15) * r.input.bw)].filter((v) => v >= 0 && v <= fs / 2).sort((a, b) => a - b);
  return (
    <Svg width={w} height={178}>
      <G>
        {[0, 0.5, 1].map((g) => (
          <SvgText key={g} x={36} y={Y(g) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${g * 100}%`}
          </SvgText>
        ))}
        <Line x1={42} x2={w - 14} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={42} x2={w - 14} y1={Y(Math.SQRT1_2)} y2={Y(Math.SQRT1_2)} stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="4 4" />
        <Polyline points={at.map((v) => `${X(v)},${Y(notchFiltGain(r, fs, v))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.4} />
        <Circle cx={X(f0)} cy={Y(0)} r={5} fill={c.danger} />
        <Circle cx={X(keep)} cy={Y(r.gainKeep)} r={6} fill={c.secondary} />
        <SvgText x={42} y={157} fontSize={11} fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - 14} y={157} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtNotchFilt(fs / 2)} Hz`}
        </SvgText>
        <SvgText x={(42 + w - 14) / 2} y={173} fontSize={12} textAnchor="middle" fill={c.text}>
          frequency
        </SvgText>
      </G>
    </Svg>
  );
}

/** The wanted wave with hum on it, before and after the filter. */
function Trace({ r, width }: { r: NotchFiltResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 270), 520);
  const { fs, f0, keep } = r.input;
  const n = Math.min(1200, Math.max(60, Math.round(Math.max((3 * fs) / keep, 1.3 * r.settle))));
  const x = Array.from({ length: n }, (_, i) => Math.sin((2 * Math.PI * keep * i) / fs) + 0.6 * Math.sin((2 * Math.PI * f0 * i) / fs));
  const y = notchFiltRun(r, x);
  const X = (i: number) => 8 + (i / (n - 1)) * (w - 16);
  const line = (v: number[], mid: number) => v.map((q, i) => `${X(i).toFixed(1)},${(mid - q * 32).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={266}>
      <G>
        <SvgText x={8} y={14} fontSize={12} fill={c.text}>
          before
        </SvgText>
        <Polyline points={line(x, 74)} fill="none" stroke={c.danger} strokeWidth={1.5} />
        <SvgText x={8} y={140} fontSize={12} fill={c.text}>
          after
        </SvgText>
        <Polyline points={line(y, 196)} fill="none" stroke={c.accent} strokeWidth={2} />
        {r.settle < n ? <Line x1={X(r.settle)} x2={X(r.settle)} y1={146} y2={246} stroke={c.textMuted} strokeWidth={1.4} strokeDasharray="4 4" /> : null}
        <SvgText x={w - 8} y={261} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtNotchFilt((1000 * n) / fs)} ms`}
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'fs', label: 'Sampling rate (Hz)' },
  { key: 'f0', label: 'Remove (Hz)' },
  { key: 'bw', label: 'Width of the notch (Hz)' },
  { key: 'keep', label: 'Wanted signal (Hz)' },
];
/** A signed term such as " − 1.578·x[n−1]". */
const term = (v: number, name: string) => ` ${v < 0 ? '−' : '+'} ${fmtNotchFilt(Math.abs(v))}·${name}`;
const pickFields = (e: Fields): Fields => ({ fs: e.fs, f0: e.f0, bw: e.bw, keep: e.keep });
const START = pickFields(NOTCHFILT_EXAMPLES[0]!);

export default function NotchFiltLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseNotchFilt(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NotchFiltResult>(() => solveNotchFilt(parseNotchFilt(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNotchFilt(parsed.values));
  const r = last;
  const f = fmtNotchFilt;
  const { fs, f0 } = r.input;

  return (
    <Screen title="Notch filter" subtitle="Take one frequency out of a signal and leave the rest alone." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {NOTCHFILT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`nof-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} autoCapitalize="none" autoCorrect={false} testID={`nof-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nof-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="nof-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What gets through</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Gain against frequency. It is zero at ${f(f0)} hertz and ${f(100 * r.gainKeep)} percent at the wanted signal.`} style={{ alignItems: 'center' }}>
              <Gain r={r} width={width} />
            </View>
            <T variant="h3">The signal in time</T>
            <View accessible accessibilityRole="image" accessibilityLabel="The wanted wave with hum before the filter, and after it once the filter has settled." style={{ alignItems: 'center' }}>
              <Trace r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="~" label="removed, or signal with hum" />
              <LegendItem color={c.secondary} mark="●" label="wanted signal" />
              <LegendItem color={c.accent} mark="~" label="filter" />
              <LegendItem color={c.textMuted} mark="¦" label="70.7% above, settled below" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The filter</T>
            <T variant="small" testID="nof-zeros">{`Zeros on the unit circle at ±360° × ${f(f0)} ÷ ${f(fs)} = ±${f(r.angle)}°. The slowest pole is ${f(r.radius)} from the centre.`}</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="nof-equation">
              {`y[n] = ${f(r.b[0])}·x[n]${term(r.b[1], 'x[n−1]')}${term(r.b[2], 'x[n−2]')}${term(-r.a[0], 'y[n−1]')}${term(-r.a[1], 'y[n−2]')}`}
            </T>
            <T variant="small" testID="nof-edges">{`The gain is below 70.7% (−3 dB) from ${f(r.low)} to ${f(r.high)} Hz, ${f(r.input.bw)} Hz wide.`}</T>
            <T variant="small" testID="nof-settle">{`Ringing falls to 1% after ln 0.01 ÷ ln ${f(r.radius)}: ${r.settle} samples, ${f((1000 * r.settle) / fs)} ms.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'top part: 1 − 2cos θ·z⁻¹ + z⁻²,  θ = 2π·f0 ÷ fs'}
            </T>
            <T variant="small">{'A zero on the unit circle removes its frequency completely. A pole close behind it brings the gain back to 1 a little further away.'}</T>
            <T variant="small">{'The nearer the pole is to the circle, the narrower the notch and the longer the ringing. You cannot have a narrow and a fast filter.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one frequency. Real mains hum also has harmonics at 100 and 150 Hz, and drifts a little, so a very narrow notch can miss it. The phase of nearby frequencies changes too, which can distort an ECG.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="notchfilt" />
      </Stack>
    </Screen>
  );
}
