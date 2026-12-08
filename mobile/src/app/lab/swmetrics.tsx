import { useState } from 'react';
import { COCOMO_MODES, cocomo, cyclomatic, parseFlowGraph, parseKloc, type CocomoMode, type CocomoResult, type CyclomaticResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const SIZES = ['32', '10', '400'] as const;
const GRAPHS = [
  { label: 'If-else inside a loop', text: '1-2, 2-3, 3-4, 3-5, 4-6, 5-6, 6-2, 2-7' },
  { label: 'Straight-line code', text: 'a-b, b-c, c-d' },
  { label: 'Switch with three cases', text: 's-a, s-b, s-c, a-e, b-e, c-e' },
  { label: 'Two nested decisions', text: '1-2, 1-3, 2-4, 2-5, 4-6, 5-6, 3-6, 6-7, 7-1, 7-8' },
] as const;
type Tool = 'cocomo' | 'flow';

export default function SoftwareMetricsLab() {
  const [tool, setTool] = useState<Tool>('cocomo');
  const [size, setSize] = useState<string>(SIZES[0]);
  const [mode, setMode] = useState<CocomoMode>('organic');
  const [graph, setGraph] = useState<string>(GRAPHS[0].text);

  const parsedSize = parseKloc(size);
  // The last valid answers stay on screen while a mistake is being corrected.
  const [lastCost, setLastCost] = useState<CocomoResult>(() => cocomo(Number(SIZES[0]), 'organic'));
  if (parsedSize.kloc !== undefined && (parsedSize.kloc !== lastCost.kloc || mode !== lastCost.mode)) setLastCost(cocomo(parsedSize.kloc, mode));
  const parsedGraph = parseFlowGraph(graph);
  const graphKey = parsedGraph.graph ? parsedGraph.graph.edges.map((e) => e.join('>')).join(',') : null;
  const [lastFlow, setLastFlow] = useState<{ key: string; r: CyclomaticResult }>(() => {
    const g = parseFlowGraph(GRAPHS[0].text).graph!;
    return { key: g.edges.map((e) => e.join('>')).join(','), r: cyclomatic(g) };
  });
  if (parsedGraph.graph && graphKey !== null && graphKey !== lastFlow.key) setLastFlow({ key: graphKey, r: cyclomatic(parsedGraph.graph) });
  const info = COCOMO_MODES.find((m) => m.id === lastCost.mode)!;
  const f = lastFlow.r;

  return (
    <Screen title="Software metrics" subtitle="Basic COCOMO effort and schedule, and the cyclomatic complexity of a flow graph." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="COCOMO estimate" selected={tool === 'cocomo'} onPress={() => setTool('cocomo')} testID="sw-tool-cocomo" />
          <Chip label="Cyclomatic complexity" selected={tool === 'flow'} onPress={() => setTool('flow')} testID="sw-tool-flow" />
        </Row>

        {tool === 'cocomo' ? (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {SIZES.map((s) => (
                    <Chip key={s} label={`${s} KLOC`} selected={size.trim() === s} onPress={() => setSize(s)} testID={`sw-size-${s}`} />
                  ))}
                </Row>
                <Input label="Size (KLOC: thousands of lines of code)" value={size} onChangeText={setSize} keyboardType="decimal-pad" testID="sw-kloc" />
                <T variant="smallStrong">Kind of project</T>
                <Row wrap gap={space.xs}>
                  {COCOMO_MODES.map((m) => (
                    <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`sw-mode-${m.id}`} />
                  ))}
                </Row>
                {parsedSize.error ? (
                  <T variant="small" tone="danger" testID="sw-error" accessibilityLiveRegion="polite">
                    {parsedSize.error} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="sw-answer" accessibilityLiveRegion="polite">
                  {String(Number(lastCost.effort.toFixed(2)))} person-months over {String(Number(lastCost.time.toFixed(2)))} months
                </T>
                <T variant="small" tone="muted" testID="sw-about">
                  {info.label}: {info.about} a = {info.a}, b = {info.b}, c = {info.c}, d = {info.d}.
                </T>
                {lastCost.lines.map((l) => (
                  <T key={l.id} variant="small" testID={`sw-line-${l.id}`}>
                    {l.text}
                  </T>
                ))}
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.sm}>
                <T variant="h3">The same size in each mode</T>
                <MonoTable header={['Mode', 'Effort (PM)', 'Time (months)', 'Staff']} rows={lastCost.compare.map((c) => [c.label, c.effort, c.time, c.people])} label="Effort, development time and average staff for this size as an organic, semi-detached and embedded project" testID="sw-compare" />
                <T variant="caption" tone="faint">
                  {'Basic COCOMO (Boehm, 1981) uses size alone. It is a rough first estimate: the intermediate model adds 15 cost drivers, and COCOMO II replaces both. Real projects vary widely around these figures.'}
                </T>
              </Stack>
            </Card>
          </>
        ) : (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {GRAPHS.map((g, i) => (
                    <Chip key={g.label} label={g.label} selected={graph === g.text} onPress={() => setGraph(g.text)} testID={`sw-graph-${i}`} />
                  ))}
                </Row>
                <Input label="Edges of the control-flow graph" value={graph} onChangeText={setGraph} multiline numberOfLines={3} autoCorrect={false} autoCapitalize="none" testID="sw-edges" />
                {parsedGraph.error ? (
                  <T variant="small" tone="danger" testID="sw-error" accessibilityLiveRegion="polite">
                    {parsedGraph.error} Showing the last answer that worked.
                  </T>
                ) : null}
                <T variant="caption" tone="faint">
                  {'Write each edge as 1-2 or A->B, separated by commas. A node is a statement or block; an edge is a possible jump from one to the next. Up to 30 nodes and 60 edges.'}
                </T>
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="sw-answer" accessibilityLiveRegion="polite">
                  Cyclomatic complexity V(G) = {f.value}
                </T>
                <T variant="small" testID="sw-counts">
                  {f.edges} edge{f.edges === 1 ? '' : 's'}, {f.nodes} nodes, {f.components} connected part{f.components === 1 ? '' : 's'}.
                </T>
                <T variant="small" testID="sw-edge-line">
                  {f.edgeLine}
                </T>
                <T variant="small" testID="sw-decision-line">
                  {f.decisionLine}
                </T>
                <T variant="small" testID="sw-region-line">
                  {f.regionLine}
                </T>
                <T variant="small" testID="sw-paths">
                  {f.pathsLine}
                </T>
                <T variant="small" tone="muted" testID="sw-risk">
                  Usual reading of the value: {f.risk}
                </T>
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.xs}>
                <T variant="smallStrong">What to remember</T>
                <T variant="small">{'Three ways to the same number for one program: V(G) = E − N + 2, the number of decision points + 1, and the number of regions of the flow graph.'}</T>
                <T variant="small">{'It is the number of independent paths, so it is also the largest number of test cases basis-path testing needs.'}</T>
                <T variant="caption" tone="faint">
                  {'A decision with a compound condition (a AND b) counts once per simple condition if the graph is drawn that way. The risk bands are McCabe’s rule of thumb, not a law.'}
                </T>
              </Stack>
            </Card>
          </>
        )}
        <PractiseLink topics="cocomo,cyclomatic" />
      </Stack>
    </Screen>
  );
}
