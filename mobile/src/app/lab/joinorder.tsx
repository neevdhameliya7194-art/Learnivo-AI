import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { JO_EXAMPLES, joinSize, parseJoinOrder, showJo, solveJoinOrder, type JoPlan, type JoResult, type JoShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Node = { x: number; y: number; label: string; leaf: boolean; kids: Node[] };

/** Lay the plan out: leaves left to right in order, each join above the middle of its two inputs. */
function layout(r: JoResult, p: JoPlan, depth: number, next: { i: number }): Node {
  if (p.k === 'leaf') return { x: next.i++, y: depth, label: r.input.relations[p.i]!.name, leaf: true, kids: [] };
  const l = layout(r, p.l, depth + 1, next);
  const rt = layout(r, p.r, depth + 1, next);
  const mask = (q: JoPlan): number => (q.k === 'leaf' ? 1 << q.i : mask(q.l) | mask(q.r));
  return { x: (l.x + rt.x) / 2, y: depth, label: showJo(joinSize(r.input.relations, mask(p))), leaf: false, kids: [l, rt] };
}

function PlanTree({ r, width }: { r: JoResult; width: number }) {
  const { c } = useTheme();
  const next = { i: 0 };
  const root = layout(r, r.best.plan, 0, next);
  const all: Node[] = [];
  const walk = (n: Node) => {
    all.push(n);
    n.kids.forEach(walk);
  };
  walk(root);
  const depth = Math.max(...all.map((n) => n.y));
  const leaves = next.i;
  const rowH = 52;
  const h = depth * rowH + 50;
  const X = (x: number) => 30 + (leaves === 1 ? 0 : (x / (leaves - 1)) * (width - 60));
  const Y = (y: number) => 22 + y * rowH;
  return (
    <Svg width={width} height={h}>
      {all.map((n, k) =>
        n.kids.map((ch, j) => <Line key={`${k}-${j}`} x1={X(n.x)} y1={Y(n.y)} x2={X(ch.x)} y2={Y(ch.y)} stroke={c.text} strokeOpacity={0.6} strokeWidth={1.5} />),
      )}
      {all.map((n, k) =>
        n.leaf ? (
          <G key={k}>
            <Rect x={X(n.x) - 24} y={Y(n.y) - 12} width={48} height={24} rx={6} fill={c.secondary} fillOpacity={0.25} stroke={c.secondary} strokeWidth={1.5} />
            <SvgText x={X(n.x)} y={Y(n.y) + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {n.label.length > 7 ? `${n.label.slice(0, 6)}…` : n.label}
            </SvgText>
          </G>
        ) : (
          <G key={k}>
            <Circle cx={X(n.x)} cy={Y(n.y)} r={13} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1.5} />
            <SvgText x={X(n.x)} y={Y(n.y) + 5} fontSize={13} fontWeight="bold" textAnchor="middle" fill={c.text}>
              ⋈
            </SvgText>
            <SvgText x={X(n.x) + 17} y={Y(n.y) - 8} fontSize={10} fill={c.text}>
              {n.label}
            </SvgText>
          </G>
        ),
      )}
    </Svg>
  );
}

export default function JoinOrderLab() {
  const { c } = useTheme();
  const e0 = JO_EXAMPLES[0];
  const [text, setText] = useState<string>(e0.text);
  const [shape, setShape] = useState<JoShape>(e0.shape);
  const [width, setWidth] = useState(320);
  const parsed = parseJoinOrder(text, shape);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JoResult>(() => solveJoinOrder(parseJoinOrder(e0.text, e0.shape).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJoinOrder(parsed.values));
  const r = last;

  return (
    <Screen
      title="Choosing a join order"
      subtitle="How a query optimiser picks the order to join several tables: estimate every intermediate result from catalogue statistics, then build the cheapest plan for each group of tables from the cheapest plans of smaller groups."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {JO_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && shape === e.shape}
                  onPress={() => {
                    setText(e.text);
                    setShape(e.shape);
                  }}
                  testID={`jo-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="One relation per line: name, tuples T(R), then attribute=V(R, attribute). Shared attribute names are joined."
              value={text}
              onChangeText={setText}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 120 }}
              testID="jo-text"
            />
            <Row wrap gap={space.xs}>
              <Chip label="Left-deep plans" selected={shape === 'left'} onPress={() => setShape('left')} testID="jo-shape-left" />
              <Chip label="Bushy plans" selected={shape === 'bushy'} onPress={() => setShape('bushy')} testID="jo-shape-bushy" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jo-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="jo-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="jo-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The best plan</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Plan tree for ${r.best.text}; each join is labelled with its estimated size.`}
            >
              <PlanTree r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Base relation" />
              <LegendItem color={c.accent} mark="⋈" label="Join, with its estimated size" />
            </Row>
            <T variant="smallStrong">Best plan for every group of relations</T>
            <MonoTable
              label="Dynamic programming table: for each subset of relations, its estimated size, the cost of its best plan and the plan"
              header={['Relations', 'Size', 'Cost', 'Best plan']}
              rows={r.table.filter((t) => t.names.length >= 2).map((t) => [t.names.join(' '), showJo(t.size), showJo(t.cost), `${t.text}${t.cross ? ' ×' : ''}`])}
              testID="jo-table"
            />
            <T variant="caption" tone="muted">
              × marks a plan that joins two groups with no shared attribute: a cross product.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'T(R ⋈ S) = T(R)·T(S) / max(V(R, a), V(S, a)) for a shared attribute a; with more relations, divide by every V value of an attribute except the smallest. The estimate depends only on which relations are joined, not on the order.'}</T>
            <T variant="small">{'Dynamic programming: the best plan for a set of relations is the cheapest way to finish it from the best plans of its parts. Left-deep plans add one relation at a time (so each step can use an index or pipeline); bushy plans may join two intermediate results.'}</T>
            <T variant="caption" tone="faint">
              {'Cost here is the total size of intermediate results, a simple textbook measure; real optimisers count disk blocks and choose a join algorithm for each step. The estimates assume uniform, independent values. System R avoids cross products unless nothing else is possible; this lab allows them and marks them.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="joinorder" />
      </Stack>
    </Screen>
  );
}
