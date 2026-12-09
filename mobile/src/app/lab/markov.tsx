import { useState } from 'react';
import { MARKOV_NAMES, parseMarkov, showChain, solveMarkov, type MarkovResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; matrix: string; start: string; steps: string }[] = [
  { label: 'Sunny or rainy', matrix: '0.9 0.1\n0.5 0.5', start: '1 0', steps: '3' },
  { label: 'Three states', matrix: '0.7 0.2 0.1\n0.3 0.5 0.2\n0.2 0.3 0.5', start: '0 1 0', steps: '2' },
  { label: 'Swaps for ever', matrix: '0 1\n1 0', start: '1 0', steps: '3' },
  { label: 'Absorbing state', matrix: '1 0\n0.3 0.7', start: '0 1', steps: '4' },
];

export default function MarkovLab() {
  const [matrix, setMatrix] = useState(EXAMPLES[0]!.matrix);
  const [start, setStart] = useState(EXAMPLES[0]!.start);
  const [steps, setSteps] = useState(EXAMPLES[0]!.steps);
  const parsed = parseMarkov(matrix, start, steps);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MarkovResult>(() => solveMarkov(parseMarkov(EXAMPLES[0]!.matrix, EXAMPLES[0]!.start, EXAMPLES[0]!.steps).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMarkov(parsed.values));
  const r = last;
  const names = MARKOV_NAMES.slice(0, r.input.matrix.length).join(', ');
  // Long runs are shortened in the list: the first five steps and the last one.
  const shown = r.history.map((d, k) => ({ d, k })).filter(({ k }) => k <= 5 || k === r.input.steps);

  return (
    <Screen title="Markov chains" subtitle="The distribution after each step from a transition matrix, and the stationary distribution the chain settles to." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={matrix === e.matrix && start === e.start && steps === e.steps}
                  onPress={() => {
                    setMatrix(e.matrix);
                    setStart(e.start);
                    setSteps(e.steps);
                  }}
                  testID={`mk-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Transition matrix P: one row per state, each row adding up to 1"
              value={matrix}
              onChangeText={setMatrix}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 96 }}
              testID="mk-matrix"
            />
            <Input label="Starting distribution (1 0 starts in state A)" value={start} onChangeText={setStart} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="mk-start" />
            <Input label="Number of steps (1 to 50)" value={steps} onChangeText={setSteps} keyboardType="number-pad" testID="mk-steps" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              {`States in order: ${names}. Each step multiplies the row of probabilities by P.`}
            </T>
            {r.firstStep.map((line, i) => (
              <T key={i} variant="small" testID="mk-first">
                {line}
              </T>
            ))}
            {shown.map(({ d, k }, i) => (
              <T key={k} variant="mono" testID="mk-step">
                {`${i > 0 && k - shown[i - 1]!.k > 1 ? '…  ' : ''}Step ${k}: ${showChain(d)}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">In the long run</T>
            <T variant="small" testID="mk-stationary">
              {r.stationaryLine}
            </T>
            <T variant="small" tone="muted" testID="mk-note">
              {r.note}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Entry (i, j) of P is the chance of moving from state i to state j in one step, so every row adds up to 1. The distribution after n steps is the start multiplied by P, n times.'}</T>
            <T variant="small">{'A stationary distribution π does not change when multiplied by P: solve πP = π together with the entries of π adding up to 1.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 5 states and 50 steps, with fixed transition probabilities and discrete time. Values are shown to 4 significant figures. Absorption times, hitting probabilities and continuous-time chains are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="markov" />
      </Stack>
    </Screen>
  );
}
