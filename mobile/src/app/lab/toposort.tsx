import { useState } from 'react';
import { TOPO_LIMITS, dfsTopo, kahn, kosaraju, parseTopo, type TopoGraph } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'kahn' | 'dfs' | 'scc';
const EXAMPLES = [
  { label: 'Six-node DAG', text: '5->2, 5->0, 4->0, 4->1, 2->3, 3->1' },
  { label: 'Only one order', text: 'A->B, B->C, A->C, C->D' },
  { label: 'With a cycle', text: 'A->B, B->C, C->D, D->B, D->E' },
  { label: 'Two triangles', text: 'A->B, B->C, C->A, B->D, D->E, E->F, F->D' },
] as const;
const FIRST = parseTopo(EXAMPLES[0].text).graph!;

interface View {
  answer: string;
  table?: { header: string[]; rows: string[][]; label: string };
  steps: string[];
  notes: string[];
}

function view(g: TopoGraph, tab: Tab): View {
  if (tab === 'kahn') {
    const r = kahn(g);
    return {
      answer: r.cycle ? `No topological order: the graph has a cycle (${r.cycle.join(' → ')})` : `Topological order: ${r.order.join(', ')}`,
      table: { header: ['Node', ...g.nodes], rows: [['In-degree', ...g.nodes.map((n) => String(r.start[n]))]], label: 'The in-degree of every node at the start: the number of edges coming into it' },
      steps: r.steps.map((s) => {
        const left = Object.entries(s.indegree);
        return `${s.note}${left.length ? ` In-degrees now: ${left.map(([n, d]) => `${n}=${d}`).join(', ')}.` : ''}`;
      }),
      notes: r.cycle
        ? [`After ${r.order.length ? r.order.join(', ') : 'nothing'}, no node has in-degree 0. ${r.stuck.join(', ')} can never be output, so there is a cycle among them.`]
        : [r.unique ? 'No step had a choice, so this is the only topological order.' : 'Other orders are correct too: wherever several nodes had in-degree 0, any of them could go next. This lab always takes the smallest.'],
    };
  }
  if (tab === 'dfs') {
    const r = dfsTopo(g);
    return {
      answer: r.cycle ? `No topological order: the graph has a cycle (${r.cycle.join(' → ')})` : `Topological order: ${r.order!.join(', ')}`,
      table: {
        header: ['Node', ...g.nodes],
        rows: [
          ['Discovered', ...g.nodes.map((n) => String(r.times[n]!.d))],
          ['Finished', ...g.nodes.map((n) => String(r.times[n]!.f))],
        ],
        label: 'Discovery and finishing time of every node in the depth-first search',
      },
      steps: r.steps,
      notes: r.cycle
        ? ['A back edge, to a node that is still being explored, means a cycle, and a graph with a cycle has no topological order.']
        : [`Finishing order: ${r.finished.join(', ')}. Written in reverse, that is a topological order. It can differ from Kahn’s answer; both are correct.`],
    };
  }
  const r = kosaraju(g);
  return {
    answer: `${r.components.length} strongly connected component${r.components.length === 1 ? '' : 's'}: ${r.components.map((c) => `{${c.join(', ')}}`).join(', ')}`,
    steps: r.steps,
    notes: [
      r.components.length === 1
        ? 'The whole graph is one component: every node can reach every other node.'
        : r.acyclic
          ? 'Every component is a single node, so the graph has no cycle (it is a DAG).'
          : 'Inside a component every node can reach every other. Shrinking each component to one node leaves a graph with no cycle.',
    ],
  };
}

export default function TopoSortLab() {
  const [tab, setTab] = useState<Tab>('kahn');
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const parsed = parseTopo(text);
  // The last valid graph stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ g: TopoGraph; text: string }>({ g: FIRST, text: EXAMPLES[0].text });
  if (parsed.graph && last.text !== text) setLast({ g: parsed.graph, text });
  const v = view(last.g, tab);

  return (
    <Screen title="Topological sort and SCC" subtitle="Order the nodes of a directed graph so every edge points forward, find a cycle, or split the graph into strongly connected components." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Kahn’s algorithm" selected={tab === 'kahn'} onPress={() => setTab('kahn')} testID="topo-tab-kahn" />
          <Chip label="Depth-first search" selected={tab === 'dfs'} onPress={() => setTab('dfs')} testID="topo-tab-dfs" />
          <Chip label="Strong components" selected={tab === 'scc'} onPress={() => setTab('scc')} testID="topo-tab-scc" />
        </Row>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`topo-example-${i}`} />
              ))}
            </Row>
            <Input label={`Directed edges (up to ${TOPO_LIMITS.maxNodes} nodes)`} value={text} onChangeText={setText} placeholder="e.g. A->B, A->C, B->D" autoCorrect={false} autoCapitalize="characters" testID="topo-edges" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="topo-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last graph that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'A->B means an edge from A to B (for example, A must be done before B). Names are letters or numbers, up to 3 characters. A name on its own adds a node with no edges.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="topo-answer" accessibilityLiveRegion="polite">
              {v.answer}
            </T>
            {v.table ? <MonoTable header={v.table.header} rows={v.table.rows} label={v.table.label} testID="topo-table" /> : null}
            {v.steps.map((s, i) => (
              <T key={i} variant="small" testID="topo-step">
                {i + 1}. {s}
              </T>
            ))}
            {v.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="topo-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A topological order exists only for a directed graph with no cycle (a DAG). Kahn: keep taking a node with in-degree 0. DFS: write the nodes in reverse order of finishing. Both take O(V + E).</T>
            <T variant="small">Kosaraju finds strongly connected components with two searches: one for finishing times, then one on the reversed graph, starting from the node that finished last.</T>
            <T variant="caption" tone="faint">
              This lab visits nodes and neighbours in alphabetical or numerical order. A different visiting order can give a different, equally correct, topological order, but the components are always the same.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="topo" />
      </Stack>
    </Screen>
  );
}
