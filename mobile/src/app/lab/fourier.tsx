import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import { parseFourier, partialSum, showFourier, solveFourier, WAVE_INFO, waveValue, type FourierResult, type FourierWave } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const WAVES: FourierWave[] = ['square', 'triangle', 'sawtooth'];

/** Two periods of the wave (dashed) and the partial sum (solid), with the chosen point marked. */
function Plot({ r, width }: { r: FourierResult; width: number }) {
  const { c } = useTheme();
  const h = 160;
  const { wave, amplitude: A, harmonics: N, at } = r.input;
  const top = Math.max(A, r.peak) * 1.08;
  const x = (u: number) => 10 + (u / 2) * (width - 20);
  const y = (v: number) => h / 2 - (v / top) * (h / 2 - 6);
  const samples = 240;
  const sum = Array.from({ length: samples + 1 }, (_, i) => {
    const u = (2 * i) / samples;
    return `${x(u).toFixed(1)},${y(partialSum(wave, A, N, u)).toFixed(1)}`;
  }).join(' ');
  const exact = Array.from({ length: samples + 1 }, (_, i) => {
    const u = (2 * i) / samples;
    return `${x(u).toFixed(1)},${y(waveValue(wave, A, u + 1e-9)).toFixed(1)}`;
  }).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={10} y1={y(0)} x2={width - 10} y2={y(0)} stroke={c.textFaint} strokeWidth={1} />
      <Polyline points={exact} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="4 4" />
      <Polyline points={sum} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <Line x1={x(at)} y1={6} x2={x(at)} y2={h - 6} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
    </Svg>
  );
}

export default function FourierLab() {
  const { c } = useTheme();
  const [wave, setWave] = useState<FourierWave>('square');
  const [amp, setAmp] = useState('1');
  const [n, setN] = useState('9');
  const [at, setAt] = useState('0.25');
  const [width, setWidth] = useState(320);
  const parsed = parseFourier(wave, amp, n, at);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FourierResult>(() => solveFourier(parseFourier('square', '1', '9', '0.25').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFourier(parsed.values));
  const r = last;
  const info = WAVE_INFO[r.input.wave];
  const shownTerms = r.terms.slice(0, 8);

  return (
    <Screen title="Fourier series" subtitle="Build a square, triangle or sawtooth wave from sine waves, and watch the partial sum close in." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {WAVES.map((w) => (
                <Chip key={w} label={WAVE_INFO[w].name} selected={wave === w} onPress={() => setWave(w)} testID={`fs-${w}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {['1', '3', '9', '25', '99'].map((k) => (
                <Chip key={k} label={`Up to n = ${k}`} selected={n === k} onPress={() => setN(k)} testID={`fs-n-${k}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Amplitude A" value={amp} onChangeText={setAmp} keyboardType="decimal-pad" testID="fs-amp" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Highest harmonic n" value={n} onChangeText={setN} keyboardType="number-pad" testID="fs-harmonics" />
              </View>
            </Row>
            <Input label="Point to check, as a fraction of the period (0 to 1)" value={at} onChangeText={setAt} keyboardType="decimal-pad" testID="fs-at" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Two periods of the ${info.name.toLowerCase()} and its partial sum with ${r.terms.length} sine terms. The partial sum peaks at ${showFourier(r.peak)}.`}>
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Partial sum" />
              <LegendItem color={c.textMuted} mark="- -" label="The wave" />
              <LegendItem color={c.secondary} mark="|" label="Point checked" />
            </Row>
            <T variant="small" testID="fs-formula">
              {info.formula}
            </T>
            <MonoTable label="The first sine coefficients" header={['n', 'b_n']} rows={shownTerms.map((t) => [String(t.n), showFourier(t.b)])} testID="fs-terms" />
            {r.terms.length > shownTerms.length ? (
              <T variant="caption" tone="faint">
                {`…and ${r.terms.length - shownTerms.length} more terms.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How close is it?</T>
            <T variant="small" testID="fs-power">
              {`${r.terms.length === 1 ? 'This term carries' : `These ${r.terms.length} terms carry`} ${showFourier(r.powerShare * 100)}% of the wave's average power (${info.power}), by Parseval's theorem.`}
            </T>
            <T variant="small" tone="muted" testID="fs-peak">
              {r.input.wave === 'triangle'
                ? `Highest point of the partial sum: ${showFourier(r.peak)} (the wave reaches ${showFourier(r.input.amplitude)}). A triangle has no jumps, so its terms shrink as 1/n² and it converges quickly.`
                : `Highest point of the partial sum: ${showFourier(r.peak)}, against ${showFourier(r.input.amplitude)} for the wave. Next to a jump the partial sum overshoots by about 9% of the jump however many terms you add (the Gibbs phenomenon).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A periodic signal is a sum of sines and cosines at whole-number multiples of its frequency. These three waves are odd, so only sine terms appear.'}</T>
            <T variant="small">{'Jumps make the coefficients shrink slowly (1/n) and cause the Gibbs overshoot; a continuous wave like the triangle has coefficients shrinking as 1/n².'}</T>
            <T variant="caption" tone="faint">
              {'Period T, time written as a fraction of T, no DC offset. Exactly at a jump the series gives the midpoint (0). Values to 4 significant figures. Cosine terms, other waves and the Fourier transform are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fourier" />
      </Stack>
    </Screen>
  );
}
