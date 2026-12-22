import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { maxFlowPathText, parseMaxFlow, solveMaxFlow, type MaxFlowInput, type MaxFlowResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Classic network', edges: 'S A 16\nS B 13\nB A 4\nA C 12\nC B 9\nB D 14\nD C 7\nC T 20\nD T 4', source: 'S', sink: 'T' },
  { label: 'Undoing flow', edges: 'S A 1\nA D 1\nD T 1\nS C 1\nC D 1\nA E 1\nE F 1\nF T 1', source: 'S', sink: 'T' },
  { label: 'Two routes', edges: 'S A 10\nS B 5\nA B 15\nA T 5\nB T 10', source: 'S', sink: 'T' },
];

/** Columns by the number of hops from the source, with the sink on its own at the right. */
function layout(g: MaxFlowInput, width: number, height: number): Record<string, { x: number; y: number }> {
  const level: Record<string, number> = { [g.source]: 0 };
  const queue = [g.source];
  for (let at = queue.shift(); at !== undefined; at = queue.shift())
    for (const e of g.edges)
      if (e.from === at && level[e.to] === undefined) {
        level[e.to] = level[at]! + 1;
        if (e.to !== g.sink) queue.push(e.to);
      }
  const inner = g.nodes.filter((n) => n !== g.source && n !== g.sink);
  const last = Math.max(0, ...inner.map((n) => level[n] ?? 1)) + 1;
  const columns = Array.from({ length: last + 1 }, (_, i) => (i === 0 ? [g.source] : i === last ? [g.sink] : inner.filter((n) => (level[n] ?? 1) === i))).filter((x) => x.length);
  const out: Record<string, { x: number; y: number }> = {};
  columns.forEach((column, i) =>
    column.forEach((n, j) => {
      // A small stagger keeps long pipes from running straight through a node.
      const lean = i > 0 && i < columns.length - 1 ? (i % 2 ? -10 : 10) : 0;
      out[n] = { x: 24 + (i * (width - 48)) / Math.max(1, columns.length - 1), y: ((j + 0.5) * height) / column.length + lean };
    }),
  );
  return out;
}

