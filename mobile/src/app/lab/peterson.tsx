import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { MUTEX_ALGOS, mutexLine, parsePeterson, solvePeterson, type MutexAlgo, type PetersonResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  algo: MutexAlgo;
  steps: string;
  turn: string;
}

const EXAMPLES: Example[] = [
  { label: 'Peterson: both want in', algo: 'peterson', steps: 'P0 P0 P1 P1 P0 P1 P0 P1 P0 P1 P1', turn: '0' },
  { label: 'Flags first: deadlock', algo: 'flags', steps: 'P0 P0 P1 P1 P0 P1', turn: '0' },
  { label: 'Test first: both inside', algo: 'testset', steps: 'P0 P1 P0 P1 P0 P1', turn: '0' },
  { label: 'Strict alternation', algo: 'turn', steps: 'P0 P0 P0 P0 P0 P1 P1', turn: '0' },
];
const ALGOS = Object.keys(MUTEX_ALGOS) as MutexAlgo[];

/** Three zones (remainder, entry code, critical section) with each process drawn in the zone it is in. */
function Zones({ r, step }: { r: PetersonResult; step: number }) {
  const { c } = useTheme();
  const spec = MUTEX_ALGOS[r.input.algo];
  const row = r.rows[step]!;
  const st = row.state;
  const both = st.pc[0] === spec.cs && st.pc[1] === spec.cs;
  const zone = (pc: number) => (pc === 0 ? 0 : pc === spec.cs ? 2 : 1);
  const W = 330;
  const colW = W / 3;
  const names = ['Remainder', 'Entry code', 'Critical section'];
  return (
    <Svg width={W} height={150} viewBox={`0 0 ${W} 150`}>
      <G>
        {names.map((n, k) => (
          <G key={n}>
            <Rect x={k * colW + 3} y={4} width={colW - 6} height={142} rx={10} fill={k === 2 ? (both ? c.danger : c.accent) : c.textFaint} fillOpacity={k === 2 ? 0.16 : 0.08} stroke={k === 2 ? (both ? c.danger : c.accent) : c.border} strokeWidth={k === 2 ? 2 : 1} />
            <SvgText x={k * colW + colW / 2} y={22} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
              {n}
            </SvgText>
          </G>
        ))}
        {[0, 1].map((i) => {
          const z = zone(st.pc[i]!);
          const cx = z * colW + colW / 2;
          const cy = 62 + i * 50;
          const waiting = row.waited && row.who === i;
          const active = row.who === i;
          return (
            <G key={i}>
              {active ? <Circle cx={cx} cy={cy} r={21} fill="none" stroke={c.text} strokeWidth={2} strokeDasharray={waiting ? '4 3' : undefined} /> : null}
              <Circle cx={cx} cy={cy} r={16} fill={i === 0 ? c.secondary : c.warning} fillOpacity={0.3} stroke={i === 0 ? c.secondary : c.warning} strokeWidth={2.5} />
              <SvgText x={cx} y={cy + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {`P${i}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function Code({ r, step, i }: { r: PetersonResult; step: number; i: 0 | 1 }) {
  const { c } = useTheme();
  const spec = MUTEX_ALGOS[r.input.algo];
  const pc = r.rows[step]!.state.pc[i];
  return (
    <View style={{ flex: 1, minWidth: 150 }} accessible accessibilityLabel={`P${i} is at: ${mutexLine(r.input.algo, pc, i)}`}>
      <T variant="smallStrong">{`P${i} (next line marked ▶)`}</T>
      {spec.lines.map((_, k) => (
        <T key={k} variant="small" style={{ fontFamily: 'monospace', color: k === pc ? c.text : c.textMuted, fontWeight: k === pc ? '700' : '400' }} testID={k === pc ? `pt-pc-${i}` : undefined}>
          {`${k === pc ? '▶' : ' '} ${mutexLine(r.input.algo, k, i)}`}
        </T>
      ))}
    </View>
  );
}

export default function PetersonLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [algo, setAlgo] = useState<MutexAlgo>(e0.algo);
  const [steps, setSteps] = useState(e0.steps);
  const [turn, setTurn] = useState(e0.turn);
  const parsed = parsePeterson(algo, steps, turn);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PetersonResult>(() => solvePeterson(parsePeterson(e0.algo, e0.steps, e0.turn).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePeterson(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const tf = (b: boolean) => (b ? 'true' : 'false');

  return (
    <Screen title="Peterson's algorithm" subtitle="Two processes, one critical section: run the entry code line by line in any order and see why Peterson's solution works and simpler attempts fail." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={algo === e.algo && steps === e.steps && turn === e.turn}
                  onPress={() => {
                    setAlgo(e.algo);
                    setSteps(e.steps);
                    setTurn(e.turn);
                  }}
                  testID={`pt-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Algorithm</T>
            <Row wrap gap={space.xs}>
              {ALGOS.map((a) => (
                <Chip key={a} label={MUTEX_ALGOS[a].name} selected={algo === a} onPress={() => setAlgo(a)} testID={`pt-algo-${a}`} />
              ))}
            </Row>
            <Input label="Order of steps: P0 or P1 runs one line each step" value={steps} onChangeText={setSteps} autoCapitalize="characters" autoCorrect={false} testID="pt-steps" />
            <Input label="turn starts as (0 or 1)" value={turn} onChangeText={setTurn} keyboardType="number-pad" testID="pt-turn" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`After step ${row.step}: P0 at ${mutexLine(r.input.algo, row.state.pc[0], 0)}, P1 at ${mutexLine(r.input.algo, row.state.pc[1], 1)}.`} style={{ alignItems: 'center' }}>
              <Zones r={r} step={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="P0" label="Process 0" />
              <LegendItem color={c.warning} mark="P1" label="Process 1" />
              <LegendItem color={c.text} mark="◌" label="Ran this step (dashed: busy-waited)" />
            </Row>
            <T variant="small" testID="pt-vars">
              {r.input.algo === 'turn' ? `turn = ${row.state.turn}` : r.input.algo === 'peterson' ? `flag[0] = ${tf(row.state.flag[0])}, flag[1] = ${tf(row.state.flag[1])}, turn = ${row.state.turn}` : `flag[0] = ${tf(row.state.flag[0])}, flag[1] = ${tf(row.state.flag[1])}`}
            </T>
            <Row wrap gap={space.md}>
              <Code r={r} step={s.index} i={0} />
              <Code r={r} step={s.index} i={1} />
            </Row>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every order of steps checked</T>
            <T variant="small" tone="muted">{`All ${r.check.states} reachable states of ${MUTEX_ALGOS[r.input.algo].name.toLowerCase()} were searched, from turn = 0 and turn = 1.`}</T>
            {r.check.lines.map((line, i) => (
              <T key={i} variant="small" testID="pt-check">
                {`${[r.check.mutualExclusion, r.check.deadlockFree, r.check.progress][i] ? '✓' : '✗'} ${line}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="The line each step ran and the shared variables after it"
              header={['#', 'Who', 'Line run', 'flag[0]', 'flag[1]', 'turn']}
              rows={r.rows.map((x) => [String(x.step), `P${x.who}`, x.waited ? `${x.line} (waits)` : x.line, x.state.flag[0] ? 'T' : 'F', x.state.flag[1] ? 'T' : 'F', String(x.state.turn)])}
              testID="pt-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'flag[i] = true; turn = j;\nwhile (flag[j] && turn == j) ; // wait\n/* critical section */\nflag[i] = false;'}
            </T>
            <T variant="small">{'flag[i] says "I want to enter"; turn says who gives way when both want in. Whoever writes turn last waits, so exactly one gets in: mutual exclusion, progress and bounded waiting all hold.'}</T>
            <T variant="small">{'Flags alone (set, then test) can deadlock with both flags true. Testing before setting lets both in. Using turn alone forces strict alternation, so a process can wait while the other is not even trying.'}</T>
            <T variant="caption" tone="faint">
              {'Each step runs one whole line, and memory is assumed sequentially consistent. On modern CPUs that reorder memory, Peterson needs memory barriers; real systems use atomic instructions such as test-and-set or compare-and-swap. Only two processes are modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="peterson" />
      </Stack>
    </Screen>
  );
}
