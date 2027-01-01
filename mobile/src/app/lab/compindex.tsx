import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { COMP_COLS, COMP_EXAMPLES, compCond, parseComp, solveComp, type CompCol, type CompResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Fields = { index: string; where: string; order: string };
const WIDTH: Record<CompCol, number> = { city: 64, branch: 72, year: 56, marks: 64 };

/** The rows in index order: read ones are tinted, matches carry a tick. */
function Entries({ r }: { r: CompResult }) {
  const { c } = useTheme();
  const { index } = r.input;
  const cols = [...index, ...COMP_COLS.filter((k) => !index.includes(k))];
  return (
    <ScrollView horizontal tabIndex={0} accessibilityLabel="Entries in index order. Scroll sideways if it is wider than the screen.">
      <View testID="ci-entries">
        <View style={{ flexDirection: 'row', paddingLeft: 3 }}>
          <View style={{ width: 28 }} />
          {cols.map((k) => (
            <View key={k} style={{ width: WIDTH[k] }}>
              <T variant="caption" tone={index.includes(k) ? undefined : 'muted'} style={{ fontWeight: index.includes(k) ? '700' : '400' }}>
                {k}
              </T>
            </View>
          ))}
        </View>
        {r.entries.map((e, i) => {
          const color = r.match[i] ? c.accent : r.read[i] ? c.warning : 'transparent';
          return (
            <View key={i} style={{ flexDirection: 'row', borderLeftWidth: 3, borderLeftColor: color, backgroundColor: r.match[i] ? c.accentSoft : r.read[i] ? c.warningSoft : 'transparent' }}>
              <View style={{ width: 28, alignItems: 'center' }}>
                <T variant="small">{r.match[i] ? '✓' : r.read[i] ? '✕' : ''}</T>
              </View>
              {cols.map((k) => (
                <View key={k} style={{ width: WIDTH[k] }}>
                  <T variant="small" tone={index.includes(k) ? undefined : 'muted'}>
                    {e[k]}
                  </T>
                </View>
              ))}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

const pickFields = (e: Fields): Fields => ({ index: e.index, where: e.where, order: e.order });
const START = pickFields(COMP_EXAMPLES[0]!);
const USE = { find: 'finds the place in the index', filter: 'only filters entries already read', row: 'is not in the index, so each row must be fetched to check it' } as const;

export default function CompIndexLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const parsed = parseComp(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CompResult>(() => solveComp(parseComp(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveComp(parsed.values));
  const r = last;
  const { index, where, order } = r.input;

  return (
    <Screen title="Composite index" subtitle="An index on several columns works like a phone book: sorted by surname, then by first name. Which queries can use it?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {COMP_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`ci-example-${i}`} />
              ))}
            </Row>
            <Input label="Index columns, in order" value={t.index} onChangeText={(v) => setT({ ...t, index: v })} autoCapitalize="none" autoCorrect={false} testID="ci-index" />
            <Input label="WHERE, with commas for AND" value={t.where} onChangeText={(v) => setT({ ...t, where: v })} autoCapitalize="none" autoCorrect={false} testID="ci-where" />
            <Input label="ORDER BY (may be empty)" value={t.order} onChangeText={(v) => setT({ ...t, order: v })} autoCapitalize="none" autoCorrect={false} testID="ci-order" />
            <T variant="caption" tone="muted">
              The table has 16 students with the columns city, branch, year and marks.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ci-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ci-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The index, sorted by ${index.join(', then ')}`}</T>
            <Entries r={r} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="✓" label="read, and it matches" />
              <LegendItem color={c.warning} mark="✕" label="read for nothing" />
            </Row>
            <T variant="caption" tone="muted">
              Bold columns are in the index. The others are shown only to check the answer.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Column by column</T>
            {r.why.map((w, i) => (
              <T key={w} variant="small" testID={`ci-why-${i}`}>
                {`${i + 1}. ${w}`}
              </T>
            ))}
            {where.map((q, i) => (
              <View key={compCond(q)} testID={`ci-use-${i}`} style={{ borderWidth: 1, borderColor: r.uses[i] === 'find' ? c.accent : c.warning, borderRadius: radius.sm, padding: space.xs }}>
                <T variant="small">{`${compCond(q)} ${USE[r.uses[i]!]}.`}</T>
              </View>
            ))}
            {r.sorted === null ? null : <T variant="small" testID="ci-sort">{r.sorted ? `ORDER BY ${order.join(', ')}: the matching entries already come out in this order.` : `ORDER BY ${order.join(', ')}: the matching entries come out in index order, which is a different order.`}</T>}
            <T variant="small" testID="ci-fetch">{`${r.fetched} row${r.fetched === 1 ? ' is' : 's are'} fetched from the table after the checks inside the index.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Leftmost prefix: an index on (a, b, c) can find rows by a, by a and b, or by all three. It cannot find them by b or c alone.'}</T>
            <T variant="small">{'Put columns compared with = first and the column with a range after them. Whatever follows a range can only filter.'}</T>
            <T variant="small">{'The order in which you write the conditions in WHERE does not matter. The order of the columns in the index does.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: conditions joined by AND, ascending order, one index. Real databases may choose a full table scan when most rows match, and some can jump over a missing first column (skip scan). A sort that a narrow range makes unnecessary by chance is not counted.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="compindex" />
      </Stack>
    </Screen>
  );
}
