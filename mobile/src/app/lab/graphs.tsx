import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { bstHeight, bstInsertFrames, bstLayout, bstTraversal, dijkstraFrames, edgeWeight, parseGraph, parseNumberList, SAMPLE_GRAPH, SAMPLE_GRAPH_TEXT, SAMPLE_WEIGHTED, shortestPath, traversalFrames, type LabGraph } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

type Mode = 'bfs' | 'dfs' | 'dijkstra' | 'bst';
type Source = 'sample' | 'mine';
const BST_START = '50, 30, 70, 20, 40, 60, 80';

export default function GraphsLab() {
  const [mode, setMode] = useState<Mode>('bfs');
  const [source, setSource] = useState<Source>('sample');
  const [text, setText] = useState(SAMPLE_GRAPH_TEXT);
  const [error, setError] = useState<string | undefined>();
  // The last graph that parsed, so the picture stays while the student is mid-edit.
  const [mine, setMine] = useState<LabGraph>(() => parseGraph(SAMPLE_GRAPH_TEXT).graph!);
  const onEdges = (t: string) => {
    setText(t);
    const p = parseGraph(t);
    setError(p.error);
    if (p.graph) setMine(p.graph);
  };
  const graph = source === 'mine' ? mine : mode === 'dijkstra' ? SAMPLE_WEIGHTED : SAMPLE_GRAPH;
  return (
    <Screen title="Graphs and trees" subtitle="Traversals, shortest paths and binary search trees, one step at a time" back>
      <Stack gap={space.md}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'bfs', label: 'Breadth-first' },
            { value: 'dfs', label: 'Depth-first' },
            { value: 'dijkstra', label: 'Shortest path' },
            { value: 'bst', label: 'Search tree' },
          ]}
        />
        {mode === 'bst' ? null : (
          <Card>
            <Stack gap={space.sm}>
              <T variant="smallStrong">Graph</T>
              <Row wrap gap={space.xs}>
                <Chip label="Sample graph" selected={source === 'sample'} onPress={() => setSource('sample')} testID="graph-source-sample" />
                <Chip label="My graph" selected={source === 'mine'} onPress={() => setSource('mine')} testID="graph-source-mine" />
              </Row>
              {source === 'mine' ? (
                <Input
                  label="Edges (one per line or separated by commas)"
                  hint="Write each edge as A-B 4: two node names and an optional weight (1 if left out). Up to 12 nodes and 30 edges."
                  value={text}
                  onChangeText={onEdges}
                  multiline
                  autoCapitalize="characters"
                  autoCorrect={false}
                  error={error}
                  testID="graph-edges"
                />
              ) : null}
            </Stack>
          </Card>
        )}
        {mode === 'bst' ? <BstLab /> : mode === 'dijkstra' ? <DijkstraLab g={graph} /> : <TraversalLab kind={mode} g={graph} />}
      </Stack>
    </Screen>
  );
}

function useCanvasWidth() {
  const { width } = useWindowDimensions();
  return Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 2 - space.lg * 2;
}

function useStart(g: LabGraph) {
  const [start, setStart] = useState('A');
  const valid = g.nodes.some((n) => n.id === start) ? start : (g.nodes[0]?.id ?? 'A');
  return [valid, setStart] as const;
}

function useLayout(g: LabGraph) {
  const w = useCanvasWidth();
  // Typed graphs sit on a circle and weighted ones need room for weight labels: both get a taller canvas.
  const round = g.nodes.length > 0 && g !== SAMPLE_GRAPH;
  const h = round ? Math.max(240, Math.min(340, w * 0.8)) : Math.max(200, Math.min(300, w * 0.6));
  const pos = (id: string) => {
    const n = g.nodes.find((x) => x.id === id)!;
    return { x: 24 + n.x * (w - 48), y: 24 + n.y * (h - 48) };
  };
  return { w, h, pos };
}

