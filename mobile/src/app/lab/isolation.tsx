import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ISOLATION_ANOMALIES, ISOLATION_LEVELS, parseIsolation, solveIsolation, type IsolationResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Dirty read', initial: 'A=100', schedule: 'w1(A,50) r2(A) a1 c2' },
  { label: 'Non-repeatable read', initial: 'A=100', schedule: 'r1(A) w2(A,50) c2 r1(A) c1' },
  { label: 'Phantom row', initial: 'A=100, B=200', schedule: 'n1 w2(C,300) c2 n1 c1' },
  { label: 'All three', initial: 'A=100, B=200', schedule: 'r1(A) n1 w2(A,50) r1(A) c2 w3(C,9) c3 r1(A) n1 c1' },
];
const SHORT = ['RU', 'RC', 'RR', 'SER'];
const ROW = 26;

/** The schedule as a textbook grid: time runs down, one column per transaction. */
function SchedulePicture({ r, index, width }: { r: IsolationResult; index: number; width: number }) {
  const { c } = useTheme();
  const txs = [...new Set(r.input.ops.map((o) => o.tx))].sort();
  const left = 24;
  const col = (width - left) / txs.length;
  const top = 22;
  const X = (tx: number) => left + (txs.indexOf(tx) + 0.5) * col;
  const box = Math.min(col - 10, 92);
  const color = (kind: string) => (kind === 'read' || kind === 'count' ? c.accent : kind === 'write' ? c.warning : c.textMuted);
  return (
    <Svg width={width} height={top + r.rows.length * ROW + 4}>
      <G>
        <Rect x={0} y={top + index * ROW} width={width} height={ROW} rx={5} fill={c.secondary} fillOpacity={0.16} />
        {txs.map((tx) => (
          <G key={tx}>
            <SvgText x={X(tx)} y={13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {`T${tx}`}
            </SvgText>
            <Line x1={X(tx)} y1={top} x2={X(tx)} y2={top + r.rows.length * ROW} stroke={c.border} strokeWidth={1.5} />
          </G>
        ))}
        {r.rows.map(({ op }, i) => (
          <G key={i}>
            <SvgText x={4} y={top + i * ROW + 17} fontSize={10} fill={c.text}>
              {String(i + 1)}
            </SvgText>
            <Rect x={X(op.tx) - box / 2} y={top + i * ROW + 3} width={box} height={ROW - 6} rx={5} fill={c.card} />
            <Rect x={X(op.tx) - box / 2} y={top + i * ROW + 3} width={box} height={ROW - 6} rx={5} fill={color(op.kind)} fillOpacity={0.18} stroke={i === index ? c.secondary : color(op.kind)} strokeWidth={i === index ? 2.5 : 1} />
            <SvgText x={X(op.tx)} y={top + i * ROW + 17} fontSize={11} textAnchor="middle" fill={c.text}>
              {op.kind === 'commit' ? 'commit' : op.kind === 'abort' ? 'abort' : op.kind === 'count' ? 'count rows' : op.text}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function IsolationLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [initial, setInitial] = useState(e0.initial);
  const [schedule, setSchedule] = useState(e0.schedule);
  const [width, setWidth] = useState(320);
  const parsed = parseIsolation(initial, schedule);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IsolationResult>(() => solveIsolation(parseIsolation(e0.initial, e0.schedule).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIsolation(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const reads = r.rows.flatMap((x, i) => (x.seen[0] === '' ? [] : [[String(i + 1), x.op.text, ...x.seen]]));

  return (
    <Screen title="SQL isolation levels" subtitle="Run one schedule at all four levels and see which reads go wrong." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={initial === x.initial && schedule === x.schedule}
                  onPress={() => {
                    setInitial(x.initial);
                    setSchedule(x.schedule);
                  }}
                  testID={`iso-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Rows at the start" value={initial} onChangeText={setInitial} autoCapitalize="characters" autoCorrect={false} testID="iso-initial" />
            <Input label="Schedule, in time order" value={schedule} onChangeText={setSchedule} autoCapitalize="none" autoCorrect={false} testID="iso-schedule" />
            <T variant="caption" tone="muted">
              r1(A) read, w1(A,50) write or insert, n1 count the rows, c1 commit, a1 abort. The digit is the transaction.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="iso-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="iso-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="iso-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The schedule, step by step</T>
            <View
              onLayout={(x) => setWidth(x.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The schedule with one column per transaction: ${r.input.ops.map((o) => o.text).join(', ')}. Now at step ${s.index + 1}, ${row.op.text}.`}
            >
              <SchedulePicture r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="r" label="Read or count" />
              <LegendItem color={c.warning} mark="w" label="Write or insert" />
              <LegendItem color={c.textMuted} mark="c" label="Commit or abort" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What each read returns</T>
            <MonoTable label="Value returned at each level" header={['#', 'Read', ...SHORT]} rows={reads} testID="iso-table" />
            <T variant="caption" tone="muted">
              RU read uncommitted, RC read committed, RR repeatable read, SER serializable.
            </T>
            <T variant="h3">Problems found here</T>
            <MonoTable label="Problems found at each level" header={['', ...SHORT]} rows={ISOLATION_ANOMALIES.map((a, i) => [a, ...ISOLATION_LEVELS.map((_, l) => (r.problems[l]![i] ? 'yes' : 'no'))])} testID="iso-problems" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <MonoTable
              label="What the SQL standard allows at each level"
              header={['May happen', ...SHORT]}
              rows={[
                ['Dirty read', 'yes', 'no', 'no', 'no'],
                ['Non-repeatable', 'yes', 'yes', 'no', 'no'],
                ['Phantom', 'yes', 'yes', 'yes', 'no'],
              ]}
            />
            <T variant="small">{'Dirty read: seeing data that was never committed. Non-repeatable read: the same row changes between two reads. Phantom: the same search returns new or missing rows.'}</T>
            <T variant="small">{'Stronger levels cost more: more locks and waiting, or more transactions that must be retried. Pick the weakest level that keeps your work correct.'}</T>
            <T variant="caption" tone="faint">
              {'A teaching model of the SQL standard. Serializable is shown as a snapshot from the first operation; a real database also blocks or aborts transactions whose writes conflict. Products differ: InnoDB and PostgreSQL also hide most phantoms at repeatable read.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="isolation" />
      </Stack>
    </Screen>
  );
}
