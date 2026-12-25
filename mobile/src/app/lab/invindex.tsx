import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseInvIndex, solveInvIndex, type InvIndexResult, type InvMergeStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const NEWS = 'new home sales top forecasts; home sales rise in july; increase in home sales in july; july new home sales rise';
const PETS = 'the cat sat on the mat; the dog sat on the log; cat and dog play; the bird sang; dog chased the cat; a cat sleeps';

const EXAMPLES = [
  { label: 'AND: both words', docs: NEWS, query: 'july AND new' },
  { label: 'OR: either word', docs: NEWS, query: 'rise OR forecasts' },
  { label: 'AND NOT', docs: PETS, query: 'cat AND NOT dog' },
  { label: 'Three words', docs: PETS, query: 'cat AND dog OR bird' },
];

const listWords = (a: number[]) => (a.length ? a.join(', ') : 'empty');

/** The two posting lists being merged, with the pointers of this step, and the result so far. */
function Merge({ step, width }: { step: InvMergeStep; width: number }) {
  const { c } = useTheme();
  const single = step.rightLabel === '';
  const rows = [
    { name: `First list: ${step.leftLabel}`, list: step.left, at: single ? -1 : step.i, colour: c.accent },
    ...(single ? [] : [{ name: `Second list: ${step.rightLabel}`, list: step.right, at: step.j, colour: c.secondary }]),
    { name: 'Result', list: step.out, at: -1, colour: c.textMuted },
  ];
  const cell = Math.min(40, (width - 4) / 8);
  const rowH = 62;
  return (
    <Svg width={width} height={rows.length * rowH}>
      {rows.map((row, ri) => {
        const y = ri * rowH;
        return (
          <G key={ri}>
            <SvgText x={0} y={y + 14} fontSize={12} fontWeight="600" fill={c.text}>
              {row.name}
            </SvgText>
            {row.list.length === 0 ? (
              <SvgText x={2} y={y + 42} fontSize={12} fill={c.textMuted}>
                (empty)
              </SvgText>
            ) : null}
            {row.list.map((d, k) => {
              const here = k === row.at;
              const done = row.at >= 0 && k < row.at;
              return (
                <G key={k}>
                  <Rect x={k * cell + 2} y={y + 22} width={cell - 4} height={30} rx={5} fill={here ? row.colour : 'none'} fillOpacity={here ? 0.22 : 0} stroke={here ? row.colour : done ? c.border : c.textMuted} strokeWidth={here ? 2 : 1} strokeDasharray={done ? '3 3' : undefined} />
                  <SvgText x={k * cell + cell / 2} y={y + 42} fontSize={14} textAnchor="middle" fontWeight={here ? '700' : '400'} fill={done ? c.textMuted : c.text}>
                    {String(d)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function InvIndexLab() {
  const { c } = useTheme();
  const [docs, setDocs] = useState(EXAMPLES[0]!.docs);
  const [query, setQuery] = useState(EXAMPLES[0]!.query);
  const [width, setWidth] = useState(320);
  const parsed = parseInvIndex(docs, query);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InvIndexResult>(() => solveInvIndex(parseInvIndex(EXAMPLES[0]!.docs, EXAMPLES[0]!.query).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInvIndex(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const single = step.rightLabel === '';
  const pointer = (list: number[], at: number) => (at < list.length ? `pointer on ${list[at]}` : 'used up');

  return (
    <Screen title="Inverted index: Boolean search" subtitle="How a search finds documents without reading them: one sorted posting list per word, merged with two pointers." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={docs === e.docs && query === e.query}
                  onPress={() => {
                    setDocs(e.docs);
                    setQuery(e.query);
                  }}
                  testID={`ii-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Documents, separated by ; (2 to 8, up to 12 words each)" value={docs} onChangeText={setDocs} autoCapitalize="none" autoCorrect={false} multiline testID="ii-docs" />
            <Input label="Query: words joined by AND, OR or AND NOT (up to 4 words)" value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} testID="ii-query" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ii-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ii-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Merging the posting lists</T>
            <T variant="small" tone="muted" testID="ii-stage">
              {single ? 'One word: no merge' : `Merge ${step.stage + 1} of ${r.input.ops.length}: ${step.op}`}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                single
                  ? `Posting list of ${step.leftLabel}: ${listWords(step.left)}.`
                  : `First list, ${step.leftLabel}: ${listWords(step.left)}, ${pointer(step.left, step.i)}. Second list, ${step.rightLabel}: ${listWords(step.right)}, ${pointer(step.right, step.j)}. Result so far: ${listWords(step.out)}.`
              }
            >
              <Merge step={step} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Pointer in the first list" />
              <LegendItem color={c.secondary} mark="■" label="Pointer in the second list" />
              <LegendItem color={c.textMuted} mark="┄" label="Dashed box: already passed" />
            </Row>
            <StepControls s={s} note={step.note} />
            <T variant="caption" tone="muted" testID="ii-count">
              {`${r.comparisons} comparison${r.comparisons === 1 ? '' : 's'} in all. Reading every document instead would look at ${r.input.docs.reduce((n, d) => n + d.length, 0)} words.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The index</T>
            <MonoTable label="Each word and the documents that contain it" header={['Word', 'In', 'Posting list']} rows={r.index.map((p) => [p.term, String(p.docs.length), p.docs.join(' ')])} testID="ii-table" />
            <T variant="caption" tone="muted" testID="ii-size">
              {`${r.index.length} different words and ${r.postings} postings for ${r.input.docs.length} documents. Documents are numbered 1, 2, 3… in the order typed.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'AND      equal: keep, move both     else: move the smaller\nOR       keep the smaller (once), then copy what is left\nAND NOT  keep from list 1 only what list 2 lacks\nmerge of lists of x and y entries: at most x + y − 1 comparisons'}
            </T>
            <T variant="small">{'An inverted index turns “which words are in this document?” around into “which documents have this word?”. Each word keeps a posting list of document numbers in ascending order, with one entry per document however often the word repeats.'}</T>
            <T variant="small">{'Because both lists are sorted, one pass with two pointers answers AND, OR and AND NOT: the cost depends on the lengths of the lists, not on the size of the collection. For a long AND query, start with the shortest lists so the intermediate result stays small.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: this lab splits on anything that is not a letter or digit, lower-cases the words, and evaluates the query strictly left to right with no brackets. It keeps no positions, so it cannot answer phrase queries, and it does no stemming, stop-word removal, skip pointers or ranking. Real search engines add all of these.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="invindex" />
      </Stack>
    </Screen>
  );
}
