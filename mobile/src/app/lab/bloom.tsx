import { useState } from 'react';
import { View } from 'react-native';
import { bloomVerdict, parseBloom, solveBloom, type BloomResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; bits: string; hashes: string; added: string; queries: string }[] = [
  { label: 'Four animals', bits: '32', hashes: '3', added: 'cat dog fox owl', queries: 'cat bat cow owl' },
  { label: 'Colours', bits: '16', hashes: '2', added: 'red green blue', queries: 'red pink grey' },
  { label: 'Roomy filter', bits: '64', hashes: '4', added: 'alpha beta gamma delta', queries: 'alpha omega' },
  { label: 'Too crowded', bits: '8', hashes: '2', added: 'a b c d e f', queries: 'x y z' },
];

/** The bit array as a row of cells; bits set by the selected word are outlined. */
function Bits({ r, focus }: { r: BloomResult; focus: number[] }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 3 }}>
      {r.array.map((b, i) => {
        const hit = focus.includes(i);
        return (
          <View key={i} style={{ width: 26, height: 34, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: b ? c.accentSoft : c.cardAlt, borderWidth: hit ? 2 : 1, borderColor: hit ? c.secondary : c.border }}>
            <T variant="caption" style={{ fontWeight: '700', color: b ? c.accent : c.textFaint }}>
              {String(b)}
            </T>
            <T variant="caption" tone="faint" style={{ fontSize: 9, lineHeight: 11 }}>
              {String(i)}
            </T>
          </View>
        );
      })}
    </View>
  );
}

export default function BloomLab() {
  const { c } = useTheme();
  const [bits, setBits] = useState(EXAMPLES[0]!.bits);
  const [hashes, setHashes] = useState(EXAMPLES[0]!.hashes);
  const [added, setAdded] = useState(EXAMPLES[0]!.added);
  const [queries, setQueries] = useState(EXAMPLES[0]!.queries);
  const [focus, setFocus] = useState<string | null>(null);
  const parsed = parseBloom(bits, hashes, added, queries);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BloomResult>(() => solveBloom(parseBloom(EXAMPLES[0]!.bits, EXAMPLES[0]!.hashes, EXAMPLES[0]!.added, EXAMPLES[0]!.queries).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBloom(parsed.values));
  const r = last;
  const all = [...r.added, ...r.queries];
  const focused = all.find((w) => w.word === focus);

  return (
    <Screen title="Bloom filter" subtitle="A bit array and a few hash functions that answer “definitely not” or “possibly” for set membership, using very little memory." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bits === e.bits && hashes === e.hashes && added === e.added && queries === e.queries}
                  onPress={() => {
                    setBits(e.bits);
                    setHashes(e.hashes);
                    setAdded(e.added);
                    setQueries(e.queries);
                    setFocus(null);
                  }}
                  testID={`bf-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Bits m (8 to 128)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="bf-bits" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Hash functions k (1 to 8)" value={hashes} onChangeText={setHashes} keyboardType="number-pad" testID="bf-hashes" />
              </View>
            </Row>
            <Input label="Words added to the set" value={added} onChangeText={setAdded} autoCapitalize="none" autoCorrect={false} testID="bf-added" />
            <Input label="Words to look up" value={queries} onChangeText={setQueries} autoCapitalize="none" autoCorrect={false} testID="bf-queries" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Bit array of ${r.input.bits} bits. Set bits: ${r.array.map((b, i) => (b ? i : -1)).filter((i) => i >= 0).join(', ') || 'none'}.`}>
              <Bits r={r} focus={focused?.positions ?? []} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="1" label="Bit set" />
              <LegendItem color={c.secondary} mark="□" label="Bits of the word you tap" />
            </Row>
            <T variant="small" tone="muted" testID="bf-bitstring">
              {`Bits 0 to ${r.input.bits - 1}: ${r.array.join('')}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Adding</T>
            {r.added.map((w) => (
              <Chip key={w.word} label={`${w.word} → bits ${w.positions.join(', ')}`} selected={focus === w.word} onPress={() => setFocus(focus === w.word ? null : w.word)} testID="bf-add" />
            ))}
            <T variant="h3">Looking up</T>
            {r.queries.length ? (
              r.queries.map((q) => (
                <Stack key={q.word} gap={2}>
                  <Chip label={`${q.word} → bits ${q.positions.join(', ')}`} selected={focus === q.word} onPress={() => setFocus(focus === q.word ? null : q.word)} />
                  <T variant="small" tone={q.possibly && !q.member ? 'danger' : undefined} testID="bf-verdict">
                    {bloomVerdict(q)}
                  </T>
                </Stack>
              ))
            ) : (
              <T variant="small" tone="muted">
                Type some words to look up.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How likely is a false positive?</T>
            <T variant="small" testID="bf-rate">
              {`(1 − e^(−kn/m))^k = (1 − e^(−${r.input.hashes} × ${r.input.added.length} ÷ ${r.input.bits}))^${r.input.hashes} ≈ ${Number((r.falsePositiveRate * 100).toPrecision(3))}%`}
            </T>
            <T variant="small" tone="muted" testID="bf-best">
              {`For ${r.input.added.length} words in ${r.input.bits} bits, the fewest false positives come with k = (m/n) ln 2 ≈ ${r.bestHashes.toFixed(2)} hash functions.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Adding a word sets k bits. A lookup checks the same k bits: any 0 means the word was definitely never added; all 1s means it possibly was.'}</T>
            <T variant="small">{'False positives grow as the filter fills up; false negatives never happen. Ordinary Bloom filters cannot delete a word, because a bit may be shared.'}</T>
            <T variant="caption" tone="faint">
              {'Fixed hashes (double hashing from FNV-1a and djb2) so results repeat; words are lower-cased. The percentage is the usual estimate, which assumes independent, evenly spread hashes. Counting Bloom filters are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bloom" />
      </Stack>
    </Screen>
  );
}
