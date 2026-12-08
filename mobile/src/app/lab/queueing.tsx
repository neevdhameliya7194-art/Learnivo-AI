import { useState } from 'react';
import { View } from 'react-native';
import { QUEUE_MODELS, parseQueueInput, solveQueue, type QueueModel, type QueueResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; model: QueueModel; lambda: string; mu: string; extra: string }[] = [
  { label: 'One counter: λ 4, μ 5', model: 'mm1', lambda: '4', mu: '5', extra: '' },
  { label: 'Two servers: λ 3, μ 2', model: 'mmc', lambda: '3', mu: '2', extra: '2' },
  { label: 'Room for 3: λ 2, μ 4', model: 'mm1k', lambda: '2', mu: '4', extra: '3' },
  { label: 'Busy router: λ 9, μ 10', model: 'mm1', lambda: '9', mu: '10', extra: '' },
];
const UNITS = ['second', 'minute', 'hour'] as const;
type Unit = (typeof UNITS)[number];

interface Shown {
  key: string;
  r: QueueResult;
}
const solve = (model: QueueModel, lambda: string, mu: string, extra: string): { shown?: Shown; error?: string } => {
  const p = parseQueueInput(model, lambda, mu, extra);
  if (!p.input) return { error: p.error };
  const out = solveQueue(p.input);
  if (!out.result) return { error: out.error };
  return { shown: { key: `${model}|${p.input.lambda}|${p.input.mu}|${p.input.extra}`, r: out.result } };
};

export default function QueueingLab() {
  const [model, setModel] = useState<QueueModel>(EXAMPLES[0]!.model);
  const [lambda, setLambda] = useState(EXAMPLES[0]!.lambda);
  const [mu, setMu] = useState(EXAMPLES[0]!.mu);
  const [extra, setExtra] = useState('2');
  const [unit, setUnit] = useState<Unit>('minute');
  const now = solve(model, lambda, mu, extra);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0]!.model, EXAMPLES[0]!.lambda, EXAMPLES[0]!.mu, '').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const info = QUEUE_MODELS.find((m) => m.id === model)!;
  const isTime = (id: string) => id === 'w' || id === 'wq';
  const isRate = (id: string) => id === 'eff';

  return (
    <Screen title="Queueing theory" subtitle="Steady state of a waiting line: how busy the server is, how many wait and for how long." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={model === e.model && lambda === e.lambda && mu === e.mu && (e.model === 'mm1' || extra === e.extra)}
                  onPress={() => {
                    setModel(e.model);
                    setLambda(e.lambda);
                    setMu(e.mu);
                    if (e.extra) setExtra(e.extra);
                  }}
                  testID={`queue-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {QUEUE_MODELS.map((m) => (
                <Chip key={m.id} label={m.label} selected={model === m.id} onPress={() => setModel(m.id)} testID={`queue-model-${m.id}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label={`Arrival rate λ (per ${unit})`} value={lambda} onChangeText={setLambda} keyboardType="decimal-pad" testID="queue-lambda" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label={`Service rate μ (per ${unit})`} value={mu} onChangeText={setMu} keyboardType="decimal-pad" testID="queue-mu" />
              </View>
              {info.extra ? (
                <View style={{ flex: 1, minWidth: 130 }}>
                  <Input label={info.extra} value={extra} onChangeText={setExtra} keyboardType="number-pad" testID="queue-extra" />
                </View>
              ) : null}
            </Row>
            <Row wrap gap={space.xs}>
              {UNITS.map((u) => (
                <Chip key={u} label={`Per ${u}`} selected={unit === u} onPress={() => setUnit(u)} testID={`queue-unit-${u}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="queue-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'λ is how many customers arrive per unit of time and μ is how many one server can finish. If you are given a mean service time, μ = 1 / that time. In M/M/1/K, K counts everyone in the system, including the one being served.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="queue-title" accessibilityLiveRegion="polite">
              {r.title}
            </T>
            <MonoTable
              header={['Quantity', 'Value']}
              rows={r.lines.map((l) => [l.name, `${l.text}${isTime(l.id) ? ` ${unit}${l.value === 1 ? '' : 's'}` : isRate(l.id) ? ` per ${unit}` : ''}`])}
              label="Each steady-state quantity and its value"
              testID="queue-table"
            />
            <T variant="small" testID="queue-little">
              {r.littleLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`queue-line-${l.id}`}>
                {l.name} = {l.formula} = {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Chance of n in the system</T>
            <MonoTable header={['n', 'P(n)']} rows={r.pn.map((x) => [String(x.n), x.text])} label="The probability of exactly n customers in the system, for the first few n" testID="queue-pn" />
            <T variant="small" tone="muted" testID="queue-note">
              {r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'M/M/1 means Poisson arrivals, exponential service times and one server. L counts everyone in the system, Lq only those waiting; W and Wq are the matching times.'}</T>
            <T variant="small">{'Little’s law links them for any stable queue: L = λW and Lq = λWq. Also W = Wq + 1/μ.'}</T>
            <T variant="caption" tone="faint">
              {'These are long-run averages for first-come, first-served queues with random (Poisson) arrivals. Real traffic that comes in bursts waits longer than this. Values are rounded to 4 decimal places. Queues with general service times (M/G/1) and priorities are not here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="queue" />
      </Stack>
    </Screen>
  );
}
