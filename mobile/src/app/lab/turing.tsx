import { useState } from 'react';
import { parseTm, parseTmInput, runTm, type TmRun, type TuringMachine } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const INCREMENT = 'q0 0 -> q0 0 R\nq0 1 -> q0 1 R\nq0 _ -> q1 _ L\nq1 1 -> q1 0 L\nq1 0 -> qa 1 S\nq1 _ -> qa 1 S';
const ANBN = 'q0 0 -> q1 X R\nq0 Y -> q3 Y R\nq1 0 -> q1 0 R\nq1 Y -> q1 Y R\nq1 1 -> q2 Y L\nq2 0 -> q2 0 L\nq2 Y -> q2 Y L\nq2 X -> q0 X R\nq3 Y -> q3 Y R\nq3 _ -> qa _ S';
const LOOP = 'q0 0 -> q0 0 R\nq0 _ -> q0 _ R\nq0 1 -> qa 1 S';
const EXAMPLES = [
  { label: 'Add 1 in binary: 1011', rules: INCREMENT, accept: 'qa', input: '1011' },
  { label: '0^n 1^n: 0011', rules: ANBN, accept: 'qa', input: '0011' },
  { label: '0^n 1^n: 001 (rejected)', rules: ANBN, accept: 'qa', input: '001' },
  { label: 'Never halts', rules: LOOP, accept: 'qa', input: '00' },
] as const;
const SHOWN_STEPS = 60;

interface Shown {
  key: string;
  m: TuringMachine;
  r: TmRun;
}
const solve = (rules: string, accept: string, input: string): { shown?: Shown; error?: string } => {
  const p = parseTm(rules, accept);
  if (!p.machine) return { error: p.error };
  const i = parseTmInput(input, p.machine);
  if (i.input === undefined) return { error: i.error };
  return { shown: { key: `${rules}|${accept}|${i.input}`, m: p.machine, r: runTm(p.machine, i.input) } };
};

export default function TuringLab() {
  const [rules, setRules] = useState<string>(EXAMPLES[0].rules);
  const [accept, setAccept] = useState<string>(EXAMPLES[0].accept);
  const [input, setInput] = useState<string>(EXAMPLES[0].input);
  const now = solve(rules, accept, input);
  // The last valid run stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].rules, EXAMPLES[0].accept, EXAMPLES[0].input).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { m, r } = last;
  const shown = r.steps.slice(0, SHOWN_STEPS);
  const headline = r.outcome === 'accept' ? 'Accepted' : r.outcome === 'reject' ? 'Rejected' : 'Still running';

  return (
    <Screen title="Turing machine" subtitle="Run a single-tape Turing machine move by move: state, tape, head and the rule used." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rules === e.rules && accept === e.accept && input === e.input}
                  onPress={() => {
                    setRules(e.rules);
                    setAccept(e.accept);
                    setInput(e.input);
                  }}
                  testID={`tm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Rules: state read -> state write move" value={rules} onChangeText={setRules} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="tm-rules" />
            <Input label="Accepting states" value={accept} onChangeText={setAccept} autoCorrect={false} autoCapitalize="none" testID="tm-accept" />
            <Input label="Input on the tape" value={input} onChangeText={setInput} autoCorrect={false} autoCapitalize="none" testID="tm-input" />
            {now.error ? (
              <T variant="small" tone="danger" testID="tm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last run that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              One rule per line, like q0 1 {'->'} q0 0 R. Moves are L, R or S (stay). Write _ for the blank. The state of the first rule is the start state, and the head starts on the first input symbol.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tm-answer" accessibilityLiveRegion="polite">
              {headline}
            </T>
            <T variant="small" testID="tm-verdict">
              {r.verdict}
            </T>
            <T variant="small" testID="tm-tape">
              Tape at the end: {r.finalTape || 'blank'}
            </T>
            <T variant="small" tone="muted" testID="tm-machine">
              Start state {m.start}; accepting: {m.accept.join(', ')}; {m.states.length} states, {m.rules.length} rules.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Moves</T>
            <MonoTable
              header={['#', 'State', 'Tape', 'Rule used']}
              rows={shown.map((s) => [String(s.step), s.state, s.tape, s.rule ?? (r.outcome === 'limit' ? '(stopped here)' : 'halt')])}
              label="Each configuration of the machine: move number, state, the tape with the head cell in square brackets, and the rule applied next"
              testID="tm-table"
            />
            {r.steps.length > SHOWN_STEPS ? (
              <T variant="caption" tone="faint" testID="tm-more">
                Showing the first {SHOWN_STEPS} of {r.steps.length} configurations.
              </T>
            ) : null}
            <T variant="small" tone="muted" testID="tm-ids">
              As instantaneous descriptions: {shown.slice(0, 12).map((s) => s.id).join(' ⊢ ')}
              {r.steps.length > 12 ? ' ⊢ …' : ''}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A rule (q, a) → (p, b, D) says: in state q reading a, write b, move the head in direction D and go to state p. The machine halts when no rule applies.</T>
            <T variant="small">A string is accepted when the machine halts in an accepting state. If it halts anywhere else, the string is rejected. It may also never halt.</T>
            <T variant="caption" tone="faint">This lab stops after 300 moves and then says it has not decided. That is honest: whether a machine ever halts cannot be worked out by any program in general (the halting problem). Here an accepting state always halts the machine.</T>
          </Stack>
        </Card>
        <PractiseLink topics="turing" />
      </Stack>
    </Screen>
  );
}
