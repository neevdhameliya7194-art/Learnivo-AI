import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { MOVAVG_EXAMPLES, fmtMovAvg, movAvgGain, movAvgTime, parseMovAvg, solveMovAvg, type MovAvgResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { points: string; fs: string; f: string };

const H = 180;
const PAD = { l: 38, r: 12, t: 12, b: 26 };

/** Gain against frequency from 0 to fs/2, with the test frequency and the −3 dB level marked. */
function GainChart({ r, width }: { r: MovAvgResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const { points: M, fs, f } = r.input;
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const x = (hz: number) => PAD.l + (hz / (fs / 2)) * plotW;
  const y = (g: number) => PAD.t + plotH * (1 - g);
  const N = 240;
  const curve = Array.from({ length: N + 1 }, (_, i) => {
    const hz = ((i / N) * fs) / 2;
    return `${x(hz)},${y(movAvgGain(M, hz, fs))}`;
  }).join(' ');
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={PAD.l} y1={y(0)} x2={w - PAD.r} y2={y(0)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={y(0)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={y(Math.SQRT1_2)} x2={w - PAD.r} y2={y(Math.SQRT1_2)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />
        <Polyline points={curve} fill="none" stroke={c.secondary} strokeWidth={2} />
        <Line x1={x(f)} y1={y(0)} x2={x(f)} y2={y(r.gain)} stroke={c.accent} strokeWidth={1.5} />
        <Circle cx={x(f)} cy={y(r.gain)} r={5} fill={c.accent} stroke={c.text} strokeWidth={1} />
        <SvgText x={PAD.l - 4} y={PAD.t + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          1
        </SvgText>
        <SvgText x={PAD.l - 4} y={y(Math.SQRT1_2) + 3} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0.707
        </SvgText>
        <SvgText x={PAD.l - 4} y={y(0)} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={PAD.l} y={H - 8} fontSize={10} fill={c.textMuted}>
          0 Hz
        </SvgText>
        <SvgText x={w - PAD.r} y={H - 8} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {`${fmtMovAvg(fs / 2)} Hz (fs/2)`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** The test cosine and the filter's output, one dot per sample. */
function WaveChart({ r, width }: { r: MovAvgResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const n = r.x.length;
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (i / (n - 1)) * plotW;
  const y = (v: number) => PAD.t + plotH * (0.5 - v / 2);
  const line = (vs: number[]) => vs.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  const full = r.input.points - 1;
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={PAD.l} y1={y(0)} x2={w - PAD.r} y2={y(0)} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={x(full)} y1={PAD.t} x2={x(full)} y2={PAD.t + plotH} stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />
        <Polyline points={line(r.x)} fill="none" stroke={c.secondary} strokeWidth={1.5} />
        <Polyline points={line(r.y)} fill="none" stroke={c.accent} strokeWidth={2} />
        {r.x.map((v, i) => (
          <Circle key={`x${i}`} cx={x(i)} cy={y(v)} r={2.5} fill={c.secondary} />
        ))}
        {r.y.map((v, i) => (
          <Circle key={`y${i}`} cx={x(i)} cy={y(v)} r={3} fill={c.accent} />
        ))}
        <SvgText x={PAD.l - 4} y={PAD.t + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          1
        </SvgText>
        <SvgText x={PAD.l - 4} y={y(0) + 3} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
        <SvgText x={PAD.l - 4} y={PAD.t + plotH} fontSize={10} textAnchor="end" fill={c.textMuted}>
          −1
        </SvgText>
        <SvgText x={PAD.l} y={H - 8} fontSize={10} fill={c.textMuted}>
          n = 0
        </SvgText>
        <SvgText x={w - PAD.r} y={H - 8} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {`n = ${n - 1}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const E0 = MOVAVG_EXAMPLES[0];
const solve = (f: Fields) => {
  const v = parseMovAvg(f.points, f.fs, f.f);
  return v.values ? { r: solveMovAvg(v.values) } : { error: v.error };
};

export default function MovAvgLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>({ points: E0.points, fs: E0.fs, f: E0.f });
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MovAvgResult>(() => solve({ points: E0.points, fs: E0.fs, f: E0.f }).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const M = r.input.points;
  const peak = Math.max(...r.y.slice(M - 1).map(Math.abs));

  return (
    <Screen title="Moving-average filter" subtitle="Average the last M samples: what gets through, what is removed, and what it costs in delay." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MOVAVG_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.points === e.points && f.fs === e.fs && f.f === e.f} onPress={() => setF({ points: e.points, fs: e.fs, f: e.f })} testID={`mv-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Points M (2 to 64)" value={f.points} onChangeText={(v) => setF({ ...f, points: v })} keyboardType="number-pad" testID="mv-points" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Sampling frequency fs (Hz)" value={f.fs} onChangeText={(v) => setF({ ...f, fs: v })} keyboardType="decimal-pad" testID="mv-fs" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Signal frequency f (Hz)" value={f.f} onChangeText={(v) => setF({ ...f, f: v })} keyboardType="decimal-pad" testID="mv-f" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="mv-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="mv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mv-working">
              {r.working}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Gain at every frequency</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Gain of the ${M}-point moving average from 0 hertz to ${fmtMovAvg(r.input.fs / 2)} hertz. It starts at 1, falls to 0.707 at ${fmtMovAvg(r.cutoff)} hertz and to 0 at ${r.nulls.map((v) => fmtMovAvg(v)).join(', ')} hertz. At ${fmtMovAvg(r.input.f)} hertz it is ${fmtMovAvg(r.gain)}.`}
              style={{ alignItems: 'center' }}
            >
              <GainChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="gain |H(f)|" />
              <LegendItem color={c.accent} mark="●" label={`your signal, ${fmtMovAvg(r.input.f)} Hz`} />
              <LegendItem color={c.warning} mark="- -" label="−3 dB (0.707)" />
            </Row>
            <T variant="small" testID="mv-nulls">
              {`Removed completely: ${r.nulls.length <= 6 ? r.nulls.map((v) => fmtMovAvg(v)).join(', ') : `${r.nulls.slice(0, 4).map((v) => fmtMovAvg(v)).join(', ')}, … , ${fmtMovAvg(r.nulls.at(-1)!)}`} Hz (every multiple of fs/M = ${fmtMovAvg(r.input.fs / M)} Hz up to fs/2).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Sample by sample</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`A cosine of ${fmtMovAvg(r.input.f)} hertz and the filter's output for ${r.x.length} samples. After the first ${M - 1} samples the output swings between plus and minus ${fmtMovAvg(peak)}.`} style={{ alignItems: 'center' }}>
              <WaveChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="x" label="input, cos(2πfn/fs)" />
              <LegendItem color={c.accent} mark="y" label="output, the average of the last M inputs" />
              <LegendItem color={c.warning} mark="- -" label="window full from here" />
            </Row>
            <T variant="small" testID="mv-wave">
              {r.removed ? `From sample ${M - 1} on, the output is 0: the window always holds a whole number of cycles, which average to nothing. Before that the window is still filling.` : `From sample ${M - 1} on, the output is the input scaled by ${fmtMovAvg(r.gain)} and shifted ${fmtMovAvg(r.delaySamples)} sample${r.delaySamples === 1 ? '' : 's'} (${movAvgTime(r.delaySeconds)}) later. Before that the window is still filling.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'y[n] = (x[n] + x[n − 1] + … + x[n − M + 1]) / M\n|H(f)| = |sin(πfM/fs) ÷ (M·sin(πf/fs))|'}</T>
            <T variant="small">{'Nulls at every multiple of fs/M: a whole number of cycles fits in the window and averages to zero. To remove mains hum, make the window exactly one hum cycle long.'}</T>
            <T variant="small">{'Delay (M − 1)/2 samples for every frequency (linear phase). White-noise power falls by a factor M, so the rms noise falls by √M.'}</T>
            <T variant="small">{'A longer window removes more noise, but it also lowers the −3 dB frequency and adds delay. The side lobes are high: the first is only about 13 dB down, so this is a poor filter for separating two nearby frequencies.'}</T>
            <T variant="caption" tone="faint">
              {'The window is causal (the present and past samples) with equal weights. Samples before n = 0 are taken as zero, which is why the first M − 1 outputs differ. In the odd side lobes the output is also turned upside down, which the gain does not show. Noise figures assume white noise, the same at every frequency.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="movavg" />
      </Stack>
    </Screen>
  );
}
