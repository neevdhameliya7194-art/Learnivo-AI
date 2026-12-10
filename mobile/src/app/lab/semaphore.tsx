import { useState } from 'react';
import { View } from 'react-native';
import { parseSemaphore, solveSemaphore, type SemResult } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Full buffer', size: '2', steps: 'P1 P1 P2 C1 C1 C2 C2' },
  { label: 'Consumers first', size: '3', steps: 'C1 C2 P1 P2 P3' },
  { label: 'Fast producer', size: '3', steps: 'P1 P1 P1 P1 P2 C1 C1 C1 C1 C1' },
];

function Counter({ label, value, testID }: { label: string; value: number; testID: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', padding: space.sm, borderRadius: radius.md, backgroundColor: c.cardAlt }}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="h2" testID={testID}>
        {String(value)}
      </T>
    </View>
  );
}

export default function SemaphoreLab() {
  const { c } = useTheme();
  const [size, setSize] = useState(EXAMPLES[0]!.size);
  const [steps, setSteps] = useState(EXAMPLES[0]!.steps);
  const parsed = parseSemaphore(size, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SemResult>(() => solveSemaphore(parseSemaphore('2', EXAMPLES[0]!.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSemaphore(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const slots = Array.from({ length: r.input.size }, (_, i) => row.buffer[i] ?? null);


  return (
    <Screen title="Producer–consumer" subtitle="The bounded-buffer problem with counting semaphores: watch processes wait, block and wake one step at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={size === e.size && steps === e.steps}
                  onPress={() => {
                    setSize(e.size);
                    setSteps(e.steps);
                  }}
                  testID={`sm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Buffer size (1 to 8)" value={size} onChangeText={setSize} keyboardType="number-pad" testID="sm-size" />
            <Input label="Order the processes run in: P1, P2… produce, C1, C2… consume" value={steps} onChangeText={setSteps} autoCapitalize="characters" autoCorrect={false} testID="sm-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row gap={space.sm}>
              <Counter label="empty" value={row.empty} testID="sm-empty" />
              <Counter label="full" value={row.full} testID="sm-full" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`Buffer after step ${row.step}: ${row.buffer.length ? row.buffer.join(', ') : 'empty'}.`} style={{ flexDirection: 'row', gap: space.xs, justifyContent: 'center' }}>
              {slots.map((item, i) => (
                <View key={i} style={{ width: 52, height: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: item ? c.accent : c.cardAlt, borderWidth: 1, borderColor: c.border }}>
                  <T variant="smallStrong" style={{ color: item ? c.accentText : c.textFaint }}>
                    {item ?? '·'}
                  </T>
                </View>
              ))}
            </View>
            <T variant="small" tone="muted" testID="sm-waiting">
              {`Blocked on empty: ${row.waitingEmpty.join(', ') || 'none'}. Blocked on full: ${row.waitingFull.join(', ') || 'none'}.`}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable label="Semaphores after each step" header={['#', 'Who', 'empty', 'full', 'Buffer']} rows={r.rows.map((x) => [String(x.step), x.who, String(x.empty), String(x.full), x.buffer.join(' ') || '—'])} testID="sm-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'producer: wait(empty); wait(mutex); put; signal(mutex); signal(full)\nconsumer: wait(full); wait(mutex); take; signal(mutex); signal(empty)'}
            </T>
            <T variant="small">{'empty counts free slots and full counts items, so empty + full always equals the buffer size. mutex makes sure only one process touches the buffer at a time.'}</T>
            <T variant="small">{'Swapping wait(empty) and wait(mutex) in the producer can deadlock: a producer holding mutex sleeps on a full buffer, and no consumer can get in to make room.'}</T>
            <T variant="caption" tone="faint">
              {'Each step is one whole operation, and woken processes go in first-come order. mutex is never contended in this model, so it is not shown. Real schedulers interleave far more finely.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="semaphore" />
      </Stack>
    </Screen>
  );
}
