import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Text as SvgText } from 'react-native-svg';
import { HC_LINKAGE_INFO, hcName, parseHclust, showHclust, solveHclust, type HcLinkage, type HclustResult, type Metric } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  points: string;
  linkage: HcLinkage;
  k: string;
}

const EXAMPLES: Example[] = [
  { label: 'Six points, single', points: '(1, 1), (1.5, 1.5), (5, 5), (3, 4), (4, 4), (3, 3.5)', linkage: 'single', k: '2' },
  { label: 'Same, complete', points: '(1, 1), (1.5, 1.5), (5, 5), (3, 4), (4, 4), (3, 3.5)', linkage: 'complete', k: '3' },
  { label: 'Marks on a line, average', points: '18 22 25 42 27 43 35 60', linkage: 'average', k: '3' },
];

const LINKAGES: HcLinkage[] = ['single', 'complete', 'average'];

/** Dendrogram: leaves along the bottom, each merge a bracket at its height; merges up to the step in accent. */
function Dendrogram({ r, step, width }: { r: HclustResult; step: number; width: number }) {
  const { c } = useTheme();
  const n = r.labels.length;
  const w = Math.max(240, Math.min(width, 440));
  const top = 16;
  const base = 200;
  const left = 40;
  const span = w - left - 16;
  const maxH = r.merges.at(-1)!.height || 1;
  const Y = (h: number) => base - (h / maxH) * (base - top);
  const xLeaf = new Map(r.order.map((p, i) => [p, left + (span * (i + 0.5)) / n]));
  // x of a cluster = mean of its two children's x; children's tops are their merge heights.
  const pos = new Map<string, { x: number; y: number }>();
  r.order.forEach((p) => pos.set(String(p), { x: xLeaf.get(p)!, y: base }));
  const cut = r.input.k > 1 && r.input.k <= n ? (r.cutBetween[0] + (Number.isFinite(r.cutBetween[1]) ? r.cutBetween[1] : maxH)) / 2 : null;
  return (
    <Svg width={w} height={base + 28}>
      <G>
        <Line x1={left - 6} y1={top} x2={left - 6} y2={base} stroke={c.textFaint} strokeWidth={1} />
        {[0, 0.5, 1].map((f) => (
          <SvgText key={f} x={left - 10} y={Y(maxH * f) + 4} fontSize={10} fill={c.text} textAnchor="end">
            {showHclust(maxH * f)}
          </SvgText>
        ))}
        {r.merges.map((m, i) => {
          const a = pos.get(m.left.join(','))!;
          const b = pos.get(m.right.join(','))!;
          const y = Y(m.height);
          const merged = [...m.left, ...m.right].sort((x, z) => x - z).join(',');
          pos.set(merged, { x: (a.x + b.x) / 2, y });
          const done = i <= step;
          const col = done ? c.accent : c.textFaint;
          const sw = done ? 3 : 1.5;
          const dash = done ? undefined : '4 4';
          return (
            <G key={i}>
              <Line x1={a.x} y1={a.y} x2={a.x} y2={y} stroke={col} strokeWidth={sw} strokeDasharray={dash} />
              <Line x1={b.x} y1={b.y} x2={b.x} y2={y} stroke={col} strokeWidth={sw} strokeDasharray={dash} />
              <Line x1={a.x} y1={y} x2={b.x} y2={y} stroke={col} strokeWidth={sw} strokeDasharray={dash} />
            </G>
          );
        })}
        {cut !== null ? <Line x1={left - 6} y1={Y(cut)} x2={w - 8} y2={Y(cut)} stroke={c.danger} strokeWidth={2} strokeDasharray="8 4" /> : null}
        {r.order.map((p) => (
          <SvgText key={p} x={xLeaf.get(p)!} y={base + 18} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
            {r.labels[p]!}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

export default function HclustLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [points, setPoints] = useState(e0.points);
  const [linkage, setLinkage] = useState<HcLinkage>(e0.linkage);
  const [metric, setMetric] = useState<Metric>('euclidean');
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseHclust(points, linkage, metric, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HclustResult>(() => solveHclust(parseHclust(e0.points, e0.linkage, 'euclidean', e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHclust(parsed.values));
  const r = last;
  const s = useStepper(r.merges.length, JSON.stringify(r.input));
  const m = r.merges[s.index]!;
  const before = s.index === 0 ? r.labels.map((_, i) => [i]) : r.merges[s.index - 1]!.clusters;
  const beforeMatrix = s.index === 0 ? r.start : r.merges[s.index - 1]!.matrix;

  return (
    <Screen title="Hierarchical clustering" subtitle="Agglomerative clustering step by step: merge the closest clusters, update the distance matrix, read the dendrogram and cut it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && linkage === e.linkage && k === e.k}
                  onPress={() => {
                    setPoints(e.points);
                    setLinkage(e.linkage);
                    setK(e.k);
                  }}
                  testID={`hc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points (x, y) or numbers on a line; named A, B, C… in order" value={points} onChangeText={setPoints} autoCorrect={false} testID="hc-points" />
            <Row wrap gap={space.xs}>
              {LINKAGES.map((l) => (
                <Chip key={l} label={HC_LINKAGE_INFO[l].name} selected={linkage === l} onPress={() => setLinkage(l)} testID={`hc-${l}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Euclidean" selected={metric === 'euclidean'} onPress={() => setMetric('euclidean')} testID="hc-euclidean" />
              <Chip label="Manhattan" selected={metric === 'manhattan'} onPress={() => setMetric('manhattan')} testID="hc-manhattan" />
            </Row>
            <Input label="Cut into how many clusters?" value={k} onChangeText={setK} keyboardType="number-pad" testID="hc-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="hc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Dendrogram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Dendrogram with leaves ${r.order.map((p) => r.labels[p]).join(', ')}. ${r.merges.map((x) => `${hcName(x.left)} joins ${hcName(x.right)} at ${showHclust(x.height)}`).join('. ')}.`}
            >
              <Dendrogram r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="┃" label="Merged so far" />
              <LegendItem color={c.textFaint} mark="┆" label="Later merges" />
              <LegendItem color={c.danger} mark="╍" label={`Cut into ${r.input.k}`} />
            </Row>
            <StepControls s={s} note={`Step ${m.step}: the closest pair is ${hcName(m.left)} and ${hcName(m.right)} at ${showHclust(m.height)}. ${HC_LINKAGE_INFO[r.input.linkage].name} sets the new distances.`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Distance matrix before this step</T>
            <MonoTable
              label={`Distances between the ${before.length} clusters before step ${m.step}`}
              header={['', ...before.map(hcName)]}
              rows={before.map((cl, i) => [hcName(cl), ...beforeMatrix[i]!.map((d, j) => (j === i ? '–' : showHclust(d)))])}
              testID="hc-matrix"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Start with every point alone. Repeat: merge the two closest clusters, then work out the new cluster’s distance to every other cluster by the linkage rule (MIN, MAX or average).'}</T>
            <T variant="small">{'The height of a merge is the distance at which it happened. Cutting the dendrogram between two heights gives the clusters at that level: n points cut into k clusters undoes the last k − 1 merges.'}</T>
            <T variant="small">{'Single linkage gives the same heights as a minimum spanning tree and can chain; complete linkage gives compact clusters.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 12 points in one or two dimensions. Ties are broken by taking the pair met first. Divisive clustering and Ward’s method are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hclust" />
      </Stack>
    </Screen>
  );
}
