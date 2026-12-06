import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { bstHeight, bstInsertFrames, bstLayout, bstTraversal, parseNumberList, SAMPLE_GRAPH, traversalFrames } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

type Mode = 'bfs' | 'dfs' | 'bst';
const BST_START = '50, 30, 70, 20, 40, 60, 80';

export default function GraphsLab() {
  const [mode, setMode] = useState<Mode>('bfs');
  return (
    <Screen title="Graphs and trees" subtitle="Traversals and binary search trees, one step at a time" back>
      <Stack gap={space.md}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'bfs', label: 'Breadth-first' },
            { value: 'dfs', label: 'Depth-first' },
            { value: 'bst', label: 'Search tree' },
          ]}
        />
        {mode === 'bst' ? <BstLab /> : <TraversalLab kind={mode} />}
      </Stack>
    </Screen>
  );
}

function useCanvasWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 2 - space.lg * 2;
}

function TraversalLab({ kind }: { kind: 'bfs' | 'dfs' }) {
  const { c } = useTheme();
  const [start, setStart] = useState('A');
  const frames = useMemo(() => traversalFrames(SAMPLE_GRAPH, start, kind), [start, kind]);
  const s = useStepper(frames.length, `${kind}${start}`);
  const f = frames[s.index]!;
  const w = useCanvasWidth();
  const h = Math.max(200, Math.min(300, w * 0.6));
  const pos = (id: string) => {
    const n = SAMPLE_GRAPH.nodes.find((x) => x.id === id)!;
    return { x: 24 + n.x * (w - 48), y: 24 + n.y * (h - 48) };
  };
  const isTree = (a: string, b: string) => f.treeEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const order = (id: string) => f.visited.indexOf(id);

  return (
    <>
      <Card>
        <Stack gap={space.xs}>
          <T variant="smallStrong">Start from</T>
          <Row wrap gap={space.xs}>
            {SAMPLE_GRAPH.nodes.map((n) => (
              <Chip key={n.id} label={n.id} selected={start === n.id} onPress={() => setStart(n.id)} testID={`graph-start-${n.id}`} />
            ))}
          </Row>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.md}>
          <View accessible accessibilityRole="image" accessibilityLabel={`Graph with nodes ${SAMPLE_GRAPH.nodes.map((n) => n.id).join(', ')}. Edges: ${SAMPLE_GRAPH.edges.map(([a, b]) => `${a}–${b}`).join(', ')}.`}>
            <Svg width={w} height={h}>
              {SAMPLE_GRAPH.edges.map(([a, b]) => {
                const p = pos(a);
                const q = pos(b);
                const tree = isTree(a, b);
                return <Line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={tree ? c.accent : c.border} strokeWidth={tree ? 4 : 2} strokeDasharray={tree ? undefined : '6 5'} />;
              })}
              {SAMPLE_GRAPH.nodes.map((n) => {
                const p = pos(n.id);
                const cur = f.current === n.id;
                const vis = order(n.id) >= 0;
                const waiting = f.frontier.includes(n.id);
                const fill = cur ? c.warning : vis ? c.accent : waiting ? c.secondary : c.card;
                const ink = cur || vis || waiting ? c.bg : c.text;
                return (
                  <G key={n.id}>
                    <Circle cx={p.x} cy={p.y} r={19} fill={fill} stroke={c.text} strokeWidth={cur ? 3 : 1} />
                    <SvgText x={p.x} y={p.y + 5} fontSize={15} fontFamily={fonts.bodySemi} fontWeight="700" fill={ink} textAnchor="middle">
                      {n.id}
                    </SvgText>
                    {vis ? (
                      <SvgText x={p.x + 22} y={p.y - 14} fontSize={12} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="start">
                        {`#${order(n.id) + 1}`}
                      </SvgText>
                    ) : null}
                  </G>
                );
              })}
            </Svg>
          </View>
          <Row wrap gap={space.md}>
            <LegendItem color={c.warning} mark="●" label="Visiting now" />
            <LegendItem color={c.accent} mark="#" label="Visited (with order)" />
            <LegendItem color={c.secondary} mark="…" label={kind === 'bfs' ? 'Waiting in queue' : 'Waiting on stack'} />
            <T variant="small" tone="muted">
              Solid lines = edges used to discover a node
            </T>
          </Row>
          <Stack gap={2}>
            <T variant="smallStrong" testID="graph-visited">
              Visited: {f.visited.length ? f.visited.join(' → ') : '—'}
            </T>
            <T variant="small">
              {kind === 'bfs' ? 'Queue (front first)' : 'Stack (top first)'}: {f.frontier.length ? f.frontier.join(', ') : 'empty'}
            </T>
          </Stack>
          <StepControls s={s} note={f.note} />
        </Stack>
      </Card>
      <T variant="small" tone="muted">
        {kind === 'bfs'
          ? 'Breadth-first search uses a queue and visits nodes in order of distance from the start, so it finds shortest paths in unweighted graphs. Time O(V + E).'
          : 'Depth-first search uses a stack (or recursion) and goes as deep as possible before backtracking. Useful for cycle detection and topological sort. Time O(V + E).'}{' '}
        Neighbours are taken in alphabetical order.
      </T>
    </>
  );
}

