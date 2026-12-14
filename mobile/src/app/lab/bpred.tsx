import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path, Rect, Text as SvgText } from 'react-native-svg';
import { BP_NAMES, bpStateLabel, parseBranchPred, sig4, solveBranchPred, type BpKind, type BpResult, type BpRow } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: BpKind; start: number; outcomes: string; penalty: string }[] = [
  { label: 'Loop of 4, run 3 times', kind: '2bit', start: 0, outcomes: 'TTTN*3', penalty: '2' },
  { label: 'Same loop, 1-bit', kind: '1bit', start: 0, outcomes: 'TTTN*3', penalty: '2' },
  { label: 'One odd outcome', kind: '2bit', start: 3, outcomes: 'TTTNTTTT', penalty: '3' },
  { label: 'Alternating', kind: '2bit', start: 1, outcomes: 'TN*5', penalty: '3' },
];

const KINDS: BpKind[] = ['2bit', '1bit', 'taken', 'nottaken'];
const STARTS: Record<BpKind, { label: string; value: number }[]> = {
  '2bit': [
    { label: '00 strongly not taken', value: 0 },
    { label: '01 weakly not taken', value: 1 },
    { label: '10 weakly taken', value: 2 },
    { label: '11 strongly taken', value: 3 },
  ],
  '1bit': [
    { label: 'N: predict not taken', value: 0 },
    { label: 'T: predict taken', value: 1 },
  ],
  taken: [],
  nottaken: [],
};

