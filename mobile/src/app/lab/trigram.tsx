import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { TRIGRAM_EXAMPLES, fmtTrigram, parseTrigram, solveTrigram, type TrigramFields, type TrigramResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const ROW = 40;

/** Shared trigrams of every row, growing as the lists are read. */
function Bars({ r, at }: { r: TrigramResult; at: number }) {
  const { c } = useTheme();
  const { mode } = r.input;
  const step = r.steps[at]!;
  const done = at === r.steps.length - 1;
  const full = Math.max(1, r.grams.length);
  const wide = W - 64;
  return (
    <Svg width={W} height={r.rows.length * ROW + 4}>
      <G>
        {r.rows.map((q, k) => {
          const y = k * ROW + 2;
          const n = step.counts[k]!;
          const on = step.list.includes(k);
          const good = done && q.found;
          const lost = done && q.candidate && !q.found;
          const col = good ? c.accent : lost ? c.warning : c.secondary;
          return (
            <G key={k}>
              <SvgText x={4} y={y + 13} fontSize={12.5} fontWeight={on || good ? '700' : '400'} fill={c.text}>
                {`${k + 1}. ${q.text}${good ? ' ✓' : lost ? (mode === 'similar' ? ' (too different)' : ' ✕ checked') : ''}`}
              </SvgText>
              <Rect x={4} y={y + 19} width={wide} height={11} rx={5} fill={c.textMuted} fillOpacity={0.14} />
              {n ? <Rect x={4} y={y + 19} width={(wide * n) / full} height={11} rx={5} fill={col} /> : null}
              <SvgText x={W - 4} y={y + 29} fontSize={12} textAnchor="end" fill={c.text}>
                {`${n} of ${r.grams.length}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = TRIGRAM_EXAMPLES[0]!.fields;

export default function TrigramLab() {
  const { c } = useTheme();
  const [t, setT] = useState<TrigramFields>(START);
  const parsed = parseTrigram(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TrigramResult>(() => solveTrigram(parseTrigram(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTrigram(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const similar = r.input.mode === 'similar';

  return (
    <Screen title="Trigram index" subtitle="Find a name although it is spelled wrongly, or a word from its middle, without reading every row." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TRIGRAM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`tgm-example-${i}`} />
              ))}
            </Row>
            <Input label="Rows of the table" value={t.rows} onChangeText={(rows) => setT({ ...t, rows })} multiline numberOfLines={7} autoCorrect={false} testID="tgm-rows" />
            <Row wrap gap={space.xs}>
              <Chip label="Similar to" selected={t.mode === 'similar'} onPress={() => setT({ ...t, mode: 'similar' })} testID="tgm-similar" />
              <Chip label="Contains (ILIKE)" selected={t.mode === 'contains'} onPress={() => setT({ ...t, mode: 'contains' })} testID="tgm-contains" />
            </Row>
            <Input label="Search for" value={t.query} onChangeText={(query) => setT({ ...t, query })} autoCorrect={false} autoCapitalize="none" testID="tgm-query" />
            {t.mode === 'similar' ? <Input label="Threshold (0 to 1)" value={t.threshold} onChangeText={(threshold) => setT({ ...t, threshold })} keyboardType="decimal-pad" testID="tgm-threshold" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tgm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="tgm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One list for each trigram</T>
            <T variant="small" testID="tgm-grams">{r.scan ? 'The search text has no trigram.' : `The search has ${r.grams.length} trigram${r.grams.length === 1 ? '' : 's'}: ${r.grams.map((g) => g.replace(/ /g, '␣')).join('  ')}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Trigrams shared with the search so far: ${r.rows.map((q, k) => `${q.text} ${now.counts[k]}`).join(', ')}.`}>
              <Bars r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="■" label="shared so far" />
              <LegendItem color={c.accent} mark="✓" label="found" />
              <LegendItem color={c.warning} mark="✕" label="looked at, not a match" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every row</T>
            {similar ? (
              <MonoTable label="Similarity of every row" header={['row', 'trigrams', 'shared', 'similarity']} rows={r.rows.map((q) => [q.text, String(q.size), String(q.shared), q.similarity.toFixed(3)])} testID="tgm-table" />
            ) : (
              <MonoTable label="Candidates and matches" header={['row', 'candidate', 'contains it']} rows={r.rows.map((q) => [q.text, q.candidate ? 'yes' : 'no', q.found ? 'yes' : q.candidate ? 'no' : '—'])} testID="tgm-table" />
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"\"cat\" → ␣␣c  ␣ca  cat  at␣\nsimilarity = shared / all different\nSELECT * FROM students WHERE name % 'Srinivasen';\nSELECT * FROM students WHERE name ILIKE '%vasan%';"}
            </T>
            <T variant="small">{"One wrong letter spoils at most three trigrams. The others still lead to the right row."}</T>
            <T variant="small">{"An ordinary B-tree index is sorted by the first letters, so it cannot help with a wildcard at the front. A trigram index can."}</T>
            <T variant="small">{"Having every trigram does not prove that a row contains the piece: \"static friction\" has all five trigrams of \"station\". That is why candidates are read and checked."}</T>
            <T variant="small">{"Short words and short pieces give few trigrams. With fewer than three letters LIKE must read every row."}</T>
            <T variant="caption" tone="faint">
              {"The rules follow the pg_trgm extension of PostgreSQL, whose usual threshold is 0.3. Capital and small letters count as the same, as with ILIKE. Only English letters and digits are used, and the lists are kept in memory. The index takes extra space and time when rows change."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="trigram" />
      </Stack>
    </Screen>
  );
}
