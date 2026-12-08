import { useState } from 'react';
import { FF_INFO, bin, designCounter, parseCountSequence, type CounterResult, type FlipFlop } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '3-bit up counter', seq: '0 1 2 3 4 5 6 7' },
  { label: 'Mod-6 counter', seq: '0 1 2 3 4 5' },
  { label: 'Sequence 0 1 3 7 6 4', seq: '0 1 3 7 6 4' },
  { label: 'Down counter mod 5', seq: '4 3 2 1 0' },
  { label: 'Even states 0 2 4 6', seq: '0 2 4 6' },
] as const;

function design(text: string, ff: FlipFlop): CounterResult | { error: string } {
  const p = parseCountSequence(text);
  return p.error ? { error: p.error } : designCounter(p.states!, ff);
}

export default function CounterLab() {
  const [ff, setFf] = useState<FlipFlop>('JK');
  const [seq, setSeq] = useState<string>(EXAMPLES[1].seq);
  const out = design(seq, ff);
  const key = `${ff}|${seq}`;
  // The last valid design stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ r: CounterResult; key: string; ff: FlipFlop }>(() => ({ r: design(EXAMPLES[1].seq, 'JK') as CounterResult, key, ff: 'JK' }));
  if (!('error' in out) && last.key !== key) setLast({ r: out, key, ff });
  const { r } = last;
  const header = ['Present', 'Next', ...r.inputs];

  return (
    <Screen title="Counter design" subtitle="Design a synchronous counter for any count sequence: state table, flip-flop inputs, simplified equations and unused states." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {(['D', 'T', 'JK'] as const).map((f) => (
                <Chip key={f} label={FF_INFO[f].name} selected={ff === f} onPress={() => setFf(f)} testID={`counter-ff-${f.toLowerCase()}`} />
              ))}
            </Row>
            <T variant="small" tone="muted" testID="counter-rule">
              {FF_INFO[ff].rule}
            </T>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={seq === e.seq} onPress={() => setSeq(e.seq)} testID={`counter-example-${i}`} />
              ))}
            </Row>
            <Input label="Count sequence, in decimal (0 to 15)" value={seq} onChangeText={setSeq} placeholder="e.g. 0 1 3 7 6 4" autoCorrect={false} keyboardType="numbers-and-punctuation" testID="counter-seq" />
            {'error' in out ? (
              <T variant="small" tone="danger" testID="counter-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last design that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              After the last state the counter goes back to the first. States not in the sequence are treated as don’t-cares.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3">Input equations</T>
            {r.equations.map((e) => (
              <T key={e.input} variant="bodyStrong" testID="counter-eq">
                {e.input} = {e.sop}
              </T>
            ))}
            <T variant="small" testID="counter-start" tone={r.selfStarting ? undefined : 'danger'}>
              {r.unusedStates.length === 0
                ? 'Every state is used, so the counter cannot start in a wrong state.'
                : r.selfStarting
                  ? `Self-starting: ${r.unused.map((u) => `${u.state} → ${u.next}`).join(', ')}, so from any unused state it reaches the sequence.`
                  : `Not self-starting: ${r.unused.map((u) => `${u.state} → ${u.next}`).join(', ')}. ${r.lockOut.join(', ')} never reach${r.lockOut.length === 1 ? 'es' : ''} the sequence (lock-out). Choose some don’t-cares differently, or add a reset.`}
            </T>
            <T variant="caption" tone="faint">
              A prime (′) means the complement: Q0′ is NOT Q0.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">State and excitation table</T>
            <MonoTable
              header={header}
              rows={[
                ...r.rows.map((x) => [`${bin(x.present, r.bits)} (${x.present})`, `${bin(x.next, r.bits)} (${x.next})`, ...x.values]),
                ...r.unusedStates.map((s) => [`${bin(s, r.bits)} (${s})`, 'unused', ...r.inputs.map(() => 'X')]),
              ]}
              label={`State table for ${r.names.join(', ')} with the ${FF_INFO[last.ff].name} inputs; X is a don’t-care`}
              testID="counter-table"
            />
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="counter-step">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Steps: number of flip-flops → state table → excitation table → one K-map per input → equations → check the unused states.</T>
            <T variant="small">JK inputs have more don’t-cares than D or T, so their equations are usually the simplest. D is easiest to read: D = the next state.</T>
            <T variant="caption" tone="faint">
              The equations are minimal sums of products from the K-map. Where two groupings are equally small, your book may pick the other one; both are correct, but the unused states can then go somewhere else.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="counter" />
      </Stack>
    </Screen>
  );
}
