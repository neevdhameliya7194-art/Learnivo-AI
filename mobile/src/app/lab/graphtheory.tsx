import { useState } from 'react';
import { graphProps, parseSimpleGraph, type GraphProps, type SimpleGraph } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Square with a diagonal', text: 'A-B, B-C, C-D, D-A, A-C' },
  { label: 'K5', text: '1-2, 1-3, 1-4, 1-5, 2-3, 2-4, 2-5, 3-4, 3-5, 4-5' },
  { label: 'K3,3', text: 'A-X, A-Y, A-Z, B-X, B-Y, B-Z, C-X, C-Y, C-Z' },
  { label: 'Petersen graph', text: '0-1, 1-2, 2-3, 3-4, 4-0, 0-5, 1-6, 2-7, 3-8, 4-9, 5-7, 7-9, 9-6, 6-8, 8-5' },
  { label: 'A tree', text: 'A-B, A-C, B-D, B-E' },
] as const;

interface Shown {
  key: string;
  g: SimpleGraph;
  p: GraphProps;
}
const solve = (text: string): { shown?: Shown; error?: string } => {
  const out = parseSimpleGraph(text);
  if (!out.graph) return { error: out.error };
  return { shown: { key: text, g: out.graph, p: graphProps(out.graph) } };
};

export default function GraphTheoryLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const now = solve(text);
  // The last valid graph stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].text).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { g, p } = last;
  const yesNo = (v: boolean) => (v ? 'Yes' : 'No');

  return (
    <Screen title="Graph theory" subtitle="Degrees, Euler trails, Hamiltonian cycles, bipartite graphs and the chromatic number of a small graph." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`gt-example-${i}`} />
              ))}
            </Row>
            <Input label="Edges of the graph" value={text} onChangeText={setText} multiline numberOfLines={3} autoCorrect={false} autoCapitalize="characters" testID="gt-edges" />
            {now.error ? (
              <T variant="small" tone="danger" testID="gt-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last graph that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              A simple undirected graph with up to 10 vertices. Write edges like A-B, separated by commas. A name on its own adds a vertex with no edges.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gt-answer" accessibilityLiveRegion="polite">
              {p.vertexCount} vertices, {p.edgeCount} edge{p.edgeCount === 1 ? '' : 's'}, chromatic number {p.chromatic.number}
            </T>
            <T variant="small" testID="gt-kinds">
              {p.kinds.length ? `This is ${p.kinds.join(' and ')}.` : 'Not a complete graph, a cycle, a tree or a regular graph.'}
            </T>
            <T variant="small" testID="gt-connected">
              {p.connected ? 'Connected: there is a path between every two vertices.' : `Not connected: ${p.components.length} components, ${p.components.map((c) => `{${c.join(', ')}}`).join(', ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Degrees</T>
            <MonoTable header={['Vertex', ...g.vertices]} rows={[['Degree', ...p.degrees.map(String)]]} divider={1} label="Degree of each vertex" testID="gt-degrees" />
            <T variant="small" testID="gt-handshake">
              {p.handshake}
            </T>
            <T variant="small" tone="muted" testID="gt-odd">
              {p.oddVertices.length ? `Vertices of odd degree: ${p.oddVertices.join(', ')} (always an even number of them).` : 'Every vertex has even degree.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Euler and Hamilton</T>
            <T variant="smallStrong" testID="gt-euler">
              Euler {p.euler.kind === 'circuit' ? 'circuit: yes' : p.euler.kind === 'trail' ? 'trail: yes (no circuit)' : 'trail or circuit: no'}
            </T>
            <T variant="small" testID="gt-euler-reason">
              {p.euler.reason}
            </T>
            {p.euler.walk ? (
              <T variant="small" testID="gt-euler-walk">
                One of them: {p.euler.walk.join(' → ')}
              </T>
            ) : null}
            <T variant="smallStrong" testID="gt-hamilton">
              Hamiltonian cycle: {yesNo(p.hamilton.cycle !== null).toLowerCase()}
            </T>
            <T variant="small" testID="gt-hamilton-reason">
              {p.hamilton.cycle ? `For example ${p.hamilton.cycle.join(' → ')}.` : p.hamilton.reason}
            </T>
            <T variant="caption" tone="faint">
              Euler uses every edge once; Hamilton visits every vertex once. Euler has a simple degree test; Hamilton has none, so every route is tried.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Bipartite and colouring</T>
            <T variant="smallStrong" testID="gt-bipartite">
              Bipartite: {yesNo(p.bipartite.yes).toLowerCase()}
            </T>
            <T variant="small" testID="gt-bipartite-reason">
              {p.bipartite.reason}
              {p.bipartite.parts ? ` Sides: {${p.bipartite.parts[0].join(', ')}} and {${p.bipartite.parts[1].join(', ')}}.` : ''}
              {p.bipartite.oddCycle ? ` Odd cycle: ${p.bipartite.oddCycle.join(' → ')}.` : ''}
            </T>
            <T variant="smallStrong" testID="gt-chromatic">
              Chromatic number χ = {p.chromatic.number}
            </T>
            <T variant="small" testID="gt-chromatic-reason">
              {p.chromatic.reason}
            </T>
            {p.chromatic.classes.map((cls, i) => (
              <T key={cls.join('|')} variant="small" tone="muted" testID="gt-colour">
                Colour {i + 1}: {cls.join(', ')}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Handshake lemma: the degrees add up to twice the number of edges. Euler circuit: connected and every degree even. Euler trail: exactly two odd vertices.</T>
            <T variant="small">A graph is bipartite exactly when it has no odd cycle, which is the same as needing at most 2 colours.</T>
            <T variant="caption" tone="faint">The Hamiltonian cycle and the chromatic number are found by trying every possibility, which only works because the graph is small. Other Euler trails, cycles and colourings may exist; one of each is shown.</T>
          </Stack>
        </Card>
        <PractiseLink topics="handshake" />
      </Stack>
    </Screen>
  );
}
