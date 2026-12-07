import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { OS_LIMITS, parseProcesses, SCHED_INFO, schedule, type Proc, type SchedAlgorithm } from '@learnivo/shared';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

const START = '0 8 3\n1 4 1\n2 9 4\n3 5 2';
const ALGOS: SchedAlgorithm[] = ['fcfs', 'sjf', 'srtf', 'rr', 'priority', 'priority_p'];

export default function SchedulingLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const [algo, setAlgo] = useState<SchedAlgorithm>('fcfs');
  const [qText, setQText] = useState('2');
  const parsed = useMemo(() => parseProcesses(text), [text]);
  // Keep showing the last valid input while the student is mid-edit.
  const [procs, setProcs] = useState<Proc[]>(() => parseProcesses(START).procs);
  if (!parsed.error && JSON.stringify(parsed.procs) !== JSON.stringify(procs)) setProcs(parsed.procs);
  const qNum = Number(qText);
  const qError = Number.isInteger(qNum) && qNum >= 1 && qNum <= OS_LIMITS.maxQuantum ? null : `Quantum must be a whole number from 1 to ${OS_LIMITS.maxQuantum}.`;
  const [quantum, setQuantum] = useState(2);
  if (!qError && qNum !== quantum) setQuantum(qNum);

  const r = useMemo(() => schedule(procs, algo, quantum), [procs, algo, quantum]);
  const all = useMemo(() => ALGOS.map((a) => ({ a, r: schedule(procs, a, quantum) })), [procs, quantum]);
  const best = Math.min(...all.map((x) => x.r.avgWaiting));
  const total = r.slices.at(-1)?.end ?? 1;
  const unit = Math.max(10, Math.min(34, 620 / total));
  const usesPriority = algo.startsWith('priority');
  const info = SCHED_INFO[algo];
  const cols = ['Process', 'Arrival', 'Burst', ...(usesPriority ? ['Priority'] : []), 'Finish', 'Turnaround', 'Waiting', 'Response'];

  return (
    <Screen title="CPU scheduling" subtitle="Gantt chart, waiting and turnaround times for six algorithms" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input
              label="Processes: one per line as arrival, burst, priority (priority optional)"
              value={text}
              onChangeText={setText}
              multiline
              error={parsed.error}
              hint="They are named P1, P2, … in order. A lower priority number means more urgent."
              style={{ minHeight: 110 }}
              testID="sched-input"
            />
            <Row wrap gap={space.xs}>
              {ALGOS.map((a) => (
                <Chip key={a} label={SCHED_INFO[a].short} selected={algo === a} onPress={() => setAlgo(a)} testID={`sched-${a}`} />
              ))}
            </Row>
            {algo === 'rr' ? <Input label="Time quantum" value={qText} onChangeText={setQText} keyboardType="number-pad" error={qError} testID="sched-quantum" /> : null}
            <T variant="small" tone="muted">
              <T variant="smallStrong">{info.name}:</T> {info.rule}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Gantt chart</T>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Gantt chart. Scroll sideways if it is wider than the screen.">
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Gantt chart: ${r.slices.map((s) => `${s.id ?? 'idle'} from ${s.start} to ${s.end}`).join(', ')}`}
                testID="sched-gantt"
                style={{ flexDirection: 'row', paddingBottom: 2 }}>
                {r.slices.map((s, i) => (
                  <View key={i} style={{ width: Math.max(40, (s.end - s.start) * unit) }}>
                    <View
                      style={{
                        height: 44,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1.5,
                        borderColor: s.id ? c.accent : c.border,
                        borderStyle: s.id ? 'solid' : 'dashed',
                        backgroundColor: s.id ? (Number(s.id.slice(1)) % 2 ? c.accentSoft : c.card) : c.cardAlt,
                        borderRadius: radius.sm / 2,
                      }}>
                      <T variant="smallStrong" tone={s.id ? 'default' : 'muted'}>
                        {s.id ?? 'idle'}
                      </T>
                    </View>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T variant="caption" tone="muted">
                        {s.start}
                      </T>
                      {i === r.slices.length - 1 ? (
                        <T variant="caption" tone="muted">
                          {s.end}
                        </T>
                      ) : null}
                    </Row>
                  </View>
                ))}
              </View>
            </ScrollView>
            <Row wrap gap={space.lg}>
              <T variant="smallStrong" testID="sched-avg-wait">
                Average waiting: {r.avgWaiting}
              </T>
              <T variant="smallStrong" testID="sched-avg-tat">
                Average turnaround: {r.avgTurnaround}
              </T>
              <T variant="smallStrong">Average response: {r.avgResponse}</T>
            </Row>
            <T variant="small" tone="muted">
              Context switches: {r.contextSwitches} · CPU utilisation: {r.utilisation}%
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Times</T>
            <ScrollView horizontal tabIndex={0} accessibilityLabel="Table of times for each process. Scroll sideways if it is wider than the screen.">
              <View testID="sched-table">
                <Row gap={0}>
                  {cols.map((h) => (
                    <T key={h} variant="caption" tone="muted" style={{ width: 84 }}>
                      {h}
                    </T>
                  ))}
                </Row>
                {r.rows.map((p) => (
                  <View
                    key={p.id}
                    accessible
                    accessibilityLabel={`${p.id}: arrival ${p.arrival}, burst ${p.burst}${usesPriority ? `, priority ${p.priority}` : ''}, finishes at ${p.completion}, turnaround ${p.turnaround}, waiting ${p.waiting}, response ${p.response}`}
                    style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: c.border }}>
                    {[p.id, p.arrival, p.burst, ...(usesPriority ? [p.priority] : []), p.completion, p.turnaround, p.waiting, p.response].map((v, i) => (
                      <T key={i} variant={i === 0 ? 'smallStrong' : 'small'} style={{ width: 84 }}>
                        {v}
                      </T>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
            <T variant="caption" tone="faint">
              Turnaround = finish − arrival. Waiting = turnaround − burst. Response = first time on the CPU − arrival.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">How each decision was made</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="sched-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Same processes, every algorithm</T>
            {all.map(({ a, r: x }) => (
              <Row key={a} style={{ justifyContent: 'space-between', paddingVertical: 4, borderTopWidth: 1, borderTopColor: c.border }}>
                <T variant={a === algo ? 'smallStrong' : 'small'} style={{ flex: 1 }}>
                  {SCHED_INFO[a].short}
                  {a === 'rr' ? ` (q = ${quantum})` : ''}
                  {x.avgWaiting === best ? ' · lowest wait' : ''}
                </T>
                <T variant="small" testID={`sched-compare-${a}`}>
                  wait {x.avgWaiting} · turnaround {x.avgTurnaround}
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              SRTF always gives the lowest average waiting time, but it needs to know burst times in advance and can starve long processes.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cpu" />
      </Stack>
    </Screen>
  );
}