function StartPicker({ g, start, setStart }: { g: LabGraph; start: string; setStart: (id: string) => void }) {
  return (
    <Card>
      <Stack gap={space.xs}>
        <T variant="smallStrong">Start from</T>
        <Row wrap gap={space.xs}>
          {g.nodes.map((n) => (
            <Chip key={n.id} label={n.id} selected={start === n.id} onPress={() => setStart(n.id)} testID={`graph-start-${n.id}`} />
          ))}
        </Row>
      </Stack>
    </Card>
  );
}

const graphLabel = (g: LabGraph, weighted: boolean) =>
  `Graph with nodes ${g.nodes.map((n) => n.id).join(', ')}. Edges: ${g.edges.map(([a, b]) => `${a}–${b}${weighted ? ` weight ${edgeWeight(g, a, b)}` : ''}`).join(', ')}.`;

function TraversalLab({ kind, g }: { kind: 'bfs' | 'dfs'; g: LabGraph }) {
  const { c } = useTheme();
  const [start, setStart] = useStart(g);
  const frames = useMemo(() => traversalFrames(g, start, kind), [g, start, kind]);
  const s = useStepper(frames.length, `${kind}${start}${g.edges.join(';')}`);
  const f = frames[Math.min(s.index, frames.length - 1)]!;
  const { w, h, pos } = useLayout(g);
  const isTree = (a: string, b: string) => f.treeEdges.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  const order = (id: string) => f.visited.indexOf(id);

  return (
    <>
      <StartPicker g={g} start={start} setStart={setStart} />
      <Card>
        <Stack gap={space.md}>
          <View accessible accessibilityRole="image" accessibilityLabel={graphLabel(g, false)}>
            <Svg width={w} height={h}>
              {g.edges.map(([a, b]) => {
                const p = pos(a);
                const q = pos(b);
                const tree = isTree(a, b);
                return <Line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={tree ? c.accent : c.border} strokeWidth={tree ? 4 : 2} strokeDasharray={tree ? undefined : '6 5'} />;
              })}
              {g.nodes.map((n) => {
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

function DijkstraLab({ g }: { g: LabGraph }) {
  const { c } = useTheme();
  const [start, setStart] = useStart(g);
  const frames = useMemo(() => dijkstraFrames(g, start), [g, start]);
  const s = useStepper(frames.length, `dij${start}${g.edges.join(';')}${g.weights?.join(',')}`);
  const f = frames[Math.min(s.index, frames.length - 1)]!;
  const { w, h, pos } = useLayout(g);
  const done = s.index === frames.length - 1;
  const [target, setTarget] = useState<string | null>(null);
  const path = done && target ? shortestPath(f.prev, start, target) : [];
  const onPath = (a: string, b: string) => path.some((x, i) => i > 0 && ((path[i - 1] === a && x === b) || (path[i - 1] === b && x === a)));
  const isPrev = (a: string, b: string) => f.prev[b] === a || f.prev[a] === b;
  const checking = (a: string, b: string) => !!f.checking && ((f.checking[0] === a && f.checking[1] === b) || (f.checking[0] === b && f.checking[1] === a));
  const show = (d: number | undefined) => (d === undefined || d === Infinity ? '∞' : String(Math.round(d * 100) / 100));

  return (
    <>
      <StartPicker g={g} start={start} setStart={setStart} />
      <Card>
        <Stack gap={space.md}>
          <View accessible accessibilityRole="image" accessibilityLabel={graphLabel(g, true)}>
            <Svg width={w} height={h}>
              {g.edges.map(([a, b]) => {
                const p = pos(a);
                const q = pos(b);
                const hot = checking(a, b);
                const used = path.length ? onPath(a, b) : isPrev(a, b);
                return (
                  <G key={a + b}>
                    <Line x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={hot ? c.warning : used ? c.accent : c.border} strokeWidth={hot || used ? 4 : 2} strokeDasharray={hot || used ? undefined : '6 5'} />
                  </G>
                );
              })}
              {g.edges.map(([a, b]) => {
                const p = pos(a);
                const q = pos(b);
                return (
                  <G key={`w${a}${b}`}>
                    <Circle cx={(p.x + q.x) / 2} cy={(p.y + q.y) / 2} r={10} fill={c.card} stroke={c.border} strokeWidth={1} />
                    <SvgText x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 + 4} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="middle">
                      {String(edgeWeight(g, a, b))}
                    </SvgText>
                  </G>
                );
              })}
              {g.nodes.map((n) => {
                const p = pos(n.id);
                const cur = f.current === n.id;
                const settled = f.settled.includes(n.id);
                const waiting = f.frontier.includes(n.id);
                const fill = cur ? c.warning : settled ? c.accent : waiting ? c.secondary : c.card;
                const ink = cur || settled || waiting ? c.bg : c.text;
                return (
                  <G key={n.id}>
                    <Circle cx={p.x} cy={p.y} r={21} fill={fill} stroke={c.text} strokeWidth={cur ? 3 : 1} />
                    <SvgText x={p.x} y={p.y - 1} fontSize={13} fontFamily={fonts.bodySemi} fontWeight="700" fill={ink} textAnchor="middle">
                      {n.id}
                    </SvgText>
                    <SvgText x={p.x} y={p.y + 13} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={ink} textAnchor="middle">
                      {show(f.dist[n.id])}
                    </SvgText>
                  </G>
                );
              })}
            </Svg>
          </View>
          <Row wrap gap={space.md}>
            <LegendItem color={c.warning} mark="●" label="Taking now / edge checked" />
            <LegendItem color={c.accent} mark="✓" label="Distance final" />
            <LegendItem color={c.secondary} mark="…" label="Reached, not final" />
            <T variant="small" tone="muted">
              Number under a node’s name = best distance so far; number on an edge = its weight. Solid lines = current best routes
            </T>
          </Row>
          <View testID="dijkstra-table">
            {g.nodes.map((n) => (
              <Row key={n.id} style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
                <T variant="smallStrong" style={{ width: 40 }}>
                  {n.id}
                </T>
                <T variant="small" style={{ width: 56 }}>
                  {show(f.dist[n.id])}
                </T>
                <T variant="small" tone="muted" style={{ flex: 1, textAlign: 'left' }}>
                  {f.prev[n.id] ? `via ${f.prev[n.id]}` : n.id === start ? 'start' : '—'}
                </T>
                <T variant="small" tone="muted" style={{ width: 40, textAlign: 'right' }}>
                  {f.settled.includes(n.id) ? 'final' : ''}
                </T>
              </Row>
            ))}
          </View>
          <StepControls s={s} note={f.note} />
        </Stack>
      </Card>
      {done ? (
        <Card testID="dijkstra-paths">
          <Stack gap={space.xs}>
            <T variant="h3">Shortest path to…</T>
            <Row wrap gap={space.xs}>
              {g.nodes
                .filter((n) => n.id !== start)
                .map((n) => (
                  <Chip key={n.id} label={n.id} selected={target === n.id} onPress={() => setTarget(n.id)} testID={`dijkstra-to-${n.id}`} />
                ))}
            </Row>
            {target ? (
              <T variant="smallStrong" testID="dijkstra-path">
                {path.length ? `${path.join(' → ')} (total ${show(f.dist[target])})` : `${target} cannot be reached from ${start}.`}
              </T>
            ) : null}
          </Stack>
        </Card>
      ) : null}
      <T variant="small" tone="muted">
        Dijkstra’s algorithm always takes the closest node whose distance is not final yet, then tries to improve its neighbours through it. With a binary heap it takes O((V + E) log V). It needs weights of 0 or more; a negative edge needs Bellman–Ford. Ties are broken alphabetically.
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
