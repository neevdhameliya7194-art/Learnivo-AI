import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { CUTV_EXAMPLES, cutvPieces, parseCutVertices, showCutvEdge, solveCutVertices, type CutvResult, type CutvRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Vertices on a circle with disc/low under each; tree edges solid, back edges dashed, bridges in red. */
function Graph({ r, row, width }: { r: CutvResult; row: CutvRow; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const h = Math.min(w, 300);
  const n = r.input.vertices.length;
  const rad = Math.min(w, h) / 2 - 34;
  const pos = r.input.vertices.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: w / 2 + rad * Math.cos(a), y: h / 2 + rad * Math.sin(a) };
  });
  const tree = new Set(row.tree);
  const back = new Set(row.back);
  const bridges = new Set(row.bridges);
  const cuts = new Set(row.cuts);
  const onPath = new Set(row.path);
  return (
    <Svg width={w} height={h}>
      {r.input.edges.map((e, k) => {
        const a = pos[e.u]!;
        const b = pos[e.v]!;
        const colour = bridges.has(k) ? c.danger : tree.has(k) ? c.accent : back.has(k) ? c.secondary : c.textFaint;
        const width2 = k === row.edge ? 6 : tree.has(k) || bridges.has(k) ? 4 : back.has(k) ? 2.5 : 1.5;
        return <Line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={colour} strokeWidth={width2} strokeDasharray={back.has(k) ? '6 4' : tree.has(k) || bridges.has(k) ? undefined : '2 4'} />;
      })}
      {pos.map((p, i) => {
        const d = row.disc[i];
        const l = row.low[i];
        const tone = cuts.has(i) ? c.secondary : c.accent;
        return (
          <G key={i}>
            <Circle cx={p.x} cy={p.y} r={15} fill={c.card} />
            <Circle cx={p.x} cy={p.y} r={15} fill={tone} fillOpacity={d === null ? 0.05 : cuts.has(i) ? 0.45 : 0.2} stroke={tone} strokeWidth={i === row.at ? 4 : onPath.has(i) ? 3 : 1.5} />
            <SvgText x={p.x} y={p.y + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {r.input.vertices[i]}
            </SvgText>
            <SvgText x={p.x} y={p.y + (p.y > h / 2 ? 30 : -21)} fontSize={10} textAnchor="middle" fill={c.text}>
              {d === null ? '–' : `${d}/${l}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function CutVertexLab() {
  const { c } = useTheme();
  const [edges, setEdges] = useState(CUTV_EXAMPLES[0]!.edges);
  const [start, setStart] = useState(CUTV_EXAMPLES[0]!.start);
  const [width, setWidth] = useState(320);
  const parsed = parseCutVertices(edges, start);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CutvResult>(() => solveCutVertices(parseCutVertices(CUTV_EXAMPLES[0]!.edges, 'A').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCutVertices(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const V = (i: number) => r.input.vertices[i]!;
  const base = cutvPieces(r.input);
  const cutSet = new Set(r.cuts);

  return (
    <Screen title="Cut vertices and bridges" subtitle="Find the articulation points, bridges and blocks of a graph with one depth-first search, using discovery times and low values." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CUTV_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={edges === e.edges && start === e.start}
                  onPress={() => {
                    setEdges(e.edges);
                    setStart(e.start);
                  }}
                  testID={`cv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Edges, such as A-B B-C C-A" value={edges} onChangeText={setEdges} autoCapitalize="characters" autoCorrect={false} testID="cv-edges" />
            <Input label="Start the search at" value={start} onChangeText={setStart} autoCapitalize="characters" autoCorrect={false} testID="cv-start" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }} accessible accessibilityRole="image" accessibilityLabel={`The graph after step ${row.step}. Discovery and low values: ${r.input.vertices.map((v, i) => `${v} ${row.disc[i] === null ? 'not visited' : `${row.disc[i]} and ${row.low[i]}`}`).join('; ')}.`}>
              <Graph r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Tree edge" />
              <LegendItem color={c.secondary} mark="- -" label="Back edge" />
              <LegendItem color={c.danger} mark="—" label="Bridge" />
              <LegendItem color={c.secondary} mark="●" label="Cut vertex" />
              <LegendItem color={c.text} mark="d/l" label="disc / low" />
            </Row>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
            <T variant="small" tone="muted" testID="cv-path">
              {row.path.length ? `Search path now: ${row.path.map(V).join(' → ')}` : 'This search tree is finished.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The result</T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="cv-line">
                  {line}
                </T>
              ))}
            </Stack>
            <MonoTable
              label="Every vertex"
              header={['Vertex', 'disc', 'low', 'Parent', 'Pieces if deleted']}
              rows={r.input.vertices.map((v, i) => [v + (cutSet.has(i) ? ' *' : ''), String(r.disc[i]), String(r.low[i]), r.parent[i]! < 0 ? 'root' : V(r.parent[i]!), `${cutvPieces(r.input, i)} (was ${base})`])}
              testID="cv-vertices"
            />
            <MonoTable
              label="Every edge"
              header={['Edge', 'Kind', 'Pieces if deleted']}
              rows={r.input.edges.map((_, k) => [showCutvEdge(r.input, k), r.bridges.includes(k) ? 'bridge' : r.tree.includes(k) ? 'tree' : 'back', String(cutvPieces(r.input, -1, k))])}
              testID="cv-edges-table"
            />
            <T variant="caption" tone="faint">
              {'* marks a cut vertex. Deleting a vertex also deletes its edges. The deletion counts are a brute-force check that agrees with the search.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'low(u) is the smallest discovery time reachable from u’s subtree using tree edges down and at most one back edge up.'}</T>
            <T variant="small">{'A non-root u is a cut vertex when some child v has low(v) ≥ disc(u). The root is a cut vertex only when it has two or more tree children. A tree edge u–v is a bridge when low(v) > disc(u).'}</T>
            <T variant="small">{'One DFS finds everything in O(V + E) time. An edge is a bridge exactly when it lies on no cycle, and blocks (biconnected components) meet only at cut vertices.'}</T>
            <T variant="caption" tone="faint">
              {'Simple undirected graphs only (no loops or repeated edges), up to 12 vertices and 24 edges. Neighbours are visited in name order; a different order changes disc and low but never the cut vertices, bridges or blocks.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cutvertex" />
      </Stack>
    </Screen>
  );
}
