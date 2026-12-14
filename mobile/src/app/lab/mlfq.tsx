import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { mlfqQueueName, parseMlfq, sig4, solveMlfq, type MlfqResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Quanta 8 and 16', a: '0, 2, 4', b: '20, 6, 30', q: '8, 16' },
  { label: 'Arrival preempts', a: '0, 10', b: '12, 3', q: '4' },
  { label: 'Four at once', a: '0, 0, 0, 0', b: '3, 9, 5, 12', q: '4' },
  { label: 'Three RR queues', a: '0, 1, 3, 6, 9', b: '7, 3, 18, 2, 10', q: '2, 4, 8' },
];

const REASON: Record<string, string> = { done: 'finished', demoted: 'quantum used: down a queue', preempted: 'preempted by a higher queue', idle: 'no process ready' };

/** One lane per queue: each slice of CPU time sits in the lane of the queue it was served from. */
function QueueLanes({ r, width }: { r: MlfqResult; width: number }) {
  const { c } = useTheme();
  const palette = [c.accent, c.secondary, c.warning, c.success, c.danger];
  const levels = r.input.quanta.length + 1;
  const w = Math.max(280, Math.min(width, 460));
  const laneH = 34;
  const top = 8;
  const left = 34;
  const right = w - 8;
  const h = top + levels * laneH + 30;
  const end = r.segments[r.segments.length - 1]!.end;
  const X = (t: number) => left + ((right - left) * t) / end;
  const ticks = Array.from(new Set([0, ...r.segments.map((s) => s.end)]));
  return (
    <Svg width={w} height={h}>
      <G>
        {Array.from({ length: levels }, (_, k) => (
          <G key={`lane${k}`}>
            <Line x1={left} y1={top + (k + 1) * laneH} x2={right} y2={top + (k + 1) * laneH} stroke={c.border} strokeWidth={1} />
            <SvgText x={4} y={top + k * laneH + laneH / 2 + 4} fontSize={11} fill={c.text} fontWeight="bold">
              {`Q${k}`}
            </SvgText>
          </G>
        ))}
        {r.segments
          .filter((s) => s.p >= 0)
          .map((s) => {
            const color = palette[s.p % palette.length]!;
            const y = top + s.queue * laneH + 5;
            const x0 = X(s.start);
            const x1 = X(s.end);
            return (
              <G key={`${s.p}-${s.start}`}>
                <Rect x={x0} y={y} width={Math.max(1, x1 - x0)} height={laneH - 10} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={1.5} />
                {x1 - x0 >= 16 ? (
                  <SvgText x={(x0 + x1) / 2} y={y + (laneH - 10) / 2 + 4} fontSize={10} fill={c.text} textAnchor="middle" fontWeight="bold">
                    {`P${s.p + 1}`}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        {ticks.map((t, i) => {
          const x = X(t);
          const prev = i > 0 ? X(ticks[i - 1]!) : -100;
          return (
            <G key={`t${t}`}>
              <Line x1={x} y1={top} x2={x} y2={top + levels * laneH + 4} stroke={c.border} strokeWidth={1} strokeDasharray="2 3" />
              {x - prev >= 16 || i === 0 ? (
                <SvgText x={x} y={h - 10} fontSize={9} fill={c.text} textAnchor="middle">
                  {String(t)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function MlfqLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [q, setQ] = useState(e0.q);
  const [width, setWidth] = useState(320);
  const parsed = parseMlfq(a, b, q);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MlfqResult>(() => solveMlfq(parseMlfq(e0.a, e0.b, e0.q).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMlfq(parsed.values));
  const r = last;
  const levels = r.input.quanta.length + 1;
  const palette = [c.accent, c.secondary, c.warning, c.success, c.danger];

  return (
    <Screen title="Multilevel feedback queue" subtitle="Round-robin queues with growing quanta above a last FCFS queue: processes that use a whole quantum are demoted, higher queues preempt lower ones." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && q === e.q}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setQ(e.q);
                  }}
                  testID={`mlfq-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Arrival times (P1, P2, …)" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="mlfq-arrivals" />
            <Input label="Burst times" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="mlfq-bursts" />
            <Input label="Quantum of each round-robin queue" value={q} onChangeText={setQ} keyboardType="numbers-and-punctuation" testID="mlfq-quanta" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mlfq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {`Queues: ${Array.from({ length: levels }, (_, k) => mlfqQueueName(r.input.quanta, k)).join(', ')}. Whole-number times; at the same instant, new arrivals queue before a demoted or preempted process.`}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mlfq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Gantt chart by queue: ${r.segments.map((s) => (s.p < 0 ? `idle from ${s.start} to ${s.end}` : `P${s.p + 1} from queue ${s.queue}, ${s.start} to ${s.end}`)).join('; ')}.`}
            >
              <QueueLanes r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {r.processes.map((p, i) => (
                <LegendItem key={p.name} color={palette[i % palette.length]!} mark="■" label={p.name} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Gantt chart, slice by slice"
              header={['From', 'To', 'Process', 'Queue', 'Why it stopped']}
              rows={r.segments.map((s) => [String(s.start), String(s.end), s.p < 0 ? 'idle' : `P${s.p + 1}`, s.p < 0 ? '–' : `Q${s.queue}`, REASON[s.reason]!])}
              testID="mlfq-gantt"
            />
            <MonoTable
              label="Times for each process"
              header={['Process', 'Arrival', 'Burst', 'Done', 'Turnaround', 'Waiting', 'Response', 'Ends in']}
              rows={r.processes.map((p) => [p.name, String(p.arrival), String(p.burst), String(p.completion), String(p.turnaround), String(p.waiting), String(p.response), `Q${p.finalQueue}`])}
              testID="mlfq-times"
            />
            <T variant="small" testID="mlfq-avg">
              {`Turnaround = done − arrival; waiting = turnaround − burst; response = first run − arrival. Averages: waiting ${sig4(r.avgWaiting)}, turnaround ${sig4(r.avgTurnaround)}, response ${sig4(r.avgResponse)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Short, interactive jobs finish in the top queue with quick response; long CPU-bound jobs sink and run in long slices when nothing else is ready. The scheduler learns from behaviour instead of needing burst times in advance.'}</T>
            <T variant="small">{'Low queues can starve while new work keeps arriving at the top; real systems add ageing (promotion after a long wait), which this lab leaves out.'}</T>
            <T variant="caption" tone="faint">
              {'No I/O bursts, no ageing and no context-switch time. Conventions differ between books (whether a preempted process keeps the rest of its quantum, and tie order); this lab uses a fresh quantum and arrivals first.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mlfq" />
      </Stack>
    </Screen>
  );
}
