import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseTableFill, solveTableFill, type TableFillResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eight states', table: 'A: B F; B: G C; C: A C; D: C G; E: H F; F: C G; G: G E; H: G C', accept: 'C' },
  { label: 'Ends in 011', table: 'A: B C; B: B D; C: B C; D: B E; E: B C', accept: 'E' },
  { label: 'Length 1 or ≥ 3', table: 'Q0: Q1 Q2; Q1: Q3 Q4; Q2: Q4 Q3; Q3: Q5 Q5; Q4: Q5 Q5; Q5: Q5 Q5', accept: 'Q1 Q2 Q5' },
  { label: 'Already minimal', table: 'A: B A; B: A B', accept: 'A' },
];

function Table({ r, width, at }: { r: TableFillResult; width: number; at: number }) {
  const { c } = useTheme();
  const names = r.input.states;
  const reach = r.reachable;
  const m = reach.length;
  const w = Math.max(240, Math.min(width, 420));
  const label = 30;
  const cell = Math.min(46, (w - label - 4) / Math.max(1, m - 1));
  const h = label + cell * (m - 1) + 4;
  const last = at === r.rounds.length - 1;
  const markOf = new Map(r.marks.map((x) => [`${x.p},${x.q}`, x]));
  const cells = [];
  for (let b = 1; b < m; b++)
    for (let a = 0; a < b; a++) {
      const p = reach[a]!;
      const q = reach[b]!;
      const mk = markOf.get(`${p},${q}`);
      const shown = mk && mk.round <= at;
      const fresh = mk && mk.round === at;
      const same = !mk && last;
      const x = label + a * cell;
      const y = (b - 1) * cell + 2;
      const col = shown ? c.danger : same ? c.accent : c.textFaint;
      cells.push(
        <G key={`c${a}-${b}`}>
          <Rect x={x} y={y} width={cell - 2} height={cell - 2} rx={4} fill={shown || same ? col : 'none'} fillOpacity={shown ? (fresh ? 0.35 : 0.18) : same ? 0.3 : 0} stroke={col} strokeWidth={fresh ? 2 : 1} />
          {shown || same ? (
            <SvgText x={x + (cell - 2) / 2} y={y + (cell - 2) / 2 + 4} fontSize={cell < 30 ? 9 : 11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {shown ? `×${mk!.round}` : '='}
            </SvgText>
          ) : null}
        </G>,
      );
    }
  return (
    <Svg width={w} height={h}>
      <G>
        {cells}
        {reach.slice(1).map((s, b) => (
          <SvgText key={`r${s}`} x={label - 6} y={b * cell + 2 + (cell - 2) / 2 + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {names[s]}
          </SvgText>
        ))}
        {reach.slice(0, -1).map((s, a) => (
          <SvgText key={`k${s}`} x={label + a * cell + (cell - 2) / 2} y={(m - 1) * cell + 16} fontSize={10} textAnchor="middle" fill={c.text}>
            {names[s]}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function TableFillLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [table, setTable] = useState(e0.table);
  const [accept, setAccept] = useState(e0.accept);
  const [width, setWidth] = useState(320);
  const parsed = parseTableFill(table, accept);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TableFillResult>(() => solveTableFill(parseTableFill(e0.table, e0.accept).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTableFill(parsed.values));
  const r = last;
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const round = r.rounds[s.index]!;
  const names = r.input.states;
  const mins = r.minimal;

  return (
    <Screen title="DFA minimisation: table filling" subtitle="Mark every pair of states that some string tells apart, round by round. The pairs left blank can be merged." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={table === ex.table && accept === ex.accept}
                  onPress={() => {
                    setTable(ex.table);
                    setAccept(ex.accept);
                  }}
                  testID={`tf-example-${i}`}
                />
              ))}
            </Row>
            <Input label="DFA: state: next on 0, next on 1 (parts separated by ;). The first state is the start." value={table} onChangeText={setTable} autoCorrect={false} autoCapitalize="characters" testID="tf-table" />
            <Input label="Accepting states" value={accept} onChangeText={setAccept} autoCorrect={false} autoCapitalize="characters" testID="tf-accept" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Table of state pairs after round ${round.round}: ${r.marks.filter((x) => x.round <= round.round).length} of ${(r.reachable.length * (r.reachable.length - 1)) / 2} pairs marked.`}
            >
              <Table r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="×r" label="Marked in round r (told apart)" />
              <LegendItem color={c.accent} mark="=" label="Never marked: equivalent" />
            </Row>
            <StepControls s={s} note={round.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Minimal DFA</T>
            <MonoTable
              label="States of the minimal DFA with their next states"
              header={['State', 'On 0', 'On 1', '']}
              rows={mins.map((x) => [x.name, mins[x.next[0]]!.name, mins[x.next[1]]!.name, [x.start ? 'start' : '', x.accepting ? 'accept' : ''].filter(Boolean).join(', ')])}
              testID="tf-minimal"
            />
            <T variant="small" testID="tf-witness">
              {`Shortest strings that tell pairs apart: ${r.marks
                .slice(0, 6)
                .map((x) => `{${names[x.p]}, ${names[x.q]}} by ${x.witness}`)
                .join(', ')}${r.marks.length > 6 ? ', …' : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'round 0: mark {p, q} if one accepts and one does not\nround r: mark {p, q} if {δ(p, a), δ(q, a)} is marked\nstop when a round marks nothing\nblank pairs = equivalent states (merge them)'}
            </T>
            <T variant="small">{'A pair marked in round r is told apart by a string of length r, but by no shorter one. The minimal DFA is unique up to the names of its states (Myhill–Nerode), so two DFAs accept the same language exactly when their minimal forms match. Remove unreachable states first, or they stay in the answer.'}</T>
            <T variant="caption" tone="faint">
              {'Alphabet {0, 1} and a complete DFA (every state has both moves), up to 8 states. The partition method in the Finite automata lab gives the same minimal DFA in fewer steps for large machines.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tablefill" />
      </Stack>
    </Screen>
  );
}
