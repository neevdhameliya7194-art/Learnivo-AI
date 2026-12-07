import { useMemo, useState } from 'react';
import { floydPath, floydWarshall, FLOYD_LIMITS, parseDirected, showDist, transitiveClosure, type DirectedGraph } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook, 5 nodes', text: '1->2 3, 1->3 8, 1->5 -4, 2->4 1, 2->5 7, 3->2 4, 4->1 2, 4->3 -5, 5->4 6' },
  { label: '4 nodes', text: 'A->B 3, A->D 7, B->A 8, B->C 2, C->A 5, C->D 1, D->A 2' },
  { label: 'Negative cycle', text: 'A->B 1, B->C -3, C->A 1' },
] as const;
const START = EXAMPLES[0].text;
// A fixed-width mark: a plain space would be collapsed in a browser.
const NB = String.fromCharCode(160);

export default function FloydLab() {
  const [text, setText] = useState<string>(START);
  const [twoWay, setTwoWay] = useState(false);
  const parsed = useMemo(() => parseDirected(text, twoWay), [text, twoWay]);
  // The last valid graph stays on screen while a mistake is being corrected.
  const [g, setG] = useState<DirectedGraph>(() => parseDirected(START).graph!);
  const key = (x: DirectedGraph) => x.edges.map((e) => `${e.from}>${e.to}:${e.w}`).join(',');
  if (parsed.graph && key(parsed.graph) !== key(g)) setG(parsed.graph);
  const r = useMemo(() => floydWarshall(g), [g]);
  const c = useMemo(() => transitiveClosure(g), [g]);
  const [fromText, setFrom] = useState('1');
  const [toText, setTo] = useState('3');
  const from = g.nodes.includes(fromText) ? fromText : g.nodes[0]!;
  const to = g.nodes.includes(toText) ? toText : g.nodes[g.nodes.length - 1]!;
  const path = floydPath(r, from, to);
  const d = r.dist[g.nodes.indexOf(from)]![g.nodes.indexOf(to)]!;
  const table = (m: number[][], changed: [number, number][]) => m.map((row, i) => [g.nodes[i]!, ...row.map((v, j) => `${showDist(v)}${changed.some(([a, b]) => a === i && b === j) ? '•' : NB}`)]);
  const header = ['', ...g.nodes.map((n) => `${n}${NB}`)];

  return (
    <Screen title="Floyd–Warshall shortest paths" subtitle="The shortest distance between every pair of nodes, one intermediate node at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`floyd-example-${i}`} />
              ))}
            </Row>
            <Input label={`Directed edges with weights, like A->B 3 (up to ${FLOYD_LIMITS.maxNodes} nodes)`} value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="characters" style={{ minHeight: 84 }} error={parsed.error} testID="floyd-edges" />
            <Row wrap gap={space.xs}>
              <Chip label="One-way edges" selected={!twoWay} onPress={() => setTwoWay(false)} testID="floyd-oneway" />
              <Chip label="Every edge runs both ways" selected={twoWay} onPress={() => setTwoWay(true)} testID="floyd-twoway" />
            </Row>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="floyd-title" accessibilityLiveRegion="polite">
              {r.negativeCycle ? 'Negative cycle: no shortest paths' : 'Shortest distance between every pair'}
            </T>
            <MonoTable header={header} rows={table(r.dist, [])} label="The final distance matrix: row is the start node, column is the end node" testID="floyd-final" />
            {r.negativeCycle ? (
              <T variant="small" tone="danger" testID="floyd-negative">
                A node has a negative distance to itself, so the graph has a cycle with a negative total weight. Going round it again always makes a path shorter, so shortest distances do not exist.
              </T>
            ) : (
              <>
                <T variant="smallStrong">Path from</T>
                <Row wrap gap={space.xs}>
                  {g.nodes.map((n) => (
                    <Chip key={n} label={n} selected={from === n} onPress={() => setFrom(n)} testID={`floyd-from-${n}`} />
                  ))}
                </Row>
                <T variant="smallStrong">to</T>
                <Row wrap gap={space.xs}>
                  {g.nodes.map((n) => (
                    <Chip key={n} label={n} selected={to === n} onPress={() => setTo(n)} testID={`floyd-to-${n}`} />
                  ))}
                </Row>
                <T variant="bodyStrong" testID="floyd-path" accessibilityLiveRegion="polite">
                  {path ? `${path.join(' → ')}: distance ${showDist(d)}` : `There is no path from ${from} to ${to}.`}
                </T>
              </>
            )}
          </Stack>
        </Card>

        {r.stages.map((s, k) => (
          <Card key={k} testID="floyd-stage">
            <Stack gap={space.xs}>
              <T variant="h3">{s.via === null ? 'D⁰: direct edges only' : `D${k}: paths may also pass through ${s.via}`}</T>
              <MonoTable header={header} rows={table(s.matrix, s.changed)} label={s.via === null ? 'The starting matrix of direct edge weights' : `The distance matrix after allowing ${s.via} as an intermediate node`} />
              {s.via === null ? (
                <T variant="small" tone="muted">
                  0 on the diagonal, the edge weight where there is an edge, ∞ otherwise.
                </T>
              ) : s.updates.length ? (
                s.updates.map((u) => (
                  <T key={u} variant="small" testID="floyd-update">
                    {u}
                  </T>
                ))
              ) : (
                <T variant="small" tone="muted">
                  Nothing gets shorter by passing through {s.via}.
                </T>
              )}
            </Stack>
          </Card>
        ))}

        <Card testID="floyd-closure">
          <Stack gap={space.sm}>
            <T variant="h3">Transitive closure (Warshall)</T>
            <T variant="small" tone="muted">
              Ignoring the weights: 1 where a path of one or more edges runs from the row node to the column node, 0 where none does.
            </T>
            <MonoTable header={header} rows={c.reach.map((row, i) => [g.nodes[i]!, ...row.map((v) => `${v ? 1 : 0}${NB}`)])} label="The transitive closure: 1 where the row node can reach the column node" testID="floyd-reach" />
            <T variant="small" testID="floyd-closure-added" accessibilityLiveRegion="polite">
              {c.added.length === 0 ? 'The closure adds nothing: every reachable pair is already an edge.' : `Added by the closure (${c.added.length}): ${c.added.join(', ')}.`}
            </T>
            <T variant="smallStrong" testID="floyd-connected">
              {c.stronglyConnected ? 'Strongly connected: every node can reach every other node.' : 'Not strongly connected: at least one node cannot reach another.'}
            </T>
            <T variant="caption" tone="faint">
              {'Same three loops as Floyd–Warshall with “or” and “and” in place of “smaller of” and “+”: T[i][j] = T[i][j] or (T[i][k] and T[k][j]). A 1 on the diagonal means the node lies on a cycle. Some books also put 1 on the whole diagonal (a path of no edges).'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Dᵏ[i][j] = the smaller of Dᵏ⁻¹[i][j] and Dᵏ⁻¹[i][k] + Dᵏ⁻¹[k][j]. Row k and column k never change in stage k.</T>
            <T variant="small">Three nested loops over the nodes: O(V³) time and O(V²) space. Negative edges are fine; a negative cycle is not.</T>
            <T variant="caption" tone="faint">
              • marks a cell that got smaller in that stage. Nodes are taken in alphabetical order; a book that numbers them differently reaches the same final matrix through different stages.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="floyd" />
      </Stack>
    </Screen>
  );
}
