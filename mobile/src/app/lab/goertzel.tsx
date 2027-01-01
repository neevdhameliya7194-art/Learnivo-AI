import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { goertzelShow, parseGoertzel, solveGoertzel, type GoertzelResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cosine at bin 2', x: '1 0 -1 0 1 0 -1 0', k: '2' },
  { label: 'Wrong bin', x: '1 0 -1 0 1 0 -1 0', k: '1' },
  { label: 'Two tones', x: '2 0 -1.414 0 0 0 1.414 0 -2 0 1.414 0 0 0 -1.414 0', k: '3' },
  { label: 'Off-bin tone', x: '1 0.556 -0.383 -0.981 -0.707 0.195 0.924 0.831 0 -0.831 -0.924 -0.195 0.707 0.981 0.383 -0.556', k: '2' },
];

function Plots({ r, width }: { r: GoertzelResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const left = 30;
  const right = 8;
  const n = r.n;
  const step = (w - left - right) / n;
  const cx = (i: number) => left + step * (i + 0.5);
  // Samples x[n]: stems around a middle line.
  const sh = 110;
  const mid = 10 + (sh - 20) / 2;
  const xmax = Math.max(1e-9, ...r.input.samples.map(Math.abs));
  const sy = (v: number) => mid - (v / xmax) * ((sh - 20) / 2);
  // Spectrum |X[b]|.
  const top2 = sh + 22;
  const bh = 120;
  const base = top2 + bh;
  const mmax = Math.max(1e-9, ...r.spectrum);
  const by = (v: number) => base - (v / mmax) * (bh - 8);
  const h = base + 22;
  const bw = Math.max(3, Math.min(18, step * 0.6));
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={4} y={12} fontSize={11} fontWeight="700" fill={c.text}>
          x[n]
        </SvgText>
        <Line x1={left} x2={w - right} y1={mid} y2={mid} stroke={c.border} strokeWidth={1} />
        {r.input.samples.map((v, i) => (
          <G key={`x${i}`}>
            <Line x1={cx(i)} x2={cx(i)} y1={mid} y2={sy(v)} stroke={c.secondary} strokeWidth={2} />
            <Circle cx={cx(i)} cy={sy(v)} r={3.5} fill={c.secondary} />
          </G>
        ))}
        <SvgText x={4} y={top2 + 4} fontSize={11} fontWeight="700" fill={c.text}>
          |X[k]|
        </SvgText>
        <Line x1={left} x2={w - right} y1={base} y2={base} stroke={c.border} strokeWidth={1} />
        {r.spectrum.map((v, b) => {
          const mine = b === r.input.k;
          return (
            <G key={`b${b}`}>
              <Rect x={cx(b) - bw / 2} y={by(v)} width={bw} height={Math.max(0.5, base - by(v))} fill={mine ? c.accent : c.secondary} fillOpacity={mine ? 0.9 : 0.35} stroke={mine ? c.accent : c.secondary} strokeWidth={1} />
              {n <= 16 || b % 2 === 0 ? (
                <SvgText x={cx(b)} y={base + 14} fontSize={10} fontWeight={mine ? '800' : '600'} textAnchor="middle" fill={c.text}>
                  {b}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function GoertzelLab() {
  const { c } = useTheme();
  const [x, setX] = useState(EXAMPLES[0]!.x);
  const [k, setK] = useState(EXAMPLES[0]!.k);
  const [width, setWidth] = useState(320);
  const parsed = parseGoertzel(x, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GoertzelResult>(() => solveGoertzel(parseGoertzel(EXAMPLES[0]!.x, EXAMPLES[0]!.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGoertzel(parsed.values));
  const r = last;
  const n = r.n;
  const fft = Math.ceil(Math.log2(n));

  return (
    <Screen title="Goertzel algorithm" subtitle="One frequency bin of the DFT from a two-term recursion: how tone detectors find a single frequency without a full FFT." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && k === e.k}
                  onPress={() => {
                    setX(e.x);
                    setK(e.k);
                  }}
                  testID={`gz-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Samples x[0] … x[N − 1] (4 to 32 numbers)" value={x} onChangeText={setX} keyboardType="numbers-and-punctuation" autoCorrect={false} multiline testID="gz-x" />
            <Input label="Bin k to detect (0 to N − 1)" value={k} onChangeText={setK} keyboardType="number-pad" testID="gz-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gz-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="gz-peak">
              {`The strongest bin from 0 to ${Math.floor(n / 2)} is k = ${r.peak} (|X| = ${goertzelShow(r.spectrum[r.peak]!)}). Cost for one bin: ${n} real multiplications in the loop; a radix-2 FFT of ${2 ** fft} points needs about ${(2 ** fft / 2) * fft} complex ones for all bins, so Goertzel wins when you need fewer than about ${fft} bins.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Signal and spectrum</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Stem plot of ${n} samples and a bar chart of |X[k]| for every bin; bin ${r.input.k} is highlighted with height ${goertzelShow(r.mag)}.`}>
              <Plots r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="Samples and other bins" />
              <LegendItem color={c.accent} mark="■" label={`Bin k = ${r.input.k}`} />
            </Row>
            <MonoTable label="The recursion" header={['n', 'x[n]', 's[n]']} rows={r.rows.map((q) => [String(q.n), goertzelShow(q.x), goertzelShow(q.s)])} testID="gz-rows" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'coeff = 2cos(2πk/N)\ns[n] = x[n] + coeff·s[n−1] − s[n−2]\nX[k] = e^{j2πk/N}·s[N−1] − s[N−2]\n|X[k]|² = s1² + s2² − coeff·s1·s2'}
            </T>
            <T variant="small">{'It is a second-order IIR filter with poles on the unit circle at e^{±j2πk/N}: it resonates at bin k, so a tone at that frequency makes s[n] grow while other tones stay small. Telephone keypads (DTMF) use eight such filters, one per tone.'}</T>
            <T variant="small">{'A tone between bins (the off-bin example) leaks into neighbouring bins, so its peak is lower and spread out. Choosing N so each tone sits close to a bin keeps the detector sharp.'}</T>
            <T variant="caption" tone="faint">{'The recursion on real hardware can lose accuracy for long blocks; here N is at most 32 and every value is checked against a direct DFT.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="goertzel" />
      </Stack>
    </Screen>
  );
}
