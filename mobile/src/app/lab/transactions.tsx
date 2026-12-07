import { useMemo, useState } from 'react';
import { analyseRecovery, analyseSerializability, parseSchedule, SCHEDULE_EXAMPLES, scheduleTable, showOrder, type Schedule } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const START = SCHEDULE_EXAMPLES[0].text;
const key = (s: Schedule) => s.ops.map((o) => o.text).join(' ');

function Verdict({ title, yes, yesLabel, noLabel, testID }: { title: string; yes: boolean; yesLabel: string; noLabel: string; testID: string }) {
  return (
    <Row wrap>
      <T variant="h3" style={{ flex: 1 }} testID={testID} accessibilityLiveRegion="polite">
        {title}: {yes ? 'yes' : 'no'}
      </T>
      <Badge label={yes ? yesLabel : noLabel} tone={yes ? 'accent' : 'danger'} />
    </Row>
  );
}

export default function TransactionsLab() {
  const [text, setText] = useState<string>(START);
  const parsed = useMemo(() => parseSchedule(text), [text]);
  // The last valid schedule stays on screen while a mistake is being corrected.
  const [s, setS] = useState<Schedule>(() => parseSchedule(START).schedule!);
  if (parsed.schedule && key(parsed.schedule) !== key(s)) setS(parsed.schedule);
  const ser = useMemo(() => analyseSerializability(s), [s]);
  const rec = useMemo(() => analyseRecovery(s), [s]);
  const table = useMemo(() => scheduleTable(s), [s]);

  return (
    <Screen title="Transaction schedules" subtitle="Conflict and view serializability, and recoverability, with the operations that decide each answer." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SCHEDULE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`tx-example-${i}`} />
              ))}
            </Row>
            <Input label="Schedule, in the order the operations run" value={text} onChangeText={setText} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 84 }} error={parsed.error} testID="tx-schedule" />
            <T variant="caption" tone="faint">
              R1(A) is a read of A by transaction 1, W2(B) a write of B by transaction 2, C1 a commit and A1 an abort. Up to 6 transactions and 40 operations.
            </T>
            <MonoTable header={table.header} rows={table.rows} label="The schedule, one column per transaction" testID="tx-table" />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Verdict title="Conflict serializable" yes={ser.conflictSerializable} yesLabel="No cycle" noLabel="Cycle" testID="tx-conflict" />
            {ser.aborted.length ? (
              <T variant="small" tone="muted" testID="tx-aborted">
                {ser.aborted.map((t) => `T${t}`).join(', ')} aborted, so only the other transactions are tested for serializability.
              </T>
            ) : null}
            <T variant="smallStrong">Precedence graph</T>
            {ser.edges.length ? (
              ser.edges.map((e) => (
                <T key={`${e.from}-${e.to}`} variant="small" testID="tx-edge">
                  T{e.from} → T{e.to}, because {e.reason}.
                </T>
              ))
            ) : (
              <T variant="small" testID="tx-edge">
                No edges: no two transactions have conflicting operations.
              </T>
            )}
            <T variant="bodyStrong" testID="tx-conflict-why">
              {ser.cycle
                ? `The graph has the cycle ${showOrder(ser.cycle)}, so no serial order agrees with every conflict.`
                : `The graph has no cycle. Equivalent serial order${ser.conflictOrderCount === 1 ? '' : 's'}: ${ser.conflictOrders.map(showOrder).join('; ')}${ser.conflictOrderCount > ser.conflictOrders.length ? `; and ${ser.conflictOrderCount - ser.conflictOrders.length} more` : ''}.`}
            </T>
            <T variant="caption" tone="faint">
              Two operations conflict when they are from different transactions, use the same item, and at least one is a write. Each conflict gives an edge from the earlier transaction to the later one.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Verdict title="View serializable" yes={ser.viewSerializable} yesLabel="Same view as a serial order" noLabel="No serial order matches" testID="tx-view" />
            <T variant="small" testID="tx-view-why">
              {ser.conflictSerializable
                ? 'Every conflict-serializable schedule is also view serializable.'
                : ser.viewOrder
                  ? `Although it is not conflict serializable, it reads the same values and leaves the same final values as the serial order ${showOrder(ser.viewOrder)}. This needs blind writes (${ser.blindWrites.join(', ')}): writes of an item the transaction has not read.`
                  : 'No serial order of these transactions gives every read the same value and leaves the same final writes.'}
            </T>
            <T variant="caption" tone="muted" testID="tx-reads">
              Reads: {ser.readsFrom.length ? ser.readsFrom.join('; ') : 'none'}. Final writes: {ser.finalWrites.length ? ser.finalWrites.join('; ') : 'none'}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="tx-recovery" accessibilityLiveRegion="polite">
                Recoverability: {rec.level.toLowerCase()}
              </T>
              {rec.classified ? <Badge label={rec.level} tone={rec.recoverable ? 'accent' : 'danger'} /> : null}
            </Row>
            {rec.reasons.map((r, i) => (
              <T key={i} variant="small" tone={rec.classified ? 'default' : 'muted'} testID="tx-reason">
                {r}
              </T>
            ))}
            <T variant="caption" tone="faint">
              Strict schedules are a subset of cascadeless schedules, which are a subset of recoverable schedules. Serializability and recoverability are separate questions.
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
