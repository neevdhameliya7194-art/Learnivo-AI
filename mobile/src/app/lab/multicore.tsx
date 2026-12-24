import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { MULTICORE_LIMITS, multicoreAmdahl, multicoreGustafson, parseMulticore, solveMulticore, type MulticoreResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: 90% parallel, 8 cores', percent: '90', processors: '8' },
  { label: 'Half parallel, 4 cores', percent: '50', processors: '4' },
  { label: '95% parallel, 64 cores', percent: '95', processors: '64' },
  { label: 'Everything parallel', percent: '100', processors: '16' },
];

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');
const TICKS = [1, 4, 16, 64, 256, 1024];

/** Speedup against processors, both on doubling scales, so the ideal S = N is a straight diagonal. */
function SpeedupChart({ r, width }: { r: MulticoreResult; width: number }) {
  const { c } = useTheme();
  const height = 230;
  const left = 40;
  const right = 12;
  const top = 12;
  const bottom = 26;
  const top2 = Math.log2(MULTICORE_LIMITS.maxProcessors);
  const x = (n: number) => left + (Math.log2(n) / top2) * (width - left - right);
  const y = (s: number) => top + (1 - Math.min(Math.log2(Math.max(s, 1)), top2) / top2) * (height - top - bottom);
  const p = r.input.parallel;
  const ns = Array.from({ length: 41 }, (_, i) => 2 ** (i / 4));
  const line = (f: (n: number) => number) => ns.map((n) => `${x(n).toFixed(1)},${y(f(n)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top} x2={left} y2={y(1)} stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(1)} x2={width - right} y2={y(1)} stroke={c.border} strokeWidth={1} />
      {TICKS.map((t) => (
        <G key={t}>
          <SvgText x={x(t)} y={height - bottom + 16} fontSize={11} textAnchor={t === 1024 ? 'end' : t === 1 ? 'start' : 'middle'} fill={c.textMuted}>
            {String(t)}
          </SvgText>
          <SvgText x={left - 5} y={y(t) + 4} fontSize={11} textAnchor="end" fill={c.textMuted}>
            {String(t)}
          </SvgText>
        </G>
      ))}
      <Line x1={x(1)} y1={y(1)} x2={x(1024)} y2={y(1024)} stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="2 4" />
      {Number.isFinite(r.limit) ? <Line x1={left} y1={y(r.limit)} x2={width - right} y2={y(r.limit)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="6 4" /> : null}
      <Polyline points={line((n) => multicoreGustafson(p, n))} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      <Polyline points={line((n) => multicoreAmdahl(p, n))} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Circle cx={x(r.input.processors)} cy={y(r.gustafson)} r={5} fill={c.secondary} />
      <Circle cx={x(r.input.processors)} cy={y(r.amdahl)} r={5} fill={c.accent} />
    </Svg>
  );
}

export default function MulticoreLab() {
  const { c } = useTheme();
  const [percent, setPercent] = useState(EXAMPLES[0]!.percent);
  const [processors, setProcessors] = useState(EXAMPLES[0]!.processors);
  const [width, setWidth] = useState(320);
  const parsed = parseMulticore(percent, processors);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MulticoreResult>(() => solveMulticore(parseMulticore('90', '8').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMulticore(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setPercent(e.percent);
    setProcessors(e.processors);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => percent === e.percent && processors === e.processors;

  return (
    <Screen title="Multicore speedup: Amdahl and Gustafson" subtitle="How much faster is a program on N processors?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`mc-example-${i}`} />
              ))}
            </Row>
            <Input label="Part of the work that can run in parallel (%)" value={percent} onChangeText={setPercent} keyboardType="decimal-pad" testID="mc-percent" />
            <Input label="Number of processors (1 to 1024)" value={processors} onChangeText={setProcessors} keyboardType="number-pad" testID="mc-processors" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Speedup against processors</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Speedup against number of processors from 1 to 1024, both on doubling scales. Amdahl's curve flattens ${Number.isFinite(r.limit) ? `towards ${show(r.limit)}` : 'nowhere and follows the ideal line'}; Gustafson's line keeps rising. At ${r.input.processors} processors Amdahl gives ${show(r.amdahl)} and Gustafson gives ${show(r.gustafson)}.`}
            >
              <SpeedupChart r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label={`Amdahl (fixed job): ${show(r.amdahl)}`} />
              <LegendItem color={c.secondary} mark="━" label={`Gustafson (scaled job): ${show(r.gustafson)}`} />
              <LegendItem color={c.danger} mark="┄" label={Number.isFinite(r.limit) ? `Amdahl’s ceiling: ${show(r.limit)}` : 'Amdahl’s ceiling: none'} />
              <LegendItem color={c.textMuted} mark="┈" label="Ideal: speedup = processors" />
            </Row>
            <T variant="caption" tone="muted">
              Both axes double at each step (1, 2, 4 … 1024), so the ideal speedup is a straight diagonal.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`mc-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable label="Speedup by Amdahl's law and by Gustafson's law as the processors double" header={['Processors', 'Amdahl', 'Gustafson']} rows={r.table.map((x) => [String(x.processors), show(x.amdahl), show(x.gustafson)])} testID="mc-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Amdahl:     S = 1 / ((1 − p) + p / N)\nceiling:    S → 1 / (1 − p) as N → ∞\nGustafson:  S = (1 − p) + p × N\nefficiency: S / N'}
            </T>
            <T variant="small">{'Amdahl keeps the job the same size: the serial part never shrinks, so it soon dominates and extra processors are wasted. With 90% parallel work, even a thousand processors cannot reach a speedup of 10.'}</T>
            <T variant="small">{'Gustafson keeps the time the same and lets the job grow: a bigger machine is used for a bigger problem, the parallel part grows with N, and the speedup keeps climbing.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: both laws ignore the cost of starting threads, communication, locks, cache effects and uneven loads, all of which make real speedups lower. In Amdahl’s law p is measured on one processor; in Gustafson’s law it is measured on the parallel machine, so the two answers are for different questions and one p is used here only to compare them.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="multicore" />
      </Stack>
    </Screen>
  );
}
