import { useState } from 'react';
import { naiveBayes, parseNbQuery, parseTable, PLAY_TENNIS, showSmall, type DataTable, type NbResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const FRUIT = 'Colour, Shape, Fruit\nYellow, Long, Banana\nYellow, Long, Banana\nYellow, Long, Banana\nGreen, Long, Banana\nYellow, Round, Orange\nOrange, Round, Orange\nOrange, Round, Orange\nGreen, Round, Apple\nRed, Round, Apple\nRed, Round, Apple';
const EXAMPLES = [
  { label: 'Play tennis', table: PLAY_TENNIS, query: 'Outlook = Sunny, Temperature = Cool, Humidity = High, Wind = Strong' },
  { label: 'Zero probability', table: PLAY_TENNIS, query: 'Outlook = Overcast, Wind = Strong' },
  { label: 'Three classes', table: FRUIT, query: 'Colour = Yellow, Shape = Round' },
] as const;

interface Shown {
  key: string;
  t: DataTable;
  r: NbResult;
}
const solve = (table: string, query: string, laplace: boolean): { shown?: Shown; error?: string } => {
  const p = parseTable(table);
  if (!p.table) return { error: p.error };
  const q = parseNbQuery(query, p.table);
  if (!q.query) return { error: q.error };
  return { shown: { key: `${table}|${query}|${laplace}`, t: p.table, r: naiveBayes(p.table, q.query, laplace) } };
};

export default function NaiveBayesLab() {
  const [table, setTable] = useState<string>(EXAMPLES[0].table);
  const [query, setQuery] = useState<string>(EXAMPLES[0].query);
  const [laplace, setLaplace] = useState(false);
  const now = solve(table, query, laplace);
  // The last valid input stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].table, EXAMPLES[0].query, false).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { t, r } = last;

  return (
    <Screen title="Naive Bayes classifier" subtitle="Prior of every class times the probability of each attribute value given that class; the largest product wins." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={table === e.table && query === e.query}
                  onPress={() => {
                    setTable(e.table);
                    setQuery(e.query);
                  }}
                  testID={`bayes-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Table: column names, then one row per line" value={table} onChangeText={setTable} multiline numberOfLines={8} autoCorrect={false} autoCapitalize="none" testID="bayes-table" />
            <Input label="Example to classify" value={query} onChangeText={setQuery} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="bayes-query" />
            <Row wrap gap={space.xs}>
              <Chip label="No smoothing" selected={!laplace} onPress={() => setLaplace(false)} testID="bayes-plain" />
              <Chip label="Laplace (add 1)" selected={laplace} onPress={() => setLaplace(true)} testID="bayes-laplace" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="bayes-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last input that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              The last column is the class. Write the example as attribute = value with commas between; attributes you leave out are ignored.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bayes-answer" accessibilityLiveRegion="polite">
              {r.classes.every((c) => c.score === 0) ? 'No decision: every product is 0' : `${t.target} = ${r.predicted}${r.tie ? ' (tie)' : ''}`}
            </T>
            <MonoTable
              header={['Class', 'Rows', 'Prior', 'Product', 'Share']}
              rows={r.classes.map((c) => [c.name, `${c.count}`, `${c.count}/${r.rows}`, showSmall(c.score), `${(c.probability * 100).toFixed(1)}%`])}
              label={`Score of each ${t.target} class`}
              testID="bayes-scores"
            />
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="bayes-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        {r.classes.map((c) => (
          <Card key={c.name}>
            <Stack gap={space.sm}>
              <T variant="h3">
                {t.target} = {c.name}
              </T>
              <T variant="small">
                P({c.name}) = {c.count}/{r.rows} = {showSmall(c.prior)}
              </T>
              {c.factors.map((f) => (
                <T key={f.attribute} variant="small" testID="bayes-factor">
                  P({f.attribute} = {f.value} | {c.name}) = {f.fraction} = {showSmall(f.p)}
                </T>
              ))}
              <T variant="small" testID="bayes-working">
                {c.working}
              </T>
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Naive Bayes assumes the attributes are independent given the class, so the probabilities simply multiply. Compare the products; you do not need to divide by P(example) to pick the winner.</T>
            <T variant="small">One zero factor makes the whole product 0. Laplace smoothing adds 1 to every count and the number of different values to the denominator, so nothing is ever exactly 0.</T>
            <T variant="caption" tone="faint">Products are shown to 3 significant figures. The share column is each product divided by their sum. This lab handles categories only; numeric attributes need ranges or a Gaussian model.</T>
          </Stack>
        </Card>
        <PractiseLink topics="bayes" />
      </Stack>
    </Screen>
  );
}
