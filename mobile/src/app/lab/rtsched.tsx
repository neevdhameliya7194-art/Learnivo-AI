import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRtSched, RT_POLICIES, solveRtSched, type RtPolicy, type RtResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; policy: RtPolicy; tasks: string }[] = [
  { label: 'Above the bound, still fine', policy: 'rm', tasks: '1 4; 2 6; 3 12' },
  { label: 'RM fails, EDF works', policy: 'rm', tasks: '2 5; 4 7' },
  { label: 'Under the bound', policy: 'rm', tasks: '1 4; 1 5; 2 10' },
  { label: 'Overloaded', policy: 'edf', tasks: '2 4; 3 6; 1 3' },
];

/** A timeline: one row per task, a filled block for every unit it runs, ticks at releases and ✕ at misses. */
function Timeline({ r, width, upTo }: { r: RtResult; width: number; upTo: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.success, c.textMuted, c.text];
  const tasks = r.input.tasks;
  const left = 34;
  const right = 10;
  const rowH = 30;
  const top = 16;
  const h = r.hyperperiod;
  const full = Math.max(60, width - left - right);
  const u = full / h;
  const height = top + tasks.length * rowH + 22;
  const tickEvery = h <= 24 ? 1 : h <= 60 ? 5 : 10;
  return (
    <Svg width={width} height={height}>
      <G>
        {tasks.map((k, i) => {
          const y = top + i * rowH;
          return (
            <G key={k.name}>
              <SvgText x={left - 6} y={y + 18} fontSize={12} fill={c.text} textAnchor="end" fontWeight="bold">
                {k.name}
              </SvgText>
              <Rect x={left} y={y + 4} width={full} height={20} fill={c.text} fillOpacity={0.05} />
              {r.slots.map((s) =>
                s.run === i ? <Rect key={s.time} x={left + s.time * u} y={y + 4} width={u} height={20} fill={colors[i]} fillOpacity={s.time <= upTo ? 0.6 : 0.15} stroke={colors[i]} strokeWidth={1} /> : null,
              )}
              {Array.from({ length: h / k.t + 1 }, (_, j) => j * k.t).map((t) => (
                <Line key={t} x1={left + t * u} y1={y} x2={left + t * u} y2={y + 28} stroke={c.text} strokeWidth={1.5} />
              ))}
            </G>
          );
        })}
        {r.misses.map((m) => (
          <SvgText key={`${m.task}-${m.deadline}`} x={left + m.deadline * u} y={top + m.task * rowH + 4} fontSize={13} fill={c.danger} textAnchor="middle" fontWeight="bold">
            ✕
          </SvgText>
        ))}
        <Line x1={left + (upTo + 0.5) * u} y1={top - 6} x2={left + (upTo + 0.5) * u} y2={top + tasks.length * rowH} stroke={c.danger} strokeWidth={1.5} strokeDasharray="4 3" />
        {Array.from({ length: Math.floor(h / tickEvery) + 1 }, (_, j) => j * tickEvery).map((t) => (
          <SvgText key={t} x={left + t * u} y={height - 6} fontSize={10} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function RtSchedLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [policy, setPolicy] = useState<RtPolicy>(e0.policy);
  const [tasks, setTasks] = useState(e0.tasks);
  const [width, setWidth] = useState(320);
  const parsed = parseRtSched(policy, tasks);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RtResult>(() => solveRtSched(parseRtSched(e0.policy, e0.tasks).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRtSched(parsed.values));
  const r = last;
  const s = useStepper(r.slots.length, JSON.stringify(r.input));
  const slot = r.slots[s.index]!;
  const colors = [c.accent, c.secondary, c.warning, c.success, c.textMuted, c.text];
  const pct = (x: number) => `${Number((x * 100).toPrecision(4))}%`;

  return (
    <Screen title="Real-time scheduling" subtitle="Periodic tasks with deadlines: rate-monotonic against earliest deadline first, the Liu–Layland bound, response-time analysis and a timeline." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={policy === e.policy && tasks === e.tasks}
                  onPress={() => {
                    setPolicy(e.policy);
                    setTasks(e.tasks);
                  }}
                  testID={`rt-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {RT_POLICIES.map((p) => (
                <Chip key={p.id} label={p.name} selected={policy === p.id} onPress={() => setPolicy(p.id)} testID={`rt-policy-${p.id}`} />
              ))}
            </Row>
            <Input label='Tasks as "C T" (run time, period), separated by semicolons' value={tasks} onChangeText={setTasks} autoCorrect={false} testID="rt-tasks" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rt-summary">
              {`Hyperperiod ${r.hyperperiod}; processor busy ${pct(r.busy)} of it; ${r.misses.length ? `${r.misses.length} deadline miss${r.misses.length === 1 ? '' : 'es'}` : 'no deadline misses'} in this ${r.input.policy === 'rm' ? 'RM' : 'EDF'} timeline.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Timeline (${r.input.policy === 'rm' ? 'rate-monotonic' : 'EDF'})`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline over ${r.hyperperiod} time units: ${r.slots.map((x) => (x.run < 0 ? 'idle' : r.input.tasks[x.run]!.name)).join(', ')}.`}
            >
              <Timeline r={r} width={width} upTo={slot.time} />
            </View>
            <Row wrap gap={space.md}>
              {r.input.tasks.map((k, i) => (
                <LegendItem key={k.name} color={colors[i]!} mark="■" label={`${k.name}: C ${k.c}, T ${k.t}`} />
              ))}
              <LegendItem color={c.text} mark="|" label="Release / deadline" />
              <LegendItem color={c.danger} mark="✕" label="Missed deadline" />
            </Row>
            <StepControls s={s} note={slot.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`rt-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rate-monotonic gives fixed priorities, shortest period first. If U = Σ C/T is at most n(2^(1/n) − 1) every deadline is met; above that bound the test says nothing, and response-time analysis R = C + Σ ⌈R/Tj⌉·Cj decides exactly.'}</T>
            <T variant="small">{'Earliest deadline first picks, at every moment, the ready job whose deadline comes soonest. On one processor it meets every deadline whenever U ≤ 1, so it can schedule sets that RM cannot.'}</T>
            <T variant="small">{'The bound falls from 1 for one task to about 0.83 for two and towards ln 2 ≈ 0.693 for many tasks.'}</T>
            <T variant="caption" tone="faint">
              {'Whole-number times, deadlines equal to periods, all tasks released together at t = 0, no blocking or context-switch cost, and one processor. A job still unfinished at its deadline is counted as a miss and dropped.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rtsched" />
      </Stack>
    </Screen>
  );
}