function BstLab() {
  const { c } = useTheme();
  const [text, setText] = useState(BST_START);
  const parsed = useMemo(() => parseNumberList(text), [text]);
  const [values, setValues] = useState(() => parseNumberList(BST_START).values);
  if (!parsed.error && parsed.values.join(',') !== values.join(',')) setValues(parsed.values);
  const frames = useMemo(() => bstInsertFrames(values), [values]);
  const s = useStepper(frames.length, values.join(','));
  const f = frames[s.index]!;
  const w = useCanvasWidth();
  const nodes = bstLayout(f.root);
  const depth = Math.max(1, bstHeight(f.root));
  const h = 40 + depth * 64;
  const at = (n: { x: number; depth: number }) => ({ x: 22 + n.x * (w - 44), y: 28 + n.depth * 64 });
  const byValue = new Map(nodes.map((n) => [n.value, n]));
  const done = s.index === frames.length - 1;

  return (
    <>
      <Card>
        <Input label="Insert these numbers, in order" value={text} onChangeText={setText} error={parsed.error} testID="bst-input" />
      </Card>
      <Card>
        <Stack gap={space.md}>
          <View accessible accessibilityRole="image" accessibilityLabel={f.root ? `Tree in order: ${bstTraversal(f.root, 'inorder').join(', ')}. Root ${f.root.value}.` : 'Empty tree'}>
            <Svg width={w} height={h}>
              {nodes.map((n) => {
                if (n.parent === undefined) return null;
                const p = at(byValue.get(n.parent)!);
                const q = at(n);
                const onPath = f.path.includes(n.value) && f.path.includes(n.parent);
                return <Line key={`e${n.value}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={onPath ? c.secondary : c.border} strokeWidth={onPath ? 4 : 2} />;
              })}
              {nodes.map((n) => {
                const p = at(n);
                const hl = f.highlight === n.value;
                const onPath = f.path.includes(n.value);
                return (
                  <G key={`n${n.value}`}>
                    <Circle cx={p.x} cy={p.y} r={19} fill={hl ? c.warning : onPath ? c.secondary : c.card} stroke={c.text} strokeWidth={hl ? 3 : 1} />
                    <SvgText x={p.x} y={p.y + 5} fontSize={13} fontFamily={fonts.bodySemi} fontWeight="700" fill={hl || onPath ? c.bg : c.text} textAnchor="middle">
                      {String(n.value)}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
          </View>
          <Row wrap gap={space.md}>
            <LegendItem color={c.warning} mark="●" label="Comparing / inserted" />
            <LegendItem color={c.secondary} mark="→" label="Path followed" />
          </Row>
          <StepControls s={s} note={f.note} />
        </Stack>
      </Card>
      {done && f.root ? (
        <Card testID="bst-summary">
          <Stack gap={space.xs}>
            <T variant="h3">Finished tree</T>
            <T variant="small">Height: {bstHeight(f.root)} levels</T>
            <T variant="small">In-order (always sorted): {bstTraversal(f.root, 'inorder').join(', ')}</T>
            <T variant="small">Pre-order: {bstTraversal(f.root, 'preorder').join(', ')}</T>
            <T variant="small">Post-order: {bstTraversal(f.root, 'postorder').join(', ')}</T>
            <T variant="small" tone="muted">
              Search and insert take O(height): O(log n) when balanced, O(n) if you insert an already sorted list. Try 10, 20, 30, 40.
            </T>
          </Stack>
        </Card>
      ) : null}
    </>
  );
}
