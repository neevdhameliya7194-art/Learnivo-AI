import { useState } from 'react';
import { View } from 'react-native';
import { parseRegex, parseTests, solveRegex, type RegexResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; regex: string; tests: string }[] = [
  { label: 'Ends with abb', regex: '(a+b)*abb', tests: 'abb aabb ab ε' },
  { label: 'a’s then b’s', regex: 'a*b*', tests: 'aabb ba ε' },
  { label: 'Contains 00', regex: '(0+1)*00(0+1)*', tests: '100 0101 00' },
  { label: 'Optional a', regex: '(a+ε)b', tests: 'b ab aab' },
];

function solve(regexText: string, testsText: string): { result?: RegexResult; error?: string } {
  const p = parseRegex(regexText);
  if (p.error) return { error: p.error };
  const t = parseTests(testsText);
  if (t.error) return { error: t.error };
  return solveRegex(p.tree, p.regex!, t.tests!);
}

export default function RegexLab() {
  const [regex, setRegex] = useState(EXAMPLES[0]!.regex);
  const [tests, setTests] = useState(EXAMPLES[0]!.tests);
  const now = solve(regex, tests);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ key: string; result: RegexResult }>(() => ({ key: `${EXAMPLES[0]!.regex}\n${EXAMPLES[0]!.tests}`, result: solve(EXAMPLES[0]!.regex, EXAMPLES[0]!.tests).result! }));
  const key = `${regex}\n${tests}`;
  if (now.result && key !== last.key) setLast({ key, result: now.result });
  const r = last.result;

  return (
    <Screen title="Regular expression to NFA" subtitle="Thompson's construction of an ε-NFA from a regular expression, with test strings and the shortest strings of the language." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={regex === e.regex && tests === e.tests}
                  onPress={() => {
                    setRegex(e.regex);
                    setTests(e.tests);
                  }}
                  testID={`re-example-${i}`}
                />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {'Here + (or |) means "or", as in theory of computation, and * means "repeat any number of times". Write ε for the empty string.'}
            </T>
            <Input label="Regular expression" value={regex} onChangeText={setRegex} autoCapitalize="none" autoCorrect={false} testID="re-regex" />
            <Input label="Strings to test, separated by spaces (optional)" value={tests} onChangeText={setTests} autoCapitalize="none" autoCorrect={false} testID="re-tests" />
            {now.error ? (
              <T variant="small" tone="danger" testID="re-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="re-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="re-summary">
              {`r = ${r.regex}. Start state q0, final state q${r.nfa.accept}, alphabet {${r.alphabet.join(', ')}}.`}
            </T>
            {r.tests.map((t, i) => (
              <Row key={i} gap={space.sm} style={{ alignItems: 'center' }}>
                <Badge label={t.accepted ? 'Accepted' : 'Rejected'} tone={t.accepted ? 'accent' : 'danger'} />
                <T variant="mono" testID="re-test">
                  {`${t.text}: ${t.accepted ? 'accepted' : 'rejected'}`}
                </T>
              </Row>
            ))}
            <T variant="small" testID="re-shortest">
              {r.shortest.length ? `Shortest strings in the language: ${r.shortest.join(', ')}${r.shortest.length === 8 ? ', …' : ''}` : 'No string up to 8 symbols long is in the language.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Moves of the ε-NFA</T>
            {r.table.map((line, i) => (
              <T key={i} variant="mono" testID="re-move">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How it was built</T>
            {r.steps.map((line, i) => (
              <View key={i} testID="re-step">
                <T variant="small">{`${i + 1}. ${line}`}</T>
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{"Thompson's construction builds a small machine for every symbol and joins machines with ε-moves: side by side for union, end to start for concatenation, and a loop with a skip for star."}</T>
            <T variant="small">{'The result always has one start state and one final state, 2 states for every symbol, union and star in the expression. Convert it to a DFA with the subset construction in the finite automata lab.'}</T>
            <T variant="caption" tone="faint">
              {'Symbols are single letters or digits. Programming extras such as character classes, +, ? and {n} for repetition counts, anchors and back-references are not part of textbook regular expressions and are not supported; here + always means "or". Up to 80 states.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="regex" />
      </Stack>
    </Screen>
  );
}
