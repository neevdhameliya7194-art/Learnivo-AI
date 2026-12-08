import { useState } from 'react';
import { View } from 'react-native';
import { countWays, groupDigits, parseCount, wordArrangements, type CountRow, type WordResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'n = 5, r = 3', n: '5', r: '3' },
  { label: 'n = 10, r = 4', n: '10', r: '4' },
  { label: 'n = 6, r = 6', n: '6', r: '6' },
  { label: 'r bigger than n', n: '3', r: '5' },
] as const;
const WORDS = ['LETTER', 'MISSISSIPPI', 'ENGINEERING', 'MATHS'] as const;

interface Shown {
  key: string;
  n: number;
  r: number;
  rows: CountRow[];
}
const solve = (nText: string, rText: string): { shown?: Shown; error?: string } => {
  const p = parseCount(nText, rText);
  if (p.n === undefined || p.r === undefined) return { error: p.error };
  return { shown: { key: `${p.n}|${p.r}`, n: p.n, r: p.r, rows: countWays(p.n, p.r) } };
};

export default function CountingLab() {
  const [n, setN] = useState<string>(EXAMPLES[0].n);
  const [r, setR] = useState<string>(EXAMPLES[0].r);
  const [word, setWord] = useState<string>(WORDS[0]);
  const now = solve(n, r);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].n, EXAMPLES[0].r).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const w = wordArrangements(word);
  const [lastWord, setLastWord] = useState<WordResult>(() => wordArrangements(WORDS[0]).result!);
  if (w.result && w.result.word !== lastWord.word) setLastWord(w.result);
  const perm = last.rows.find((x) => x.id === 'permutations')!;
  const comb = last.rows.find((x) => x.id === 'combinations')!;

  return (
    <Screen title="Counting" subtitle="Permutations and combinations, with and without repetition, and arrangements of a word." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && r === e.r}
                  onPress={() => {
                    setN(e.n);
                    setR(e.r);
                  }}
                  testID={`counting-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="n (things to pick from)" value={n} onChangeText={setN} keyboardType="number-pad" testID="counting-n" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="r (how many are picked)" value={r} onChangeText={setR} keyboardType="number-pad" testID="counting-r" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="counting-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              n from 1 to 30, r from 0 to 30. Every answer is exact.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="counting-answer" accessibilityLiveRegion="polite">
              {last.n}P{last.r} = {groupDigits(perm.value)}, {last.n}C{last.r} = {groupDigits(comb.value)}
            </T>
            <T variant="small">
              Ask two questions: does the order matter, and may a thing be used again? The four answers give the first four rows below.
            </T>
          </Stack>
        </Card>

        {last.rows.map((x) => (
          <Card key={x.id}>
            <Stack gap={space.xs}>
              <T variant="smallStrong">{x.name}</T>
              <T variant="small">{x.use}</T>
              <T variant="small" tone="muted">
                {x.formula}
              </T>
              <T variant="small" testID={`counting-${x.id}`}>
                {x.working}
              </T>
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Arrangements of a word</T>
            <Row wrap gap={space.xs}>
              {WORDS.map((x, i) => (
                <Chip key={x} label={x} selected={word.trim().toUpperCase() === x} onPress={() => setWord(x)} testID={`counting-word-${i}`} />
              ))}
            </Row>
            <Input label="Word" value={word} onChangeText={setWord} autoCorrect={false} autoCapitalize="characters" testID="counting-word" />
            {w.error ? (
              <T variant="small" tone="danger" testID="counting-word-error" accessibilityLiveRegion="polite">
                {w.error} Showing the last word that worked.
              </T>
            ) : null}
            <T variant="small" testID="counting-word-repeats">
              {lastWord.word} has {lastWord.length} letters
              {lastWord.repeats.length ? `; repeated: ${lastWord.repeats.map((x) => `${x.letter} × ${x.count}`).join(', ')}.` : ', all different.'}
            </T>
            <T variant="smallStrong" testID="counting-word-answer" accessibilityLiveRegion="polite">
              {lastWord.working}
            </T>
            <T variant="caption" tone="faint">
              Swapping two equal letters gives the same word, so divide n! by the factorial of each repeat count.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">nPr = nCr × r!, because each choice of r things can be put in r! orders. nCr = nC(n − r).</T>
            <T variant="small">0! = 1, so nP0 = nC0 = 1: there is exactly one way to pick nothing.</T>
            <T variant="caption" tone="faint">Circular arrangements here count rotations as the same but mirror images as different; for a necklace that can be flipped, halve the answer when n is 3 or more.</T>
          </Stack>
        </Card>
        <PractiseLink topics="arrange" />
      </Stack>
    </Screen>
  );
}
