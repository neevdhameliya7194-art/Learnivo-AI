import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { dbName, dbPoint, parseDbscan, solveDbscan, type DbscanResult, type Metric } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  points: string;
  eps: string;
  minPts: string;
  metric: Metric;
}

const EXAMPLES: Example[] = [
  { label: 'Twelve points', points: '(3,7), (4,6), (5,5), (6,4), (7,3), (6,2), (7,2), (8,4), (3,3), (2,6), (3,5), (2,4)', eps: '1.9', minPts: '4', metric: 'euclidean' },
  { label: 'Points on a line', points: '1 2 3 10 11 12 20', eps: '1', minPts: '3', metric: 'euclidean' },
  { label: 'Manhattan', points: '(1,1), (1,2), (2,1), (2,2), (8,8), (8,9), (9,8), (5,5)', eps: '1.5', minPts: '3', metric: 'manhattan' },
];

/** Scatter plot: clusters coloured, core points filled, border points hollow, noise as ×; the ε region of the current point dashed. */
function Plot({ r, step, width }: { r: DbscanResult; step: number; width: number }) {
  const { c } = useTheme();
  const palette = [c.accent, c.secondary, c.warning, c.success];
  const colour = (k: number) => palette[(k - 1) % palette.length]!;
  const ev = r.events[step]!;
  const pts = r.input.points.map((p) => [p[0]!, p[1] ?? 0] as const);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const pad = Math.max(r.input.eps * 0.6, 0.5);
  const x0 = Math.min(...xs) - pad;
  const x1 = Math.max(...xs) + pad;
  const y0 = Math.min(...ys) - pad;
  const y1 = Math.max(...ys) + pad;
  const w = Math.max(240, Math.min(width, 440));
  const scale = Math.min((w - 20) / (x1 - x0), 260 / Math.max(y1 - y0, 1e-9));
  const h = Math.max(80, (y1 - y0) * scale + 20);
  const X = (v: number) => 10 + (v - x0) * scale;
  const Y = (v: number) => h - 10 - (v - y0) * scale;
  const reached = new Set(r.events.slice(0, step + 1).map((e) => e.point));
  const cur = pts[ev.point]!;
  const rad = r.input.eps * scale;
  const region =
    r.input.metric === 'manhattan' ? (
      <Polygon points={`${X(cur[0]) - rad},${Y(cur[1])} ${X(cur[0])},${Y(cur[1]) - rad} ${X(cur[0]) + rad},${Y(cur[1])} ${X(cur[0])},${Y(cur[1]) + rad}`} fill={c.accent} fillOpacity={0.12} stroke={c.text} strokeWidth={1.5} strokeDasharray="5 4" />
    ) : (
      <Circle cx={X(cur[0])} cy={Y(cur[1])} r={rad} fill={c.accent} fillOpacity={0.12} stroke={c.text} strokeWidth={1.5} strokeDasharray="5 4" />
    );
  return (
    <Svg width={w} height={h}>
      <G>
        {region}
        {pts.map((p, i) => {
          const label = ev.labels[i]!;
          const seen = reached.has(i);
          const kind = r.kinds[i]!;
          const cx = X(p[0]);
          const cy = Y(p[1]);
          let mark;
          if (!seen) mark = <Circle cx={cx} cy={cy} r={5} fill="none" stroke={c.textFaint} strokeWidth={1.5} strokeDasharray="2 2" />;
          else if (label === 0)
            mark = (
              <G>
                <Line x1={cx - 5} y1={cy - 5} x2={cx + 5} y2={cy + 5} stroke={c.danger} strokeWidth={2.5} />
                <Line x1={cx - 5} y1={cy + 5} x2={cx + 5} y2={cy - 5} stroke={c.danger} strokeWidth={2.5} />
              </G>
            );
          else if (kind === 'core') mark = <Circle cx={cx} cy={cy} r={6} fill={colour(label)} stroke={c.text} strokeWidth={1} />;
          else mark = <Circle cx={cx} cy={cy} r={5.5} fill={c.card} stroke={colour(label)} strokeWidth={3} />;
          return (
            <G key={i}>
              {i === ev.point ? <Circle cx={cx} cy={cy} r={10} fill="none" stroke={c.text} strokeWidth={2} /> : null}
              {mark}
              <SvgText x={cx + 8} y={cy - 8} fontSize={10} fontWeight="bold" fill={c.text}>
                {dbName(i)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function DbscanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [points, setPoints] = useState(e0.points);
  const [eps, setEps] = useState(e0.eps);
  const [minPts, setMinPts] = useState(e0.minPts);
  const [metric, setMetric] = useState<Metric>(e0.metric);
  const [width, setWidth] = useState(320);
  const parsed = parseDbscan(points, eps, minPts, metric);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DbscanResult>(() => solveDbscan(parseDbscan(e0.points, e0.eps, e0.minPts, e0.metric).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDbscan(parsed.values));
  const r = last;
  const s = useStepper(r.events.length, JSON.stringify(r.input));
  const ev = r.events[s.index]!;
  const kindName = { core: 'Core', border: 'Border', noise: 'Noise' } as const;

  return (
    <Screen title="DBSCAN clustering" subtitle="Density-based clustering: count each point's ε-neighbours, find the core points, grow clusters from them and leave the rest as noise." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && eps === e.eps && minPts === e.minPts && metric === e.metric}
                  onPress={() => {
                    setPoints(e.points);
                    setEps(e.eps);
                    setMinPts(e.minPts);
                    setMetric(e.metric);
                  }}
                  testID={`db-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points (x, y) or numbers on a line; named P1, P2… in order" value={points} onChangeText={setPoints} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="db-points" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="ε (radius)" value={eps} onChangeText={setEps} keyboardType="decimal-pad" testID="db-eps" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="MinPts" value={minPts} onChangeText={setMinPts} keyboardType="number-pad" testID="db-minpts" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Euclidean" selected={metric === 'euclidean'} onPress={() => setMetric('euclidean')} testID="db-euclidean" />
              <Chip label="Manhattan" selected={metric === 'manhattan'} onPress={() => setMetric('manhattan')} testID="db-manhattan" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="db-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Up to 20 points. A point counts itself as a neighbour, and a distance equal to ε is inside.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="db-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The clusters growing</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Scatter plot after step ${s.index + 1}. ${r.input.points.map((p, i) => `${dbName(i)} at ${dbPoint(p)}: ${ev.labels[i] ? `cluster ${ev.labels[i]}` : 'no cluster yet'}`).join('. ')}.`}
            >
              <Plot r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Core point (cluster colour)" />
              <LegendItem color={c.secondary} mark="○" label="Border point" />
              <LegendItem color={c.danger} mark="×" label="Noise" />
              <LegendItem color={c.textFaint} mark="◌" label="Not visited yet" />
            </Row>
            <T variant="caption" tone="muted">
              The dashed {r.input.metric === 'manhattan' ? 'diamond' : 'circle'} is the ε-neighbourhood of the point in this step.
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${ev.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every point</T>
            <MonoTable
              label="Each point, its neighbours within ε, its type and its cluster"
              header={['Point', 'At', 'Within ε', 'Count', 'Type', 'Cluster']}
              rows={r.input.points.map((p, i) => [dbName(i), dbPoint(p), r.neighbours[i]!.map(dbName).join(' '), String(r.neighbours[i]!.length), kindName[r.kinds[i]!], r.labels[i] ? `C${r.labels[i]}` : '—'])}
              testID="db-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Core point: at least MinPts points (itself included) within ε. Border point: fewer than MinPts, but within ε of a core point. Noise: neither.'}</T>
            <T variant="small">{'A cluster is every core point you can reach by hopping core to core in steps of at most ε, plus their border points. Unlike k-means, you do not choose the number of clusters, the clusters can have any shape, and outliers are left out as noise.'}</T>
            <T variant="small">{'A larger ε or a smaller MinPts merges clusters and removes noise; a smaller ε or a larger MinPts splits them and creates more noise.'}</T>
            <T variant="caption" tone="faint">
              {'Points are visited in the order typed. Core points and noise do not depend on that order, but a border point within ε of two clusters joins the one that reaches it first. Some books do not count the point itself towards MinPts: then add one to MinPts here. One ε for the whole data set, so clusters of very different densities are hard for DBSCAN.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dbscan" />
      </Stack>
    </Screen>
  );
}
