import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRw, RW_POLICIES, rwAnswer, solveRw, type RwPolicy, type RwResult, type RwRun } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'A writer between readers', steps: 'R1+ R2+ W1+ R3+ R1- R2- R3- W1-' },
  { label: 'Readers keep coming', steps: 'R1+ W1+ R2+ R1- R3+ R2- R1+ R3- R1- W1-' },
  { label: 'Writers keep coming', steps: 'W1+ R1+ W2+ W1- R2+ W2- R2- R1-' },
  { label: 'Mixed queue', steps: 'W1+ R1+ R2+ W2+ R3+ W1- R1- R2- W2- R3-' },
];

/** One lane per process: waiting, reading or writing at each step, with the current step marked. */
function Lanes({ r, run, at, width }: { r: RwResult; run: RwRun; at: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 620));
  const left = 30;
  const top = 18;
  const laneH = 24;
  const n = run.rows.length;
  const colW = (w - left - 4) / n;
  const h = top + r.processes.length * laneH + 4;
  return (
    <Svg width={w} height={h}>
      <G>
        {run.rows.map((row, i) => (
          <SvgText key={`s${i}`} x={left + i * colW + colW / 2} y={12} fontSize={colW < 18 ? 8 : 10} fill={c.text} textAnchor="middle">
            {String(row.step)}
          </SvgText>
        ))}
        {r.processes.map((p, j) => {
          const y = top + j * laneH;
          return (
            <G key={p}>
              <SvgText x={2} y={y + laneH / 2 + 4} fontSize={11} fill={c.text} fontWeight="bold">
                {p}
              </SvgText>
              <Line x1={left} y1={y + laneH - 1} x2={w - 4} y2={y + laneH - 1} stroke={c.textFaint} strokeWidth={0.5} strokeOpacity={0.5} />
              {run.rows.map((row, i) => {
                const state = row.writing === p ? 'w' : row.reading.includes(p) ? 'r' : row.waiting.includes(p) ? 'q' : null;
                if (!state) return null;
                const color = state === 'w' ? c.secondary : state === 'r' ? c.accent : c.warning;
                return <Rect key={`${p}${i}`} x={left + i * colW + 1} y={y + 3} width={colW - 2} height={laneH - 7} rx={3} fill={color} fillOpacity={state === 'q' ? 0.25 : 0.55} stroke={color} strokeWidth={1} strokeDasharray={state === 'q' ? '3 2' : undefined} />;
              })}
            </G>
          );
        })}
        <Rect x={left + at * colW} y={top - 2} width={colW} height={r.processes.length * laneH + 2} fill="none" stroke={c.text} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

export default function ReadWriteLab() {
  const { c } = useTheme();
  const [steps, setSteps] = useState(EXAMPLES[0]!.steps);
  const [policy, setPolicy] = useState<RwPolicy>('readers');
  const [width, setWidth] = useState(320);
  const parsed = parseRw(steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RwResult>(() => solveRw(parseRw(EXAMPLES[0]!.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRw(parsed.values));
  const r = last;
  const run = r.runs[policy];
  const s = useStepper(run.rows.length, `${JSON.stringify(r.input)}${policy}`);
  const row = run.rows[s.index]!;

  return (
    <Screen title="Readers and writers" subtitle="Many readers may share the data, a writer needs it alone. Run the same steps under readers first, writers first and a fair queue, and see who waits and who starves." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={steps === e.steps} onPress={() => setSteps(e.steps)} testID={`rw-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Steps in order: R1 to R9 are readers, W1 to W9 writers; + asks to come in, − leaves"
              value={steps}
              onChangeText={setSteps}
              autoCorrect={false}
              autoCapitalize="characters"
              testID="rw-steps"
            />
            <Row wrap gap={space.xs}>
              {RW_POLICIES.map((p) => (
                <Chip key={p.id} label={p.label} selected={policy === p.id} onPress={() => setPolicy(p.id)} testID={`rw-policy-${p.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rw-answer" accessibilityLiveRegion="polite">
              {rwAnswer(run)}
            </T>
            <MonoTable
              label="All three policies on the same steps"
              header={['Policy', 'Entries', 'Waiting', 'Longest wait', 'Left waiting']}
              rows={RW_POLICIES.map((p) => {
                const x = r.runs[p.id];
                const waits = Object.values(x.waited);
                return [p.label, String(x.entries), String(waits.reduce((a, v) => a + v, 0)), String(Math.max(0, ...waits)), x.stillWaiting.join(' ') || '–'];
              })}
              testID="rw-compare"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline under ${RW_POLICIES.find((p) => p.id === policy)!.label}. At step ${row.step}: reading ${row.reading.join(', ') || 'nobody'}, writing ${row.writing ?? 'nobody'}, waiting ${row.waiting.join(', ') || 'nobody'}.`}
            >
              <Lanes r={r} run={run} at={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Reading" />
              <LegendItem color={c.secondary} mark="■" label="Writing" />
              <LegendItem color={c.warning} mark="┅" label="Waiting" />
            </Row>
            <StepControls s={s} note={`${row.step}. ${row.token}: ${row.note}`} />
            <T variant="small" testID="rw-state">
              {`Reading: ${row.reading.join(', ') || 'nobody'} · Writing: ${row.writing ?? 'nobody'} · Waiting: ${row.waiting.join(', ') || 'nobody'}`}
            </T>
            <MonoTable
              label="Steps waited by each process"
              header={['Process', ...r.processes]}
              rows={[['Waited', ...r.processes.map((p) => (run.waited[p] === undefined ? '–' : `${run.waited[p]}${run.stillWaiting.includes(p) ? '+' : ''}`))]]}
              testID="rw-waits"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Readers may read together; a writer needs mutual exclusion. Any solution must keep a writer alone and should not leave the data idle while someone waits.'}</T>
            <T variant="small">{'Readers first (the first readers–writers problem, the classic readcount, mutex and wrt semaphores) never makes a reader wait for a waiting writer, so writers can starve. Writers first (the second problem) stops new readers once a writer waits, so readers can starve.'}</T>
            <T variant="small">{'A fair queue serves in arrival order, letting a run of waiting readers in together: nobody starves, at the cost of less sharing.'}</T>
            <T variant="caption" tone="faint">
              {'Each step is one event and waiting is counted in steps, not real time. The policies are modelled as the rule each solution aims for, not as a line-by-line semaphore trace; a "+" after a wait means the process was still waiting at the end.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rw" />
      </Stack>
    </Screen>
  );
}
