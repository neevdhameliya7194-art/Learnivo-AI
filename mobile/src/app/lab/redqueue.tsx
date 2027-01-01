import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseRed, solveRed, type RedResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const RANDOM = '0.62 0.31 0.85 0.12 0.47 0.93 0.08 0.55 0.21 0.74';
const EXAMPLES = [
  { label: 'Queue builds up', queue: '3 5 8 9 11 12 14 13 15 14 12 10 9 7', random: RANDOM, weight: '0.25', min: '5', max: '15', maxP: '0.2', start: '3' },
  { label: 'Short burst', queue: '1 2 18 20 19 3 1 0 1 2', random: RANDOM, weight: '0.1', min: '5', max: '15', maxP: '0.2', start: '2' },
  { label: 'Overload', queue: '10 14 18 20 22 24 25 25 24 22', random: RANDOM, weight: '0.4', min: '5', max: '15', maxP: '0.1', start: '8' },
  { label: 'No memory, w = 1', queue: '1 2 18 20 19 3 1 0 1 2', random: RANDOM, weight: '1', min: '5', max: '15', maxP: '0.2', start: '2' },
];

const four = (v: number) => String(Number(v.toPrecision(4)) + 0);

/** Bars = queue that each packet finds, line = average, dashed = thresholds, × = dropped. */
function Chart({ r, index, width }: { r: RedResult; index: number; width: number }) {
  const { c } = useTheme();
  const { min, max } = r.input;
  const h = 240;
  const left = 34;
  const right = 6;
  const top = 26;
  const bottom = 30;
  const n = r.steps.length;
  const cell = (width - left - right) / n;
  const most = Math.max(max * 1.15, ...r.steps.map((s) => Math.max(s.q, s.avg)));
  const x = (i: number) => left + (i + 0.5) * cell;
  const y = (v: number) => h - bottom - (v / most) * (h - top - bottom);
  const every = n > 20 ? 5 : n > 12 ? 2 : 1;
  return (
    <Svg width={width} height={h}>
      <Rect x={left} y={y(max)} width={width - left - right} height={y(min) - y(max)} fill={c.warning} fillOpacity={0.12} />
      <Rect x={left + index * cell} y={top - 8} width={cell} height={h - bottom - top + 8} fill={c.accent} fillOpacity={0.14} />
      {r.steps.map((s, i) => (
        <Rect key={i} x={x(i) - cell * 0.32} y={y(s.q)} width={cell * 0.64} height={Math.max(0, y(0) - y(s.q))} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1} />
      ))}
      {[
        { v: min, name: 'min' },
        { v: max, name: 'max' },
      ].map(({ v, name }) => (
        <G key={name}>
          <Line x1={left} y1={y(v)} x2={width - right} y2={y(v)} stroke={c.warning} strokeWidth={2} strokeDasharray="6,4" />
          <SvgText x={left - 4} y={y(v) + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
            {name}
          </SvgText>
        </G>
      ))}
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Polyline points={r.steps.map((s, i) => `${x(i)},${y(s.avg)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} strokeLinejoin="round" />
      {r.steps.map((s, i) => (
        <G key={i}>
          <Circle cx={x(i)} cy={y(s.avg)} r={3.5} fill={c.accent} />
          {s.drop ? (
            <SvgText x={x(i)} y={16} fontSize={16} fontWeight="700" textAnchor="middle" fill={c.danger}>
              ×
            </SvgText>
          ) : null}
          {i === 0 || (i + 1) % every === 0 ? (
            <SvgText x={x(i)} y={h - 14} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(i + 1)}
            </SvgText>
          ) : null}
        </G>
      ))}
    </Svg>
  );
}

export default function RedQueueLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRed(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveRed(parseRed(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveRed(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const field = (key: 'weight' | 'min' | 'max' | 'maxP' | 'start', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} keyboardType="decimal-pad" testID={`rq-${key}`} />
    </View>
  );

  return (
    <Screen title="Random early detection" subtitle="A few early drops tell TCP senders to slow down before the queue is full." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`rq-example-${i}`} />
              ))}
            </Row>
            <Input label="Queue length that each packet finds" value={f.queue} onChangeText={(queue) => setF({ ...f, queue })} testID="rq-queue" />
            <Input label="Random numbers (used again from the start if too few)" value={f.random} onChangeText={(random) => setF({ ...f, random })} testID="rq-random" />
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('weight', 'Weight w')}
              {field('start', 'First average')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('min', 'min')}
              {field('max', 'max')}
              {field('maxP', 'max_p')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Queue and average at every packet. The average goes from ${four(r.steps[0]!.avg)} to ${four(r.steps.at(-1)!.avg)}; its highest value is ${four(Math.max(...r.steps.map((x) => x.avg)))}.`}
            >
              <Chart r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="▮" label="queue" />
              <LegendItem color={c.accent} mark="—" label="average" />
              <LegendItem color={c.warning} mark="- -" label="thresholds" />
              <LegendItem color={c.danger} mark="×" label="dropped" />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every packet</T>
            <MonoTable
              label="Average, chances and decision for every packet"
              header={['#', '', 'q', 'avg', 'count', 'p_b', 'p_a', 'random']}
              rows={r.steps.map((x, i) => [String(i + 1), x.drop ? 'drop' : 'ok', String(x.q), x.avg.toFixed(2), ...(x.zone === 'between' ? [String(x.count), x.pb.toFixed(3), x.pa.toFixed(3), String(x.random)] : ['–', '–', '–', '–'])])}
              testID="rq-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'avg ← (1 − w)·avg + w·q\np_b = max_p·(avg − min)/(max − min)\np_a = p_b/(1 − count·p_b)'}
            </T>
            <T variant="small">Without RED a full queue drops many packets at once. Then many TCP connections slow down and speed up together, and the link is empty in between (global synchronisation).</T>
            <T variant="small">The average lets short bursts through. A small w means a long memory.</T>
            <T variant="small">The count makes a drop more likely the longer there was none. So drops are spread out and do not come in groups.</T>
            <T variant="small">With ECN the router marks the packet instead of dropping it, and the sender slows down without a loss.</T>
            <T variant="caption" tone="faint">
              The queue lengths are given here; in a real router each drop also makes the queue shorter later. Real values of w are small, such as 0.002. The extra rule for an empty queue, “gentle” RED and weighted RED are not covered. Good settings are hard to find, so newer methods such as CoDel measure the waiting time instead.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="redqueue" />
      </Stack>
    </Screen>
  );
}
