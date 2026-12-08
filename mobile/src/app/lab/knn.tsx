import { useState } from 'react';
import { View } from 'react-native';
import { knn, METRIC_INFO, parseK, parseKnnPoint, parseTraining, showCoord, showPoint, type KnnResult, type Metric } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Tissue strength, k = 3', rows: '7, 7, Bad\n7, 4, Bad\n3, 4, Good\n1, 4, Good', point: '3, 7', k: '3' },
  { label: 'Three classes', rows: '1, 1, A\n2, 1, A\n1, 2, A\n6, 6, B\n7, 6, B\n6, 7, B\n1, 7, C\n2, 8, C', point: '3, 5', k: '3' },
  { label: 'A tied vote', rows: '7, 7, Bad\n7, 4, Bad\n3, 4, Good\n1, 4, Good', point: '0, 0', k: '4' },
  { label: 'One feature', rows: '150 Short\n155 Short\n160 Short\n172 Tall\n178 Tall\n185 Tall', point: '168', k: '3' },
] as const;
const METRICS: Metric[] = ['euclidean', 'manhattan'];

interface Shown {
  key: string;
  point: number[];
  r: KnnResult;
}
const solve = (rowsText: string, pointText: string, kText: string, metric: Metric): { shown?: Shown; error?: string } => {
  const t = parseTraining(rowsText);
  if (!t.rows) return { error: t.error };
  const p = parseKnnPoint(pointText, t.rows[0]!.x.length);
  if (!p.point) return { error: p.error };
  const k = parseK(kText, t.rows.length);
  if (k.k === undefined) return { error: k.error };
  return { shown: { key: `${rowsText}|${pointText}|${kText}|${metric}`, point: p.point, r: knn(t.rows, p.point, k.k, metric) } };
};

export default function KnnLab() {
  const [rows, setRows] = useState<string>(EXAMPLES[0].rows);
  const [point, setPoint] = useState<string>(EXAMPLES[0].point);
  const [k, setK] = useState<string>(EXAMPLES[0].k);
  const [metric, setMetric] = useState<Metric>('euclidean');
  const now = solve(rows, point, k, metric);
  // The last valid input stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].rows, EXAMPLES[0].point, EXAMPLES[0].k, 'euclidean').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="k-nearest neighbours" subtitle="Distance from the new point to every example, the k nearest, and the majority class among them." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rows === e.rows && point === e.point && k === e.k}
                  onPress={() => {
                    setRows(e.rows);
                    setPoint(e.point);
                    setK(e.k);
                  }}
                  testID={`knn-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Training examples: numbers, then the class" value={rows} onChangeText={setRows} multiline numberOfLines={6} autoCorrect={false} autoCapitalize="none" testID="knn-rows" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="New point" value={point} onChangeText={setPoint} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="knn-point" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="k" value={k} onChangeText={setK} keyboardType="number-pad" testID="knn-k" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {METRICS.map((m) => (
                <Chip key={m} label={`${METRIC_INFO[m].name} distance`} selected={metric === m} onPress={() => setMetric(m)} testID={`knn-metric-${m}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="knn-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last input that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              One example per line, the class last. Up to 16 examples with 1 to 4 numbers each.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="knn-answer" accessibilityLiveRegion="polite">
              {showPoint(last.point)} is classed as {r.predicted}
            </T>
            <T variant="small" testID="knn-votes">
              Votes among the {r.k} nearest: {r.votes.map((v) => `${v.label} ${v.count}`).join(', ')}
            </T>
            <MonoTable
              header={['No.', 'Example', 'Class', 'Distance', 'Rank', `In the ${r.k}?`]}
              rows={r.neighbours.map((n) => [`${n.index}`, showPoint(n.x), n.label, showCoord(n.d), `${n.rank}`, n.chosen ? 'yes' : 'no'])}
              label={`Distance from the new point to each of the ${r.neighbours.length} examples, with its rank`}
              testID="knn-table"
            />
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="knn-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.neighbours.map((n) => (
              <T key={n.index} variant="small" testID="knn-step">
                {n.index}. d = {n.sum} = {showCoord(n.d)}
              </T>
            ))}
            <T variant="small" testID="knn-nearest">
              Nearest {r.k}: {r.nearest.map((n) => `example ${n.index} (${n.label}, ${showCoord(n.d)})`).join(', ')}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">kNN does no training: it keeps every example, measures the distance to each, and lets the k closest vote. A small k follows noise; a large k blurs the boundary.</T>
            <T variant="small">Features on bigger scales dominate the distance, so in practice the features are normalised first. This lab uses the numbers exactly as typed.</T>
            <T variant="caption" tone="faint">Distances are rounded to 3 decimal places. Every vote counts the same (no distance weighting). A tied vote goes to the class of the nearest tied example; your book may break ties differently.</T>
          </Stack>
        </Card>
        <PractiseLink topics="knn" />
      </Stack>
    </Screen>
  );
}
