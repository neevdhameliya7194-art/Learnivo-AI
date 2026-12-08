import { useState } from 'react';
import { bellmanFord, bellmanPath, distanceVector, parseDirected, showDist, FLOYD_LIMITS, type DirectedGraph } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Tab = 'bf' | 'dv';
const BF_EXAMPLES = [
  { label: 'Negative edges', text: 'S->T 6, S->Y 7, T->X 5, T->Y 8, T->Z -4, X->T -2, Y->X -3, Y->Z 9, Z->S 2, Z->X 7' },
  { label: 'Simple chain', text: 'A->B 4, A->C 5, B->C -3, C->D 2' },
  { label: 'Negative cycle', text: 'A->B 1, B->C -3, C->B 1, C->D 2' },
] as const;
const DV_EXAMPLES = [
  { label: 'Four routers', text: 'A-B 1, B-C 2, C-D 1, A-D 7' },
  { label: 'Five routers', text: 'A-B 2, A-C 5, B-C 1, B-D 4, C-E 3, D-E 1' },
] as const;

function BellmanTab() {
  const [text, setText] = useState<string>(BF_EXAMPLES[0].text);
  const [source, setSource] = useState('S');
  const parsed = parseDirected(text);
  const [last, setLast] = useState<{ g: DirectedGraph; text: string }>(() => ({ g: parseDirected(BF_EXAMPLES[0].text).graph!, text: BF_EXAMPLES[0].text }));
  if (parsed.graph && last.text !== text) setLast({ g: parsed.graph, text });
  const g = last.g;
  const src = g.nodes.includes(source) ? source : g.nodes[0]!;
  const r = bellmanFord(g, src);
  const head = ['', ...g.nodes];
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {BF_EXAMPLES.map((e, i) => (
              <Chip
                key={e.label}
                label={e.label}
                selected={text === e.text}
                onPress={() => {
                  setText(e.text);
                  setSource(i === 0 ? 'S' : 'A');
                }}
                testID={`bf-example-${i}`}
              />
            ))}
          </Row>
          <Input label={`Directed edges with weights (up to ${FLOYD_LIMITS.maxNodes} nodes)`} value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="characters" testID="bf-edges" />
          {parsed.error ? (
            <T variant="small" tone="danger" testID="bf-error" accessibilityLiveRegion="polite">
              {parsed.error} Showing the last graph that worked.
            </T>
          ) : null}
          <T variant="smallStrong">Source</T>
          <Row wrap gap={space.xs}>
            {g.nodes.map((n) => (
              <Chip key={n} label={n} selected={src === n} onPress={() => setSource(n)} testID={`bf-source-${n}`} />
            ))}
          </Row>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="bf-answer" accessibilityLiveRegion="polite">
            {r.negativeCycle ? `Negative cycle reachable from ${src}: edge ${r.negativeCycle} can still be relaxed after ${g.nodes.length - 1} passes` : `Shortest distances from ${src}: ${g.nodes.map((n, i) => `${n} ${showDist(r.dist[i]!)}`).join(', ')}`}
          </T>
          <MonoTable
            header={head}
            rows={[['start', ...r.start.map(showDist)], ...r.passes.map((p) => [`pass ${p.pass}`, ...p.dist.map(showDist)])]}
            label={`Distances from ${src} before the first pass and after each pass`}
            testID="bf-table"
          />
          {!r.negativeCycle
            ? g.nodes
                .filter((n) => n !== src)
                .map((n) => {
                  const p = bellmanPath(r, n);
                  return (
                    <T key={n} variant="small" testID="bf-path">
                      {p ? `${n}: ${p.join(' → ')}` : `${n}: not reachable from ${src}`}
                    </T>
                  );
                })
            : null}
          {r.passes.map((p) => (
            <Stack key={p.pass} gap={2}>
              <T variant="smallStrong">Pass {p.pass}</T>
              {p.updates.length ? (
                p.updates.map((u) => (
                  <T key={u} variant="small" testID="bf-update">
                    {u}
                  </T>
                ))
              ) : (
                <T variant="small" testID="bf-update">
                  Nothing changed, so the distances are final{r.stoppedEarly ? ' and the remaining passes are skipped' : ''}.
                </T>
              )}
            </Stack>
          ))}
        </Stack>
      </Card>
    </>
  );
}