/** The predictor's states in a row: taken moves right (above), not taken moves left (below). */
function StateDiagram({ kind, row, width }: { kind: BpKind; row: BpRow; width: number }) {
  const { c } = useTheme();
  const n = kind === '2bit' ? 4 : kind === '1bit' ? 2 : 1;
  const w = Math.max(280, Math.min(width, 480));
  const h = 140;
  const cy = 68;
  const rad = 24;
  const gap = w / n;
  const X = (i: number) => gap * (i + 0.5);
  const staticState = kind === 'taken' ? 1 : 0;
  const cur = n === 1 ? 0 : row.stateBefore;
  const next = n === 1 ? 0 : row.stateAfter;
  const predictsTaken = (i: number) => (kind === '2bit' ? i >= 2 : kind === '1bit' ? i === 1 : staticState === 1);
  const label = (i: number) => (n === 1 ? bpStateLabel(kind, 0) : bpStateLabel(kind, i));
  const moved = (from: number, to: number) => cur === from && next === to;
  const arcs: { from: number; to: number; taken: boolean }[] = [];
  for (let i = 0; i + 1 < n; i++) {
    arcs.push({ from: i, to: i + 1, taken: true });
    arcs.push({ from: i + 1, to: i, taken: false });
  }
  return (
    <Svg width={w} height={h}>
      <G>
        {arcs.map((a) => {
          const x1 = X(Math.min(a.from, a.to)) + rad * 0.7;
          const x2 = X(Math.max(a.from, a.to)) - rad * 0.7;
          const y = a.taken ? cy - rad * 0.7 : cy + rad * 0.7;
          const bend = a.taken ? -28 : 28;
          const on = moved(a.from, a.to);
          const color = on ? c.accent : c.textFaint;
          const tip = a.taken ? x2 : x1;
          const dir = a.taken ? -1 : 1;
          return (
            <G key={`${a.from}-${a.to}`}>
              <Path d={`M ${a.taken ? x1 : x2} ${y} Q ${(x1 + x2) / 2} ${y + bend} ${tip} ${y}`} stroke={color} strokeWidth={on ? 3 : 1.5} fill="none" />
              <Path d={`M ${tip} ${y} L ${tip + dir * 7} ${y + (a.taken ? -5 : 5)} M ${tip} ${y} L ${tip + dir * 8} ${y + (a.taken ? 3 : -3)}`} stroke={color} strokeWidth={on ? 3 : 1.5} />
              <SvgText x={(x1 + x2) / 2} y={a.taken ? y + bend / 2 - 6 : y + bend / 2 + 12} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {a.taken ? 'T' : 'N'}
              </SvgText>
            </G>
          );
        })}
        {Array.from({ length: n }, (_, i) => {
          const isCur = i === cur;
          const tint = predictsTaken(i) ? c.accent : c.secondary;
          return (
            <G key={i}>
              <Circle cx={X(i)} cy={cy} r={rad} fill={tint} fillOpacity={isCur ? 0.45 : 0.12} stroke={isCur ? c.text : c.border} strokeWidth={isCur ? 3 : 1} />
              <SvgText x={X(i)} y={cy + 4} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {label(i)}
              </SvgText>
              <SvgText x={X(i)} y={cy + rad + 12} fontSize={9} fill={c.text} textAnchor="middle">
                {predictsTaken(i) ? 'predict T' : 'predict N'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

/** Every outcome as a cell: tinted by right or wrong, the current one outlined. */
function Timeline({ r, index, width }: { r: BpResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 480));
  const perRow = 16;
  const cell = Math.floor((w - 8) / perRow);
  const rows = Math.ceil(r.rows.length / perRow);
  const h = rows * (cell + 6) + 4;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.rows.map((x, i) => {
          const cx = 4 + (i % perRow) * cell;
          const cyy = 4 + Math.floor(i / perRow) * (cell + 6);
          return (
            <G key={i}>
              <Rect x={cx + 1} y={cyy} width={cell - 2} height={cell} rx={4} fill={x.correct ? c.accent : c.danger} fillOpacity={0.3} stroke={i === index ? c.text : 'none'} strokeWidth={2} />
              <SvgText x={cx + cell / 2} y={cyy + cell / 2 + 4} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {x.actual ? 'T' : 'N'}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function BranchPredLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const ex = EXAMPLES[0]!;
  const [kind, setKind] = useState<BpKind>(ex.kind);
  const [start, setStart] = useState(ex.start);
  const [outcomes, setOutcomes] = useState(ex.outcomes);
  const [penalty, setPenalty] = useState(ex.penalty);
  const parsed = parseBranchPred(kind, start, outcomes, penalty);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BpResult>(() => solveBranchPred(parseBranchPred(ex.kind, ex.start, ex.outcomes, ex.penalty).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBranchPred(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const diagramWidth = Math.min(width, 900) - 80;

  return (
    <Screen title="Branch prediction" subtitle="One conditional branch through static, 1-bit and 2-bit saturating counter predictors: every guess, every state change and the cost of the misses." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={kind === e.kind && start === e.start && outcomes === e.outcomes && penalty === e.penalty}
                  onPress={() => {
                    setKind(e.kind);
                    setStart(e.start);
                    setOutcomes(e.outcomes);
                    setPenalty(e.penalty);
                  }}
                  testID={`bp-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Predictor</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip
                  key={k}
                  label={BP_NAMES[k]}
                  selected={kind === k}
                  onPress={() => {
                    setKind(k);
                    setStart(0);
                  }}
                  testID={`bp-kind-${k}`}
                />
              ))}
            </Row>
            {STARTS[kind].length ? (
              <>
                <T variant="smallStrong">Starting state</T>
                <Row wrap gap={space.xs}>
                  {STARTS[kind].map((o) => (
                    <Chip key={o.value} label={o.label} selected={start === o.value} onPress={() => setStart(o.value)} testID={`bp-start-${o.value}`} />
                  ))}
                </Row>
              </>
            ) : null}
            <Input label="Outcomes in order: T taken, N not taken (TTTN*3 repeats a group)" value={outcomes} onChangeText={setOutcomes} autoCapitalize="characters" autoCorrect={false} testID="bp-outcomes" />
            <Input label="Misprediction penalty (cycles)" value={penalty} onChangeText={setPenalty} keyboardType="number-pad" testID="bp-penalty" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`${BP_NAMES[r.input.kind]} at branch ${row.step}: state ${row.before}, predicts ${row.predicted ? 'taken' : 'not taken'}, next state ${row.after}.`} style={{ alignItems: 'center' }}>
              <StateDiagram kind={r.input.kind} row={row} width={diagramWidth} />
            </View>
            {r.input.kind === '2bit' ? (
              <T variant="caption" tone="muted">
                {'Taken counts up, not taken counts down. At 11 a taken branch stays at 11, and at 00 a not-taken branch stays at 00.'}
              </T>
            ) : null}
            <View accessible accessibilityRole="image" accessibilityLabel={`Outcomes: ${r.rows.map((x) => `${x.actual ? 'T' : 'N'} ${x.correct ? 'right' : 'wrong'}`).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Timeline r={r} index={s.index} width={diagramWidth} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="✓" label="Predicted right" />
              <LegendItem color={c.danger} mark="✗" label="Mispredicted" />
              <LegendItem color={c.text} mark="○" label="Current branch / state" />
            </Row>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">All predictors on these outcomes</T>
            <MonoTable
              label="Every predictor compared"
              header={['Predictor', 'Right', 'Wrong', '% right', 'Stalls']}
              rows={r.compare.map((x) => [x.name, String(x.hits), String(x.misses), sig4(x.accuracy), String(x.misses * r.input.penalty)])}
              testID="bp-compare"
            />
            <T variant="caption" tone="faint">
              {'All start from the same first guess; the 2-bit counter starts in the strong state of that direction unless it is the predictor chosen above.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every branch</T>
            <MonoTable
              label="Prediction at each branch"
              header={['#', 'State', 'Predict', 'Actual', 'Result', 'Next']}
              rows={r.rows.map((x) => [String(x.step), x.before, x.predicted ? 'T' : 'N', x.actual ? 'T' : 'N', x.correct ? 'right' : 'WRONG', x.after])}
              testID="bp-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A 1-bit predictor repeats the last outcome, so a loop branch is mispredicted twice per run of the loop: at the exit and again on re-entry.'}</T>
            <T variant="small">{'A 2-bit saturating counter must be wrong twice in a row to change its prediction, so it mispredicts a loop branch only once per run, at the exit.'}</T>
            <T variant="small">{'Stall cycles = mispredictions × penalty. A deeper pipeline has a larger penalty, which makes accurate prediction matter more.'}</T>
            <T variant="caption" tone="faint">
              {'This models a single branch with its own predictor. Real CPUs index tables of counters by address bits and global history (gshare, tournament predictors), where branches can share and disturb a counter.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bpred" />
      </Stack>
    </Screen>
  );
}
