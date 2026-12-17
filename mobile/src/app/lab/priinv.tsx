import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePriInv, PRIINV_PROTOCOLS, solvePriInv, type PriInvProtocol, type PriInvResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const CLASSIC = 'L 1 0 NRRRN; M 2 2 NNNN; H 3 3 NRN';
const EXAMPLES: { label: string; protocol: PriInvProtocol; tasks: string }[] = [
  { label: 'Classic inversion', protocol: 'none', tasks: CLASSIC },
  { label: 'Fixed by inheritance', protocol: 'pip', tasks: CLASSIC },
  { label: 'Fixed by the ceiling', protocol: 'pcp', tasks: CLASSIC },
  { label: 'Two medium tasks', protocol: 'none', tasks: 'L 1 0 RRRRN; M1 2 1 NN; M2 3 2 NN; H 4 3 RN' },
];

/** One row per task: a block for every unit it runs (R marked), a dashed line while it waits for R. */
function Timeline({ r, width, upTo }: { r: PriInvResult; width: number; upTo: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning, c.success, c.textMuted];
  const tasks = r.input.tasks;
  const left = 34;
  const right = 10;
  const rowH = 34;
  const top = 14;
  const h = r.slots.length;
  const full = Math.max(60, width - left - right);
  const u = full / h;
  const height = top + tasks.length * rowH + 22;
  const tickEvery = h <= 24 ? 1 : 5;
  return (
    <Svg width={width} height={height}>
      <G>
        {tasks.map((k, i) => {
          const y = top + i * rowH;
          return (
            <G key={k.name}>
              <SvgText x={left - 6} y={y + 19} fontSize={12} fill={c.text} textAnchor="end" fontWeight="bold">
                {k.name}
              </SvgText>
              <Rect x={left} y={y + 6} width={full} height={20} fill={c.text} fillOpacity={0.05} />
              {r.slots.map((s) => {
                const x = left + s.time * u;
                if (s.run === i) {
                  const boosted = s.effective[i]! > k.priority;
                  return (
                    <G key={s.time}>
                      <Rect x={x} y={y + 6} width={u} height={20} fill={colors[i]} fillOpacity={s.time <= upTo ? 0.55 : 0.15} stroke={colors[i]} strokeWidth={1} />
                      {s.critical ? (
                        <SvgText x={x + u / 2} y={y + 20} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                          R
                        </SvgText>
                      ) : null}
                      {boosted ? <Line x1={x} y1={y + 3} x2={x + u} y2={y + 3} stroke={c.danger} strokeWidth={3} /> : null}
                    </G>
                  );
                }
                return s.blocked.includes(i) ? <Line key={s.time} x1={x + 1} y1={y + 16} x2={x + u - 1} y2={y + 16} stroke={c.danger} strokeWidth={2} strokeDasharray="3 2" /> : null;
              })}
              <SvgText x={left + k.arrival * u} y={y + 6} fontSize={10} fill={c.text} textAnchor="middle">
                ▼
              </SvgText>
            </G>
          );
        })}
        <Line x1={left + (upTo + 1) * u} y1={top - 6} x2={left + (upTo + 1) * u} y2={top + tasks.length * rowH} stroke={c.text} strokeWidth={1.5} strokeDasharray="4 3" />
        {Array.from({ length: Math.floor(h / tickEvery) + 1 }, (_, j) => j * tickEvery).map((t) => (
          <SvgText key={t} x={left + t * u} y={height - 6} fontSize={10} fill={c.text} textAnchor="middle">
            {String(t)}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function PriInvLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [protocol, setProtocol] = useState<PriInvProtocol>(e0.protocol);
  const [tasks, setTasks] = useState(e0.tasks);
  const [width, setWidth] = useState(320);
  const parsed = parsePriInv(protocol, tasks);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PriInvResult>(() => solvePriInv(parsePriInv(e0.protocol, e0.tasks).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePriInv(parsed.values));
  const r = last;
  const s = useStepper(r.slots.length, JSON.stringify(r.input));
  const slot = r.slots[s.index]!;
  const colors = [c.accent, c.secondary, c.warning, c.success, c.textMuted];

  return (
    <Screen title="Priority inversion" subtitle="A high-priority task waits for a lock held by a low-priority one: see the delay with no protocol, with priority inheritance and with a priority ceiling." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={protocol === e.protocol && tasks === e.tasks}
                  onPress={() => {
                    setProtocol(e.protocol);
                    setTasks(e.tasks);
                  }}
                  testID={`pi-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {PRIINV_PROTOCOLS.map((p) => (
                <Chip key={p.id} label={p.name} selected={protocol === p.id} onPress={() => setProtocol(p.id)} testID={`pi-protocol-${p.id}`} />
              ))}
            </Row>
            <Input label='Tasks as "name priority arrival steps"; steps use N (work) and R (holding lock R)' value={tasks} onChangeText={setTasks} autoCapitalize="characters" autoCorrect={false} testID="pi-tasks" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Every task"
              header={['Task', 'Prio', 'Arrives', 'Ends', 'Response', 'Inversion']}
              rows={r.tasks.map((k, i) => [k.name, String(r.input.tasks[i]!.priority), String(r.input.tasks[i]!.arrival), String(k.finish), String(k.response), String(k.inversion)])}
              testID="pi-table"
            />
            <T variant="small" testID="pi-ceiling">
              {r.ceiling ? `Ceiling of R = ${r.ceiling}, the highest priority of the tasks that use it.` : 'No task uses R, so no protocol changes anything.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Timeline</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline over ${r.slots.length} time units: ${r.slots.map((x) => (x.run < 0 ? 'idle' : `${r.input.tasks[x.run]!.name}${x.critical ? ' in R' : ''}`)).join(', ')}.`}
            >
              <Timeline r={r} width={width} upTo={slot.time} />
            </View>
            <Row wrap gap={space.md}>
              {r.input.tasks.map((k, i) => (
                <LegendItem key={k.name} color={colors[i]!} mark="■" label={`${k.name}: priority ${k.priority}`} />
              ))}
              <LegendItem color={c.text} mark="R" label="Holding lock R" />
              <LegendItem color={c.danger} mark="┅" label="Waiting for R" />
              <LegendItem color={c.danger} mark="▔" label="Running at a raised priority" />
              <LegendItem color={c.text} mark="▼" label="Arrives" />
            </Row>
            <StepControls s={s} note={slot.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Priority inversion: a high-priority task H waits for a lock held by a low-priority task L. With no protocol, any medium task M can preempt L, so H also waits for M: the delay has no bound.'}</T>
            <T variant="small">{'Priority inheritance: while H waits, L runs at H’s priority, so M cannot preempt it. H is blocked for at most one critical section per lock.'}</T>
            <T variant="small">{'Priority ceiling (immediate): L runs at the ceiling of R, the highest priority of any task that uses R, from the moment it locks. A task is delayed at most once, before it starts, and lock chains cannot deadlock.'}</T>
            <T variant="caption" tone="faint">
              {'One processor, one lock, whole time units, preemption only between units and no context-switch cost. Ties go to the lock holder, then the earlier arrival. The original priority ceiling protocol (blocking on lock attempts) can schedule a little differently from this immediate version.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="priinv" />
      </Stack>
    </Screen>
  );
}
