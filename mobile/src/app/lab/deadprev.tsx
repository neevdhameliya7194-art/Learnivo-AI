import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { compareDeadPrev, parseDeadPrev, type DeadPrevResult, type DeadPrevScheme, type DeadPrevStatus } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; scheme: DeadPrevScheme; order: string; steps: string }[] = [
  { label: 'Classic deadlock', scheme: 'wait-die', order: 'T1 T2', steps: 'X1(A) X2(B) X1(B) X2(A) C1 C2' },
  { label: 'Older asks a younger', scheme: 'wait-die', order: 'T1 T2 T3', steps: 'X2(A) X1(A) X3(A) C2 C1 C3' },
  { label: 'Same, wound-wait', scheme: 'wound-wait', order: 'T1 T2 T3', steps: 'X2(A) X1(A) X3(A) C2 C1 C3' },
  { label: 'Shared locks', scheme: 'wait-die', order: 'T3 T1', steps: 'S1(A) S3(A) X3(A) C1 C3' },
];

const SCHEMES: { scheme: DeadPrevScheme; label: string }[] = [
  { scheme: 'wait-die', label: 'Wait-die' },
  { scheme: 'wound-wait', label: 'Wound-wait' },
];

/** One lane per transaction (oldest at the top), one column per step: what each transaction is doing. */
function Lanes({ r, upto, width }: { r: DeadPrevResult; upto: number; width: number }) {
  const { c } = useTheme();
  const order = r.input.order;
  const left = 56;
  const top = 18;
  const laneH = 30;
  const cell = (width - left - 4) / r.rows.length;
  const fill = (st: DeadPrevStatus) => (st === 'waiting' ? c.warning : st === 'aborted' ? c.danger : st === 'committed' ? c.accent : c.secondary);
  const shade = (st: DeadPrevStatus) => (st === 'active' ? 0.08 : 0.3);
  return (
    <Svg width={width} height={top + laneH * order.length + 6}>
      {r.rows.map((row, k) => (
        <SvgText key={k} x={left + k * cell + cell / 2} y={12} fontSize={9} fontWeight={k === upto ? '700' : '400'} textAnchor="middle" fill={c.text}>
          {String(k + 1)}
        </SvgText>
      ))}
      <G>
        {order.map((t, i) => (
          <G key={t}>
            <SvgText x={4} y={top + i * laneH + 19} fontSize={10} fontWeight="700" fill={c.text}>
              {`${t} ts ${i + 1}`}
            </SvgText>
            {r.rows.map((row, k) => {
              if (k > upto) return null;
              const st = row.status[t]!;
              const own = row.txn === t;
              return (
                <G key={k}>
                  <Rect x={left + k * cell + 1} y={top + i * laneH + 3} width={cell - 2} height={laneH - 6} rx={3} fill={fill(st)} fillOpacity={shade(st)} />
                  {own ? (
                    <SvgText x={left + k * cell + cell / 2} y={top + i * laneH + 19} fontSize={cell > 22 ? 10 : 8} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {row.text.replace(/\d+/, '')}
                    </SvgText>
                  ) : null}
                </G>
              );
            })}
          </G>
        ))}
      </G>
      <Line x1={left + (upto + 1) * cell} y1={top} x2={left + (upto + 1) * cell} y2={top + laneH * order.length} stroke={c.text} strokeWidth={1.5} strokeDasharray="3 3" />
    </Svg>
  );
}

export default function DeadPrevLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [scheme, setScheme] = useState<DeadPrevScheme>(e0.scheme);
  const [order, setOrder] = useState(e0.order);
  const [steps, setSteps] = useState(e0.steps);
  const [width, setWidth] = useState(320);
  const parsed = parseDeadPrev(scheme, order, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DeadPrevResult>(() => compareDeadPrev(parseDeadPrev(e0.scheme, e0.order, e0.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(compareDeadPrev(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const other = r.input.scheme === 'wait-die' ? 'wound-wait' : 'wait-die';

  return (
    <Screen title="Wait-die and wound-wait" subtitle="Deadlock prevention with timestamps: on every lock conflict the older transaction waits or wounds, the younger one dies or waits." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={scheme === e.scheme && order === e.order && steps === e.steps}
                  onPress={() => {
                    setScheme(e.scheme);
                    setOrder(e.order);
                    setSteps(e.steps);
                  }}
                  testID={`dp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SCHEMES.map((x) => (
                <Chip key={x.scheme} label={x.label} selected={scheme === x.scheme} onPress={() => setScheme(x.scheme)} testID={`dp-scheme-${x.scheme}`} />
              ))}
            </Row>
            <Input label="Age order, oldest first (smallest timestamp)" value={order} onChangeText={setOrder} autoCapitalize="none" testID="dp-order" />
            <Input label="Steps: S1(A) shared, X1(A) exclusive, C1 commit" value={steps} onChangeText={setSteps} autoCapitalize="none" testID="dp-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="dp-compare">
              {`Under ${other}, the same steps roll back ${r.otherAborted.length ? r.otherAborted.join(', ') : 'no transaction'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One lane per transaction, oldest first, up to step ${s.index + 1}. ${r.input.order.map((t) => `${t} is ${row.status[t]}`).join(', ')}.`}
            >
              <Lanes r={r} upto={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▢" label="Running" />
              <LegendItem color={c.warning} mark="▮" label="Waiting" />
              <LegendItem color={c.danger} mark="▮" label="Rolled back" />
              <LegendItem color={c.accent} mark="▮" label="Committed" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${row.text}: ${row.note}`} />
            <T variant="small" testID="dp-locks">
              {`Locks: ${row.locks}.`}
            </T>
            <T variant="small" testID="dp-waits">
              {row.waits.length ? `Waiting: ${row.waits.map((w) => `${w.from} waits for ${w.to.join(', ')} (${w.item})`).join('; ')}.` : 'Nobody is waiting.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Wait-die (non-preemptive): an older transaction may wait for a younger one; a younger one that asks for an older one\'s lock dies. Wound-wait (preemptive): an older one wounds (rolls back) a younger holder; a younger one waits.'}</T>
            <T variant="small">{'Waits only ever point one way by age (old → young in wait-die, young → old in wound-wait), so a cycle of waits, and therefore a deadlock, cannot form.'}</T>
            <T variant="small">{'A rolled-back transaction restarts with its original timestamp, so it grows relatively older and is never starved. Wait-die tends to roll back more often; wound-wait rolls back fewer but may undo work in progress.'}</T>
            <T variant="caption" tone="faint">
              {'Shared and exclusive locks on single items, released only at commit (strict locking). A waiting request is checked again after every step. The restart of a rolled-back transaction is not simulated: its remaining steps are skipped.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="deadprev" />
      </Stack>
    </Screen>
  );
}
