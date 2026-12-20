import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { cfsSig, parseCfs, solveCfs, type CfsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; tasks: string; latency: string; gran: string }[] = [
  { label: 'Nice 0 and nice 5', tasks: 'A 0 0 100\nB 5 0 100', latency: '48', gran: '6' },
  { label: 'Three equal tasks', tasks: 'A 0 0 60\nB 0 0 60\nC 0 0 60', latency: '48', gran: '6' },
  { label: 'Late arrival', tasks: 'A 0 0 120\nB 0 0 120\nC 0 40 60', latency: '48', gran: '6' },
  { label: 'Six tasks, short latency', tasks: 'T1 0 0 30\nT2 0 0 30\nT3 0 0 30\nT4 0 0 30\nT5 0 0 30\nT6 0 0 30', latency: '24', gran: '6' },
];

function useColours() {
  const { c } = useTheme();
  return [c.accent, c.secondary, c.warning, c.success, c.danger, c.text, c.accent, c.secondary];
}

/** A Gantt lane of slices above a chart of every task's vruntime against time. */
function Chart({ r, width, at }: { r: CfsResult; width: number; at: number }) {
  const { c } = useTheme();
  const cols = useColours();
  const w = Math.min(width, 360);
  const left = 34;
  const right = 8;
  const span = Math.max(r.makespan, 1e-9);
  const x = (t: number) => left + ((w - left - right) * t) / span;
  const laneY = 6;
  const lane = 26;
  const top = laneY + lane + 18;
  const ch = 130;
  const maxV = Math.max(...r.slices.map((s) => s.vrAfter), 1e-9);
  const y = (v: number) => top + ch - (ch * v) / maxV;
  const names = r.input.tasks.map((t) => t.name);
  const cur = r.slices[at]!;
  // Each task's vruntime: flat while it waits, rising while it runs.
  const lines = names.map((_, i) => {
    const pts: string[] = [];
    let started = false;
    for (const s of r.slices) {
      if (s.task !== i) continue;
      if (!started) {
        pts.push(`${x(r.input.tasks[i]!.arrival)},${y(s.vrBefore)}`);
        started = true;
      }
      pts.push(`${x(s.start)},${y(s.vrBefore)}`, `${x(s.end)},${y(s.vrAfter)}`);
    }
    return pts.join(' ');
  });
  return (
    <Svg width={w} height={top + ch + 22}>
      <G>
        {r.slices.map((s) => (
          <G key={s.n}>
            <Rect x={x(s.start)} y={laneY} width={Math.max(x(s.end) - x(s.start), 0.5)} height={lane} fill={cols[s.task]!} fillOpacity={0.35} stroke={s.n - 1 === at ? c.text : c.bg} strokeWidth={s.n - 1 === at ? 2 : 0.6} />
            {x(s.end) - x(s.start) >= 12 ? (
              <SvgText x={(x(s.start) + x(s.end)) / 2} y={laneY + lane / 2 + 4} fontSize={9} fill={c.text} textAnchor="middle">
                {names[s.task]!.slice(0, 3)}
              </SvgText>
            ) : null}
          </G>
        ))}
        <Line x1={left} y1={top + ch} x2={w - right} y2={top + ch} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={top + ch} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={top + 8} fontSize={9} fill={c.text} textAnchor="end">
          {cfsSig(maxV)}
        </SvgText>
        <SvgText x={left - 4} y={top + ch} fontSize={9} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left + 4} y={top - 4} fontSize={9} fill={c.text}>
          vruntime
        </SvgText>
        <Rect x={x(cur.start)} y={top} width={Math.max(x(cur.end) - x(cur.start), 1)} height={ch} fill={c.text} fillOpacity={0.08} />
        {lines.map((p, i) => (p ? <Polyline key={names[i]} points={p} fill="none" stroke={cols[i]!} strokeWidth={2} strokeDasharray={i >= 6 ? '4 3' : undefined} /> : null))}
        <SvgText x={left} y={top + ch + 14} fontSize={9} fill={c.text}>
          0 ms
        </SvgText>
        <SvgText x={w - right} y={top + ch + 14} fontSize={9} fill={c.text} textAnchor="end">
          {`${cfsSig(r.makespan)} ms`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function CfsLab() {
  const cols = useColours();
  const e0 = EXAMPLES[0]!;
  const [tasks, setTasks] = useState(e0.tasks);
  const [latency, setLatency] = useState(e0.latency);
  const [gran, setGran] = useState(e0.gran);
  const [width, setWidth] = useState(320);
  const parsed = parseCfs(tasks, latency, gran);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CfsResult>(() => solveCfs(parseCfs(e0.tasks, e0.latency, e0.gran).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCfs(parsed.values));
  const r = last;
  const s = useStepper(r.slices.length, JSON.stringify(r.input));
  const slice = r.slices[s.index]!;
  const names = r.input.tasks.map((t) => t.name);

  return (
    <Screen title="Completely Fair Scheduler" subtitle="Linux CFS on one CPU: weights from nice values, time slices from the target latency, and the task with the smallest vruntime always runs next." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={tasks === e.tasks && latency === e.latency && gran === e.gran}
                  onPress={() => {
                    setTasks(e.tasks);
                    setLatency(e.latency);
                    setGran(e.gran);
                  }}
                  testID={`cf-example-${n}`}
                />
              ))}
            </Row>
            <Input label="Tasks, one per line: name nice arrival burst (ms), e.g. A 0 0 100" value={tasks} onChangeText={setTasks} multiline autoCorrect={false} testID="cf-tasks" />
            <Input label="Target latency, sched_latency (ms)" value={latency} onChangeText={setLatency} keyboardType="decimal-pad" testID="cf-latency" />
            <Input label="Minimum granularity (ms)" value={gran} onChangeText={setGran} keyboardType="decimal-pad" testID="cf-gran" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="cf-weights">
              {`Weights from nice: ${r.rows.map((x) => `${x.name} nice ${cfsSig(x.nice)} → ${x.weight}`).join(', ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Slices and vruntime</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Gantt chart of ${r.slices.length} slices: ${r.slices
                .slice(0, 24)
                .map((x) => `${names[x.task]} ${cfsSig(x.start)}–${cfsSig(x.end)}`)
                .join(', ')}${r.slices.length > 24 ? ' …' : ''}. Below it each task's vruntime rises while it runs and stays flat while it waits.`}
            >
              <Chart r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.md}>
              {r.rows.map((row, i) => (
                <LegendItem key={row.name} color={cols[i]!} mark={row.name.slice(0, 2)} label={`${row.name}: nice ${cfsSig(row.nice)}, weight ${row.weight}`} />
              ))}
            </Row>
            <StepControls s={s} note={`${slice.n}. ${slice.note}`} />
            <MonoTable
              label="Run queue at the start of this slice, smallest vruntime first (the leftmost node of the red-black tree)"
              header={['Task', 'vruntime', 'Left (ms)']}
              rows={slice.queue.map((q) => [names[q.task]!, cfsSig(q.vruntime), cfsSig(q.remaining)])}
              testID="cf-queue"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every task</T>
            <MonoTable
              label="Finish, turnaround and waiting time of each task"
              header={['Task', 'Weight', 'Finish', 'Turnaround', 'Waiting', 'Slices']}
              rows={r.rows.map((x) => [x.name, String(x.weight), cfsSig(x.finish), cfsSig(x.turnaround), cfsSig(x.waiting), String(x.slices)])}
              testID="cf-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Weight comes from nice: nice 0 is 1024 and each step is about 1.25×, so one nice level is roughly a 10% change in CPU share.'}</T>
            <T variant="small">{'period = max(sched_latency, n × min_granularity) and slice = period × w ÷ Σw: every runnable task gets a turn within one period, in proportion to its weight.'}</T>
            <T variant="small">{'vruntime += runtime × 1024 ÷ w. A heavy task’s vruntime grows slowly, so it is picked more often; after a full period every task has gained the same vruntime. The smallest vruntime is the leftmost node of a red-black tree, found in O(1) and reinserted in O(log n).'}</T>
            <T variant="small">{'A new or waking task starts at min_vruntime, not 0, so it cannot hog the CPU to catch up.'}</T>
            <T variant="caption" tone="faint">
              {'One CPU, CPU-bound tasks and no blocking. A slice is not cut short when a task arrives: it joins when the slice ends (real CFS can preempt on wake-up). Real kernels also scale latency by the number of CPUs, and Linux 6.6 replaced CFS with the EEVDF scheduler, which keeps the same weights and virtual time.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cfs" />
      </Stack>
    </Screen>
  );
}
