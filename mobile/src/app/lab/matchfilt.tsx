import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseMatchFilt, showMatch, solveMatchFilt, type MatchFiltResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Radar echo', pulse: '1, 1, 1, -1, -1, 1, -1', rec: '0.4, -0.6, 0.3, 1.5, 0.6, 1.2, -0.7, -1.4, 0.5, -1.3, 0.2, -0.4', sigma: '0.5', other: '' },
  { label: 'Flat pulse', pulse: '1, 1, 1, 1, 1, 1, 1', rec: '0.4, -0.6, 0.3, 1.5, 0.6, 1.2, 1.3, 0.6, 1.5, 0.7, 0.2, -0.4', sigma: '0.5', other: '' },
  { label: 'Against an average', pulse: '1, 2, 3, 2', rec: '0.2, -0.3, 1.1, 1.8, 3.4, 1.7, 0.1, 0.3', sigma: '1', other: '1, 1, 1, 1' },
  { label: 'Only noise', pulse: '1, 2, 3, 2', rec: '0.9, -1.1, 0.4, 1.3, -0.8, 0.2, 1.0, -0.5', sigma: '1', other: '' },
];

/** Received samples above, filter output below, with the pulse laid at the chosen step. */
function Plots({ r, at, width }: { r: MatchFiltResult; at: number; width: number }) {
  const { c } = useTheme();
  const { pulse, received } = r.input;
  const [x0, x1] = [30, width - 14];
  const X = (n: number) => x0 + ((x1 - x0) * (n + 0.5)) / received.length;
  const from = at - pulse.length + 1;
  const big = Math.max(...received.map(Math.abs), ...pulse.map(Math.abs));
  const ys = r.steps.map((s) => s.y);
  const bigY = Math.max(...ys.map(Math.abs), r.energy);
  const [mid, half] = [84, 54];
  const Y1 = (v: number) => mid - (v / big) * half;
  const [lo, tall] = [mid + half + 158, 104];
  const Y2 = (v: number) => lo - (v / bigY) * tall;
  const every = received.length > 14 ? 5 : received.length > 9 ? 2 : 1;
  const floor = Math.max(lo + 12, ...ys.map((v) => Y2(v) + 10));
  return (
    <Svg width={width} height={floor + 24}>
      <SvgText x={4} y={14} fontSize={13} fontWeight="700" fill={c.text}>
        received, with the pulse laid over it
      </SvgText>
      <Line x1={x0} y1={mid} x2={x1} y2={mid} stroke={c.textMuted} strokeWidth={1} />
      {pulse.map((v, k) => (from + k >= 0 ? <Rect key={k} x={X(from + k) - 7} y={Math.min(Y1(v), mid)} width={14} height={Math.max(1, Math.abs(Y1(v) - mid))} fill={c.warning} fillOpacity={0.4} /> : null))}
      {received.map((v, n) => (
        <G key={n}>
          <Line x1={X(n)} y1={mid} x2={X(n)} y2={Y1(v)} stroke={c.secondary} strokeWidth={2.5} />
          <Circle cx={X(n)} cy={Y1(v)} r={4} fill={c.secondary} />
        </G>
      ))}
      <SvgText x={4} y={mid + half + 32} fontSize={13} fontWeight="700" fill={c.text}>
        filter output y[n]
      </SvgText>
      <Line x1={x0} y1={Y2(r.energy / 2)} x2={x1} y2={Y2(r.energy / 2)} stroke={c.warning} strokeWidth={2} strokeDasharray="4 4" />
      <SvgText x={x0 - 4} y={Y2(r.energy / 2) + 4} fontSize={12} textAnchor="end" fill={c.text}>
        E/2
      </SvgText>
      <Line x1={x0} y1={lo} x2={x1} y2={lo} stroke={c.textMuted} strokeWidth={1} />
      {ys.map((v, n) => (
        <G key={n}>
          <Line x1={X(n)} y1={lo} x2={X(n)} y2={Y2(v)} stroke={c.accent} strokeWidth={n === at ? 6 : 3} strokeOpacity={n <= at ? 1 : 0.35} />
          {n === at ? <Circle cx={X(n)} cy={Y2(v)} r={6} fill={c.accent} /> : null}
          {n % every === 0 ? (
            <SvgText x={X(n)} y={floor + 14} fontSize={12} textAnchor="middle" fill={c.text}>
              {String(n)}
            </SvgText>
          ) : null}
        </G>
      ))}
    </Svg>
  );
}

export default function MatchFiltLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMatchFilt(f.pulse, f.rec, f.sigma, f.other);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MatchFiltResult>(() => solveMatchFilt(parseMatchFilt(e0.pulse, e0.rec, e0.sigma, e0.other).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMatchFilt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const field = (key: 'pulse' | 'rec' | 'sigma' | 'other', label: string) => (
    <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numbers-and-punctuation" autoCorrect={false} testID={`mf-${key}`} />
  );

  return (
    <Screen title="Matched filter" subtitle="You know the shape of a pulse. How do you find it in noise?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`mf-example-${i}`} />
              ))}
            </Row>
            {field('pulse', 'Pulse s')}
            {field('rec', 'Received samples r')}
            {field('sigma', 'Noise level σ of one sample')}
            {field('other', 'Another filter to compare (may stay empty)')}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Received samples above and the filter output below. The output is ${r.steps.map((q) => showMatch(q.y)).join(', ')}. Its peak is at ${r.peak}.`}
            >
              <Plots r={r} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="●" label="received" />
              <LegendItem color={c.warning} mark="■" label="the pulse, and half its energy" />
              <LegendItem color={c.accent} mark="|" label="filter output" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How far the pulse stands out</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mf-line">
                {line}
              </T>
            ))}
            <T variant="small" testID="mf-side">
              {`Beside the peak, the pulse alone gives at most ${showMatch(r.sidelobe * 100)}% of the peak.${r.sidelobe > 0.6 ? ' That is a blunt peak, so the place of the pulse is easily missed by a sample.' : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'h[n] = s[N − 1 − n]\nlargest SNR = E/σ²'}
            </T>
            <T variant="small">The filter slides the pulse along the received samples and multiplies. Strong parts of the pulse count more, weak parts less.</T>
            <T variant="small">Only the energy of the pulse sets the best SNR, not its shape. A long weak pulse is as good as a short strong one of the same energy.</T>
            <T variant="small">The shape decides how sharp the peak is. A flat pulse gives a wide triangle. A Barker code such as 1 1 1 −1 −1 1 −1 gives one narrow peak, which is why radars use such codes.</T>
            <T variant="caption" tone="faint">
              The noise must be white: the same strength in every sample, and independent from sample to sample. Here the pulse arrives with its full height, and it is reported when the output is above E/2. Noise can hide a pulse or make up a false one. In continuous time the same result is written 2E/N₀.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="matchfilt" />
      </Stack>
    </Screen>
  );
}
