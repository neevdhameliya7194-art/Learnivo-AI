import { useState } from 'react';
import { kmeans, METRIC_INFO, parsePoints, parseStarts, showCoord, showPoint, type KMeansResult, type Metric } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eight points, k = 3', points: '(2,10), (2,5), (8,4), (5,8), (7,5), (6,4), (1,2), (4,9)', starts: '1 4 7' },
  { label: 'One dimension, k = 2', points: '2 4 10 12 3 20 30 11 25', starts: '1 2' },
  { label: 'Two groups', points: '(1,1), (1.5,2), (3,4), (5,7), (3.5,5), (4.5,5), (3.5,4.5)', starts: '1 4' },
  { label: 'A tie', points: '0 10 5 6', starts: '1 2' },
] as const;
const METRICS: Metric[] = ['euclidean', 'manhattan'];

interface Shown {
  key: string;
  points: number[][];
  r: KMeansResult;
}
const solve = (pointsText: string, startsText: string, metric: Metric): { shown?: Shown; error?: string } => {
  const p = parsePoints(pointsText);
  if (!p.points) return { error: p.error };
  const s = parseStarts(startsText, p.points.length);
  if (!s.starts) return { error: s.error };
  return { shown: { key: `${pointsText}|${startsText}|${metric}`, points: p.points, r: kmeans(p.points, s.starts, metric) } };
};

export default function KMeansLab() {
  const [points, setPoints] = useState<string>(EXAMPLES[0].points);
  const [starts, setStarts] = useState<string>(EXAMPLES[0].starts);
  const [metric, setMetric] = useState<Metric>('euclidean');
  const now = solve(points, starts, metric);
  // The last valid input stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].points, EXAMPLES[0].starts, 'euclidean').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const names = Array.from({ length: r.k }, (_, j) => `C${j + 1}`);

  return (
    <Screen title="k-means clustering" subtitle="Distances to every centroid, the assignment, the new centroids, repeated until no point moves." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && starts === e.starts}
                  onPress={() => {
                    setPoints(e.points);
                    setStarts(e.starts);
                  }}
                  testID={`kmeans-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points" value={points} onChangeText={setPoints} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="kmeans-points" />
            <Input label="Starting centroids (point numbers)" value={starts} onChangeText={setStarts} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="kmeans-starts" />
            <Row wrap gap={space.xs}>
              {METRICS.map((m) => (
                <Chip key={m} label={`${METRIC_INFO[m].name} distance`} selected={metric === m} onPress={() => setMetric(m)} testID={`kmeans-metric-${m}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="kmeans-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last input that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Write 2-D points as (x, y) and 1-D points as plain numbers. Up to 12 points and 4 clusters. {METRIC_INFO[metric].formula}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="kmeans-answer" accessibilityLiveRegion="polite">
              {r.converged ? `Settled after ${r.iterations.length} ${r.iterations.length === 1 ? 'pass' : 'passes'}` : `Still moving after ${r.iterations.length} passes`}
            </T>
            {r.clusters.map((members, j) => (
              <T key={j} variant="small" testID="kmeans-cluster">
                {names[j]}: {members.length ? `points ${members.join(', ')}` : 'no points'}; centroid {showPoint(r.centroids[j]!)}
              </T>
            ))}
            <T variant="small" tone="muted" testID="kmeans-sse">
              Sum of squared distances to the centroids (SSE) = {showCoord(r.sse)}
            </T>
          </Stack>
        </Card>

        {r.iterations.map((it) => (
          <Card key={it.iteration}>
            <Stack gap={space.sm}>
              <T variant="h3">Pass {it.iteration}</T>
              <T variant="small" testID="kmeans-centroids">
                Centroids: {it.centroids.map((c, j) => `${names[j]} = ${showPoint(c)}`).join(', ')}
              </T>
              <MonoTable
                header={['Point', 'Value', ...names.map((n) => `d to ${n}`), 'Cluster']}
                rows={last.points.map((p, i) => [`${i + 1}`, showPoint(p), ...it.distances[i]!.map(showCoord), names[it.assign[i]!]!])}
                label={`Pass ${it.iteration}: distance from every point to every centroid, and the cluster chosen`}
                testID="kmeans-table"
              />
              <T variant="small" testID="kmeans-updated">
                New centroids: {it.updated.map((c, j) => `${names[j]} = ${showPoint(c)}`).join(', ')}
              </T>
              <T variant="small" tone="muted" testID="kmeans-moved">
                {it.iteration === 1 ? 'Every point joins its nearest starting centroid.' : it.moved.length ? `Changed cluster: point${it.moved.length === 1 ? '' : 's'} ${it.moved.join(', ')}.` : 'No point changed cluster, so the algorithm stops.'}
              </T>
              {it.notes.map((n) => (
                <T key={n} variant="small" tone="muted" testID="kmeans-note">
                  {n}
                </T>
              ))}
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Each pass has two steps: assign every point to its nearest centroid, then move every centroid to the mean of its points. Stop when no point changes cluster.</T>
            <T variant="small">The answer depends on the starting centroids. Different starts can settle in different clusters, so always use the ones the question gives.</T>
            <T variant="caption" tone="faint">Values are rounded to 3 decimal places. The new centroid is always the mean, even with Manhattan distance, which is how most exam questions do it. A tie goes to the lower-numbered cluster; your book may break ties differently.</T>
          </Stack>
        </Card>
        <PractiseLink topics="kmeans" />
      </Stack>
    </Screen>
  );
}
