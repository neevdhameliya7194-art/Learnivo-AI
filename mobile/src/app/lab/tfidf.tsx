import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseTfidf, showTfidf, solveTfidf, type TfidfResult, type TfidfScale } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Course notes', docs: 'the stack is last in first out\nthe queue is first in first out\na binary tree has a root and leaves\nthe heap is a binary tree kept in an array', query: 'binary tree array' },
  { label: 'Newspapers', docs: 'new york times\nnew york post\nlos angeles times', query: 'new new times' },
  { label: 'A word everyone uses', docs: 'python loops and lists\npython classes\npython loops with range and loops with while', query: 'python loops' },
];

/** One bar for each document, best first, split by the search word that earned it. */
function Bars({ r, words, colours, width }: { r: TfidfResult; words: string[]; colours: string[]; width: number }) {
  const { c } = useTheme();
  const right = width - 58;
  return (
    <Svg width={width} height={r.ranking.length * 44}>
      {r.ranking.map((d, i) => {
        const y = i * 44;
        const parts = words.map((w) => {
          const j = r.terms.indexOf(w);
          return j < 0 || !r.cosine[d] ? 0 : (r.queryWeights[j]! * r.weights[d]![j]!) / (r.queryLength * r.lengths[d]!);
        });
        return (
          <G key={d}>
            <SvgText x={2} y={y + 13} fontSize={12} fontWeight={i === 0 ? '700' : '400'} fill={c.text}>
              {`Document ${d + 1}`}
            </SvgText>
            <Rect x={2} y={y + 18} width={right} height={18} rx={3} fill={c.bgElevated} stroke={c.border} strokeWidth={1} />
            {parts.map((p, k) => (p ? <Rect key={k} x={2 + parts.slice(0, k).reduce((a, b) => a + b, 0) * right} y={y + 18} width={p * right} height={18} fill={colours[k % colours.length]!} fillOpacity={0.75} stroke={c.bgElevated} strokeWidth={1} /> : null))}
            <SvgText x={right + 8} y={y + 32} fontSize={13} fontWeight="700" fill={c.text}>
              {r.cosine[d]!.toFixed(3)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function TfidfLab() {
  const { c } = useTheme();
  const [f, setF] = useState({ docs: EXAMPLES[0]!.docs, query: EXAMPLES[0]!.query, scale: 'raw' as TfidfScale, dropStop: false });
  const [width, setWidth] = useState(320);
  const parsed = parseTfidf(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TfidfResult>(() => solveTfidf(parsed.values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTfidf(parsed.values));
  const r = last;
  const words = [...new Set(r.input.query)];
  const known = words.filter((w) => r.terms.includes(w));
  const colours = [c.accent, c.secondary, c.warning, c.danger, c.textMuted, c.success];
  // Search words first, then the rest.
  const order = [...known, ...r.terms.filter((t) => !known.includes(t))].map((t) => r.terms.indexOf(t));

  return (
    <Screen title="TF-IDF and cosine similarity" subtitle="How a search engine without AI decides which document fits best." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.docs === x.docs && f.query === x.query} onPress={() => setF({ ...f, ...x })} testID={`tf-example-${i}`} />
              ))}
            </Row>
            <Input label="Documents, one on each line" value={f.docs} onChangeText={(v) => setF({ ...f, docs: v })} multiline numberOfLines={5} autoCorrect={false} testID="tf-docs" />
            <Input label="Search for" value={f.query} onChangeText={(v) => setF({ ...f, query: v })} autoCorrect={false} testID="tf-query" />
            <Row wrap gap={space.xs}>
              <Chip label="tf = count" selected={f.scale === 'raw'} onPress={() => setF({ ...f, scale: 'raw' })} testID="tf-raw" />
              <Chip label="tf = 1 + log₁₀(count)" selected={f.scale === 'log'} onPress={() => setF({ ...f, scale: 'log' })} testID="tf-log" />
              <Chip label="Leave out common words" selected={f.dropStop} onPress={() => setF({ ...f, dropStop: !f.dropStop })} testID="tf-stop" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong">Cosine with the search, by word</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Cosine of each document, best first: ${r.ranking.map((d) => `document ${d + 1}, ${showTfidf(r.cosine[d]!)}`).join('; ')}.`}>
              <Bars r={r} words={words} colours={colours} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {words.map((w, i) => (
                <LegendItem key={w} color={colours[i % colours.length]!} mark={String(i + 1)} label={known.includes(w) ? `${w}, idf ${showTfidf(r.idf[r.terms.indexOf(w)]!)}` : `${w}, in no document`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="tf-line">
                {line}
              </T>
            ))}
            <T variant="smallStrong">Weight tf × idf of every word</T>
            <MonoTable
              label="TF-IDF weights"
              header={['word', 'df', 'idf', 'query', ...r.input.docs.map((_, i) => `doc ${i + 1}`)]}
              divider={3}
              rows={[...order.map((j) => [r.terms[j]!, String(r.df[j]), showTfidf(r.idf[j]!), showTfidf(r.queryWeights[j]!), ...r.weights.map((w) => showTfidf(w[j]!))]), ['length', '', '', showTfidf(r.queryLength), ...r.lengths.map(showTfidf)]]}
              testID="tf-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'w(t, d) = tf(t, d) × log₁₀(N/df(t))\ncos = q·d/(|q| |d|)'}
            </T>
            <T variant="small">A word counts for more when this document uses it often and few other documents use it at all.</T>
            <T variant="small">The cosine looks at the direction of a vector, not its length. So a long document gets no advantage just for being long.</T>
            <T variant="caption" tone="faint">
              Books and libraries differ: some use ln or log₂, divide the count by the document length, or smooth the idf as scikit-learn does. The base of the logarithm changes the weights but not the cosine when tf is the count. Only exact words match here: “tree” and “trees” are two different words.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tfidf" />
      </Stack>
    </Screen>
  );
}
