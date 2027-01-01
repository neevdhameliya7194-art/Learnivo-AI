import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parsePoissonProc, poissonProcShow, solvePoissonProc, type PoissonProcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Calls: 2 a minute', rate: '2', t: '2', k: '3', p: '1', seed: '7' },
  { label: 'Rare faults', rate: '0.2', t: '5', k: '0', p: '1', seed: '11' },
  { label: 'Website hits, thinned', rate: '6', t: '1', k: '2', p: '0.25', seed: '3' },
  { label: 'Busy hour', rate: '30', t: '1', k: '40', p: '1', seed: '21' },
];

const show = poissonProcShow;

function Path({ r, width }: { r: PoissonProcResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 540));
  const left = 30;
  const pw = w - left - 10;
  const h = 130;
  const base = 100;
  const top = Math.max(1, r.sample.length, Math.ceil(r.mean));
  const sx = (x: number) => left + (x / r.input.t) * pw;
  const sy = (n: number) => base - (n / top) * 80;
  const pts: string[] = [`${sx(0)},${sy(0)}`];
  r.sample.forEach((x, i) => {
    pts.push(`${sx(x).toFixed(1)},${sy(i).toFixed(1)}`, `${sx(x).toFixed(1)},${sy(i + 1).toFixed(1)}`);
  });
  pts.push(`${sx(r.input.t).toFixed(1)},${sy(r.sample.length).toFixed(1)}`);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={left + pw} y2={base} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={base} x2={left} y2={base - 82} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={sx(0)} y1={base} x2={sx(r.input.t)} y2={sy(r.mean)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5,4" />
        <Polyline points={pts.join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
        {r.sample.length <= 120
          ? r.sample.map((x, i) => <Line key={`t${i}`} x1={sx(x)} y1={base + 3} x2={sx(x)} y2={base + 11} stroke={c.accent} strokeWidth={1.5} />)
          : null}
        <SvgText x={left - 4} y={sy(top) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {String(top)}
        </SvgText>
        <SvgText x={left - 4} y={base + 4} fontSize={10} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left} y={h - 4} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + pw} y={h - 4} fontSize={10} textAnchor="end" fill={c.text}>
          {`t = ${show(r.input.t)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

function Bars({ r, width }: { r: PoissonProcResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 540));
  const left = 8;
  const pw = w - 2 * left;
  const h = 140;
  const base = 112;
  const pMax = Math.max(...r.bars.map((b) => b.p), 1e-12);
  const bw = pw / r.bars.length;
  const every = Math.max(1, Math.ceil(r.bars.length / 12));
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={left + pw} y2={base} stroke={c.textMuted} strokeWidth={1} />
        {r.bars.map((b, i) => {
          const hit = b.k === r.input.k;
          const le = b.k <= r.input.k;
          const bh = (b.p / pMax) * 92;
          const col = hit ? c.accent : le ? c.secondary : c.textMuted;
          return (
            <G key={`b${b.k}`}>
              <Rect x={left + i * bw + 1} y={base - bh} width={Math.max(1, bw - 2)} height={bh} fill={col} fillOpacity={hit ? 0.55 : 0.3} stroke={col} strokeWidth={hit ? 2 : 1} />
              {i % every === 0 || hit ? (
                <SvgText x={left + i * bw + bw / 2} y={base + 13} fontSize={9} fontWeight={hit ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {String(b.k)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <SvgText x={left + pw} y={12} fontSize={10} textAnchor="end" fill={c.text}>
          {`tallest ${show(pMax)}`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PoissonProcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [rate, setRate] = useState(e0.rate);
  const [t, setT] = useState(e0.t);
  const [k, setK] = useState(e0.k);
  const [p, setP] = useState(e0.p);
  const [seed, setSeed] = useState(e0.seed);
  const [width, setWidth] = useState(320);
  const parsed = parsePoissonProc(rate, t, k, p, seed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PoissonProcResult>(() => solvePoissonProc(parsePoissonProc(e0.rate, e0.t, e0.k, e0.p, e0.seed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePoissonProc(parsed.values));
  const r = last;
  const kk = r.input.k;

  return (
    <Screen title="Poisson process" subtitle="Events that happen at random times but at a steady average rate λ: how many fall in a window, and how long until the next one." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={rate === ex.rate && t === ex.t && k === ex.k && p === ex.p && seed === ex.seed}
                  onPress={() => {
                    setRate(ex.rate);
                    setT(ex.t);
                    setK(ex.k);
                    setP(ex.p);
                    setSeed(ex.seed);
                  }}
                  testID={`pp-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Rate λ (per unit time)" value={rate} onChangeText={setRate} keyboardType="decimal-pad" testID="pp-rate" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Window t" value={t} onChangeText={setT} keyboardType="decimal-pad" testID="pp-t" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Count k" value={k} onChangeText={setK} keyboardType="number-pad" testID="pp-k" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Keep probability p (thinning)" value={p} onChangeText={setP} keyboardType="decimal-pad" testID="pp-p" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Seed for the sample path" value={seed} onChangeText={setSeed} keyboardType="number-pad" testID="pp-seed" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Probabilities"
              header={['Quantity', 'Value']}
              rows={[
                ['Mean and variance of N(t) = λt', show(r.mean)],
                ['Standard deviation √(λt)', show(r.sd)],
                [`P(N = ${kk})`, show(r.pmf)],
                [`P(N ≤ ${kk})`, show(r.cdf)],
                [`P(N ≥ ${kk}) = P(S_${kk} ≤ t)`, show(r.atLeast)],
                ['P(no event) = P(T₁ > t) = e^(−λt)', show(r.none)],
                ['Mean gap 1/λ', show(1 / r.input.rate)],
                [`Thinned rate pλ; P(${kk} kept)`, `${show(r.thinRate)}; ${show(r.thinPmf)}`],
              ]}
              testID="pp-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One sample path</T>
            <T variant="small" testID="pp-sample">
              {`Seed ${r.input.seed}: ${r.sampleCount} event${r.sampleCount === 1 ? '' : 's'} in [0, ${show(r.input.t)}], against a mean of ${show(r.mean)}.${r.sampleCount > r.sample.length ? ` The first ${r.sample.length} are drawn.` : ''}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step graph of the number of events against time for seed ${r.input.seed}: ${r.sampleCount} events by t = ${show(r.input.t)}. The dashed line is the mean λs.`}
            >
              <Path r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Events so far, N(s)" />
              <LegendItem color={c.secondary} mark="- -" label="Mean λs" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Distribution of N(t)</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Bar chart of P(N = j) for j from ${r.bars[0]!.k} to ${r.bars[r.bars.length - 1]!.k}; the bar for ${kk} is ${show(r.pmf)}.`}>
              <Bars r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label={`j = ${kk}`} />
              <LegendItem color={c.secondary} mark="■" label={`j < ${kk}`} />
              <LegendItem color={c.textMuted} mark="■" label={`j > ${kk}`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'P(N(t) = k) = e^(−λt)(λt)^k / k!   mean = var = λt\nGap T ~ Exponential(λ): P(T > s) = e^(−λs)\nP(T > s + u | T > s) = P(T > u)  (memoryless)\nk-th event S_k ~ Erlang(k, λ): P(S_k ≤ t) = P(N(t) ≥ k)\nThinning with p → rate pλ; merging adds rates'}
            </T>
            <T variant="small">{'Counts in windows that do not overlap are independent, and the rate is the same at every time. Waiting longer does not make the next event "due".'}</T>
            <T variant="caption" tone="faint">{'A homogeneous process (constant λ) is assumed. Real arrivals often have busy and quiet hours (a non-homogeneous process) or come in bursts. The sample path comes from a simple pseudo-random generator with a fixed seed, so it is a picture of one possibility, not data.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="poissonproc" />
      </Stack>
    </Screen>
  );
}