function Network({ r, step, width }: { r: MaxFlowResult; step: number; width: number }) {
  const { c } = useTheme();
  const height = 260;
  const g = r.input;
  const at = layout(g, width, height);
  const now = r.steps[step]!;
  const done = step === r.steps.length - 1;
  const used = new Map(now.path?.hops.map((h) => [h.edge, h.back]) ?? []);
  const R = 15;
  const drawn = g.edges.map((e, i) => {
    const [a, b] = [at[e.from]!, at[e.to]!];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / len, (b.y - a.y) / len];
    // Every pipe bends a little to its left, so A → B and B → A stay apart.
    const bend = 16;
    const mid = { x: (a.x + b.x) / 2 + uy * bend, y: (a.y + b.y) / 2 - ux * bend };
    const towards = (p: { x: number; y: number }, d: number) => {
      const l = Math.hypot(mid.x - p.x, mid.y - p.y) || 1;
      return { x: p.x + ((mid.x - p.x) / l) * d, y: p.y + ((mid.y - p.y) / l) * d };
    };
    const p0 = towards(a, R);
    const p1 = towards(b, R + 7);
    const tip = towards(b, R + 1);
    const l = Math.hypot(tip.x - p1.x, tip.y - p1.y) || 1;
    const [nx, ny] = [(-(tip.y - p1.y) / l) * 4.5, ((tip.x - p1.x) / l) * 4.5];
    const t = 0.4;
    const label = { x: (1 - t) ** 2 * p0.x + 2 * t * (1 - t) * mid.x + t * t * p1.x, y: (1 - t) ** 2 * p0.y + 2 * t * (1 - t) * mid.y + t * t * p1.y };
    const crossing = done && r.cut.includes(i);
    const color = crossing ? c.danger : used.has(i) ? (used.get(i) ? c.warning : c.accent) : c.text;
    const strong = crossing || used.has(i);
    return { i, e, color, strong, label, d: `M ${p0.x} ${p0.y} Q ${mid.x} ${mid.y} ${p1.x} ${p1.y}`, head: `${tip.x},${tip.y} ${p1.x + nx},${p1.y + ny} ${p1.x - nx},${p1.y - ny}` };
  });
  return (
    <Svg width={width} height={height}>
      {drawn.map((q) => (
        <G key={q.i}>
          <Path d={q.d} fill="none" stroke={q.color} strokeOpacity={q.strong ? 1 : 0.45} strokeWidth={q.strong ? 3 : 1.5} strokeDasharray={used.get(q.i) ? '5 4' : undefined} />
          <Polygon points={q.head} fill={q.color} fillOpacity={q.strong ? 1 : 0.6} />
        </G>
      ))}
      {drawn.map((q) => {
        const text = `${now.flows[q.i]}/${q.e.capacity}`;
        const w = text.length * 6.4 + 6;
        return (
          <G key={q.i}>
            <Rect x={q.label.x - w / 2} y={q.label.y - 8} width={w} height={16} rx={4} fill={c.card} stroke={q.strong ? q.color : 'none'} strokeWidth={1} />
            <SvgText x={q.label.x} y={q.label.y + 4} fontSize={11} fontWeight="600" textAnchor="middle" fill={c.text}>
              {text}
            </SvgText>
          </G>
        );
      })}
      {g.nodes.map((n) => {
        const inside = done && r.sourceSide.includes(n);
        return (
          <G key={n}>
            <Circle cx={at[n]!.x} cy={at[n]!.y} r={R} fill={c.card} />
            <Circle cx={at[n]!.x} cy={at[n]!.y} r={R} fill={inside ? c.accent : c.card} fillOpacity={inside ? 0.25 : 1} stroke={inside ? c.accent : c.text} strokeWidth={2} />
            <SvgText x={at[n]!.x} y={at[n]!.y + 4} fontSize={n.length > 2 ? 10 : 12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function MaxFlowLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseMaxFlow(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MaxFlowResult>(() => solveMaxFlow(parseMaxFlow(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMaxFlow(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, r);
  const now = r.steps[s.index]!;

  return (
    <Screen title="Maximum flow: Edmonds–Karp" subtitle="How much can a network of pipes carry from source to sink?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={f.edges === x.edges && f.source === x.source && f.sink === x.sink} onPress={() => setF(x)} testID={`mxf-example-${i}`} />
              ))}
            </Row>
            <Input label="Pipes: from, to, capacity" value={f.edges} onChangeText={(edges) => setF({ ...f, edges })} multiline autoCapitalize="characters" autoCorrect={false} testID="mxf-edges" />
            <Input label="Source" value={f.source} onChangeText={(source) => setF({ ...f, source })} autoCapitalize="characters" autoCorrect={false} testID="mxf-source" />
            <Input label="Sink" value={f.sink} onChangeText={(sink) => setF({ ...f, sink })} autoCapitalize="characters" autoCorrect={false} testID="mxf-sink" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mxf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="mxf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="mxf-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The network, path by path</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network with flow over capacity on every pipe: ${r.input.edges.map((e, i) => `${e.from} to ${e.to} ${now.flows[i]} of ${e.capacity}`).join(', ')}. Total flow ${now.total}.`}
            >
              <Network r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="→" label="Path just used" />
              <LegendItem color={c.warning} mark="⇠" label="Flow taken back" />
              <LegendItem color={c.danger} mark="✂" label="Minimum cut (last step)" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Augmenting paths</T>
            {r.paths.length ? (
              r.paths.map((p, i) => (
                <T key={i} variant="small" testID="mxf-path">
                  {`${i + 1}. ${maxFlowPathText(p)}, adds ${p.bottleneck}`}
                </T>
              ))
            ) : (
              <T variant="small">There are none.</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Room left on a pipe is capacity − flow. You may also go backwards along a pipe, by as much as it carries now: that takes the flow back and sends it another way.</T>
            <T variant="small">Max-flow min-cut theorem: the largest flow equals the smallest total capacity of pipes whose removal separates the source from the sink.</T>
            <T variant="small">Ford–Fulkerson may use any path. Edmonds–Karp always takes one with the fewest pipes, which bounds the work by O(V·E²) whatever the capacities are.</T>
            <T variant="caption" tone="faint">
              Whole-number capacities, one source and one sink, up to 8 nodes and 16 pipes. When several shortest paths exist, nodes typed first are tried first; another order gives other paths but the same maximum.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="maxflow" />
      </Stack>
    </Screen>
  );
}
