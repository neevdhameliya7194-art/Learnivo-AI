import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { dctWave, parseDct, showPlate, solveDct, type DctResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Row of a photo', samples: '52, 55, 61, 66, 70, 61, 64, 73', step: '10' },
  { label: 'Finer step', samples: '52, 55, 61, 66, 70, 61, 64, 73', step: '2' },
  { label: 'Smooth ramp', samples: '10 20 30 40 50 60 70 80', step: '8' },
  { label: 'Sharp edge', samples: '10 10 10 10 90 90 90 90', step: '8' },
  { label: 'Up and down', samples: '20 60 20 60 20 60 20 60', step: '8' },
];

/** The samples with the signal rebuilt so far, and under them the coefficients with their stored numbers. */
function Drawing({ r, step, width }: { r: DctResult; step: number; width: number }) {
  const { c } = useTheme();
  const { samples } = r.input;
  const n = samples.length;
  const now = r.frames[step]!;
  const partial = (last: number, t: number) => r.used.reduce((a, x, k) => (k <= last ? a + x * dctWave(k, t, n) : a), 0);
  const [left, h] = [8, 130];
  const w = width - 2 * left;
  const top = 22;
  const X = (t: number) => left + ((t + 0.5) / n) * w;
  const spots = Array.from({ length: 121 }, (_, i) => -0.5 + (i / 120) * n);
  // One scale for all steps, so that the curve can be compared.
  const everything = [0, ...samples, ...r.frames.flatMap((f) => spots.map((t) => partial(f.k ?? -1, t)))];
  const [lo, hi] = [Math.min(...everything), Math.max(...everything)];
  const Y = (v: number) => top + 6 + (h - 12) * (1 - (v - lo) / (hi - lo));
  const path = (fn: (t: number) => number) => spots.map((t, i) => `${i ? 'L' : 'M'}${X(t).toFixed(1)},${fn(t).toFixed(1)}`).join('');
  const waveTop = top + h + 12;
  const barTop = waveTop + 62;
  const half = 44;
  const mid = barTop + half;
  // X[0] is often far larger than the rest, so the others set the scale and X[0] may be cut off.
  const biggest = Math.max(r.input.step, ...r.coefficients.slice(1).map(Math.abs));
  const bw = w / n;
  const B = (v: number) => Math.max(-half, Math.min(half, (v / biggest) * half));
  return (
    <Svg width={width} height={mid + half + 48}>
      <SvgText x={2} y={13} fontSize={12} fontWeight="700" fill={c.text}>
        The signal
      </SvgText>
      <Line x1={left} y1={Y(0)} x2={left + w} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Path d={path((t) => Y(partial(now.k ?? -1, t)))} stroke={c.accent} strokeWidth={3} fill="none" />
      {samples.map((x, t) => (
        <Circle key={t} cx={X(t)} cy={Y(x)} r={5} fill={c.text} />
      ))}
      {now.k === undefined ? null : <Path d={path((t) => waveTop + 20 - 16 * Math.sign(r.used[now.k!]!) * Math.cos(((2 * t + 1) * now.k! * Math.PI) / (2 * n)))} stroke={c.warning} strokeWidth={2.5} fill="none" />}
      <SvgText x={2} y={barTop - 8} fontSize={12} fontWeight="700" fill={c.text}>
        Coefficients, and the numbers stored
      </SvgText>
      <Line x1={left} y1={mid} x2={left + w} y2={mid} stroke={c.textMuted} strokeWidth={1} />
      {r.coefficients.map((x, k) => {
        const b = B(x);
        const x0 = left + k * bw + bw * 0.2;
        const cut = Math.abs(x) > biggest;
        const colour = k === now.k ? c.warning : c.secondary;
        return (
          <G key={k}>
            <Rect x={x0} y={Math.min(mid, mid - b)} width={bw * 0.6} height={Math.max(1, Math.abs(b))} fill={colour} fillOpacity={r.levels[k] ? 0.6 : 0.12} stroke={colour} strokeWidth={1.5} strokeDasharray={r.levels[k] ? undefined : '3 3'} />
            {cut ? <Line x1={x0 - 4} y1={mid - Math.sign(x) * (half - 12)} x2={x0 + bw * 0.6 + 4} y2={mid - Math.sign(x) * (half - 6)} stroke={c.bgElevated} strokeWidth={4} /> : null}
            <SvgText x={left + (k + 0.5) * bw} y={mid + half + 15} fontSize={10} textAnchor="middle" fill={c.text}>
              {showPlate(Number(x.toPrecision(3)))}
            </SvgText>
            <SvgText x={left + (k + 0.5) * bw} y={mid + half + 34} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {showPlate(r.levels[k]!)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function DctLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseDct(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DctResult>(() => solveDct(parseDct(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDct(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`dc-${key}`} />
    </View>
  );

  return (
    <Screen title="DCT: discrete cosine transform" subtitle="Turn a row of pixels into cosines, and throw most of them away." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`dc-example-${i}`} />
              ))}
            </Row>
            <Input label="Samples" value={f.samples} onChangeText={(samples) => setF({ ...f, samples })} autoCorrect={false} autoCapitalize="none" testID="dc-samples" />
            <Row gap={space.sm}>
              {field('step', 'Step size for rounding')}
            </Row>
            <T variant="caption" tone="faint">
              A larger step makes a smaller file and a larger error.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Samples ${r.input.samples.map(showPlate).join(', ')}. Rebuilt so far: ${now.sum.map(showPlate).join(', ')}. Coefficients: ${r.coefficients.map(showPlate).join(', ')}, stored as ${r.levels.map(showPlate).join(', ')}.`}
            >
              <Drawing r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="rebuilt so far" />
              <LegendItem color={c.text} mark="●" label="samples" />
              <LegendItem color={c.secondary} mark="2" label="coefficients" />
              <LegendItem color={c.warning} mark="3" label="the cosine added now" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="dc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'X[k] = c·Σ x[n]·cos((2n + 1)kπ / 2N)\nc = √(1/N) for k = 0, else √(2/N)'}
            </T>
            <T variant="small">Neighbouring pixels are mostly alike, so nearly all of the energy ends up in the first few coefficients.</T>
            <T variant="small">The transform itself loses nothing. Only the rounding does, and the step size says how much.</T>
            <T variant="small">A sharp edge needs many cosines. When some are missing, ripples appear beside it, which you can see around letters in a JPEG picture.</T>
            <T variant="caption" tone="faint">
              One row of up to 8 samples and one step size for all. JPEG first takes 128 away from every pixel, transforms blocks of 8 × 8 along rows and columns, and uses larger steps for faster cosines. The stored numbers are then packed with Huffman coding.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dct" />
      </Stack>
    </Screen>
  );
}