function DvTab() {
  const [text, setText] = useState<string>(DV_EXAMPLES[0].text);
  const parsed = parseDirected(text, true);
  const out = parsed.graph ? distanceVector(parsed.graph) : { error: parsed.error! };
  const [last, setLast] = useState<{ r: ReturnType<typeof distanceVector>; text: string }>(() => ({ r: distanceVector(parseDirected(DV_EXAMPLES[0].text, true).graph!), text: DV_EXAMPLES[0].text }));
  if (!('error' in out) && last.text !== text) setLast({ r: out, text });
  const [router, setRouter] = useState(0);
  const r = last.r;
  if ('error' in r) return null;
  const at = Math.min(router, r.nodes.length - 1);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {DV_EXAMPLES.map((e, i) => (
              <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`dv-example-${i}`} />
            ))}
          </Row>
          <Input label="Links between routers, with costs" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="characters" testID="dv-edges" />
          {'error' in out ? (
            <T variant="small" tone="danger" testID="dv-error" accessibilityLiveRegion="polite">
              {out.error} Showing the last network that worked.
            </T>
          ) : null}
          <T variant="caption" tone="faint">
            Links work both ways. Write each once, like A-B 3.
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h3" testID="dv-answer" accessibilityLiveRegion="polite">
            {r.converged === 0 ? 'Already stable: no router learns anything new' : `Stable after ${r.converged} round${r.converged === 1 ? '' : 's'} of exchange`}
          </T>
          <T variant="smallStrong">Routing table of</T>
          <Row wrap gap={space.xs}>
            {r.nodes.map((n, i) => (
              <Chip key={n} label={n} selected={at === i} onPress={() => setRouter(i)} testID={`dv-router-${n}`} />
            ))}
          </Row>
          <MonoTable
            header={['To', ...r.rounds.map((x) => `round ${x.round}`)]}
            rows={r.nodes.map((n, j) => [n, ...r.rounds.map((x) => `${showDist(x.tables[at]![j]!)}${x.hops[at]![j] !== null && j !== at ? ` ${r.nodes[x.hops[at]![j]!]}` : ''}`)])}
            label={`Router ${r.nodes[at]}'s distance and next hop to every router after each round`}
            testID="dv-table"
          />
          <T variant="caption" tone="faint">
            Each entry is the distance, then the next hop. Round 0 is before any exchange.
          </T>
          {r.rounds.slice(1).map((x) => (
            <Stack key={x.round} gap={2}>
              <T variant="smallStrong">Round {x.round}</T>
              {x.changes.map((c) => (
                <T key={c} variant="small" testID="dv-change">
                  {c}
                </T>
              ))}
            </Stack>
          ))}
        </Stack>
      </Card>
    </>
  );
}

export default function BellmanLab() {
  const [tab, setTab] = useState<Tab>('bf');
  return (
    <Screen title="Bellman–Ford and distance vector" subtitle="Shortest paths with negative edges, negative-cycle detection, and routing tables shared between routers round by round." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Bellman–Ford" selected={tab === 'bf'} onPress={() => setTab('bf')} testID="bf-tab-bf" />
          <Chip label="Distance-vector routing" selected={tab === 'dv'} onPress={() => setTab('dv')} testID="bf-tab-dv" />
        </Row>
        {tab === 'bf' ? <BellmanTab /> : <DvTab />}
        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Bellman–Ford relaxes every edge, n − 1 times: d(v) = min(d(v), d(u) + w). It allows negative edges, takes O(VE), and if a pass n could still improve a distance there is a negative cycle.</T>
            <T variant="small">Distance vector is the same idea spread over routers: each one sends its table to its neighbours and keeps D(x, y) = min over neighbours v of c(x, v) + D(v, y).</T>
            <T variant="caption" tone="faint">
              Edges are relaxed in the order you typed them; another order can change the numbers after each pass but not the final distances. The routing tab assumes every router exchanges at the same time and links never fail, so count-to-infinity does not appear here.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bellman" />
      </Stack>
    </Screen>
  );
}
