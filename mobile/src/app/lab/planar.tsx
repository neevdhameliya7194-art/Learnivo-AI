import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parsePlanar, solvePlanar, type PlanarResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cube', text: 'A-B, B-C, C-D, D-A, E-F, F-G, G-H, H-E, A-E, B-F, C-G, D-H' },
  { label: 'K5', text: '1-2, 1-3, 1-4, 1-5, 2-3, 2-4, 2-5, 3-4, 3-5, 4-5' },
  { label: 'K3,3', text: 'A-X, A-Y, A-Z, B-X, B-Y, B-Z, C-X, C-Y, C-Z' },
  { label: 'Petersen graph', text: '0-1, 1-2, 2-3, 3-4, 4-0, 0-5, 1-6, 2-7, 3-8, 4-9, 5-7, 7-9, 9-6, 6-8, 8-5' },
  { label: 'K4', text: 'A-B, A-C, A-D, B-C, B-D, C-D' },
];

const sig = (v: number) => String(Number(v.toPrecision(4)));

function Drawing({ r, width }: { r: PlanarResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 420));
  const h = w * 0.8;
  const rad = Math.min(w, h) / 2 - 28;
  const n = r.graph.vertices.length;
  const pos = r.graph.vertices.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: w / 2 + rad * Math.cos(a), y: h / 2 + rad * Math.sin(a) };
  });
  const cyc = r.cycle ?? [];
  const onCycle = (a: string, b: string) => cyc.some((x, i) => {
    const y = cyc[(i + 1) % cyc.length]!;
    return (x === a && y === b) || (x === b && y === a);
  });
  return (
    <Svg width={w} height={h}>
      <G>
        {r.graph.edges.map(([a, b]) => {
          const hot = onCycle(r.graph.vertices[a]!, r.graph.vertices[b]!);
          return <Line key={`${a}-${b}`} x1={pos[a]!.x} y1={pos[a]!.y} x2={pos[b]!.x} y2={pos[b]!.y} stroke={hot ? c.accent : c.textFaint} strokeWidth={hot ? 3.5 : 1.5} />;
        })}
        {r.graph.vertices.map((name, i) => (
          <G key={name}>
            <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={13} fill={c.card} stroke={cyc.includes(name) ? c.accent : c.secondary} strokeWidth={2} />
            <SvgText x={pos[i]!.x} y={pos[i]!.y + 4.5} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
              {name}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function PlanarLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parsePlanar(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ key: string; r: PlanarResult }>(() => ({ key: EXAMPLES[0]!.text, r: solvePlanar(parsePlanar(EXAMPLES[0]!.text).values!) }));
  if (parsed.values && text !== last.key) setLast({ key: text, r: solvePlanar(parsed.values) });
  const r = last.r;
  const verdictTone = r.verdict === 'not planar' ? c.danger : r.verdict === 'planar' ? c.success : c.secondary;

  return (
    <Screen title="Planar graphs: Euler's formula" subtitle="Count vertices, edges, components and the girth, then test the edge bounds that V − E + F = 1 + C forces on any planar drawing." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`pl-example-${i}`} />
              ))}
            </Row>
            <Input label="Edges of the graph" value={text} onChangeText={setText} multiline numberOfLines={3} autoCorrect={false} autoCapitalize="characters" testID="pl-edges" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              A simple undirected graph with up to 10 vertices. Write edges like A-B, separated by commas. A name on its own adds a vertex with no edges.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" style={{ color: verdictTone }} testID="pl-verdict">
              {r.verdict === 'unknown' ? 'Verdict: not decided by Euler’s formula' : `Verdict: ${r.verdict}`}
            </T>
            <T variant="small" testID="pl-counts">
              {`V = ${r.v}, E = ${r.e}, C = ${r.c}, girth ${r.girth === null ? '∞ (no cycle)' : r.girth}.`}
            </T>
            <T variant="small" tone="muted" testID="pl-cycle">
              {r.cycle ? `A shortest cycle: ${[...r.cycle, r.cycle[0]].join(' → ')}.` : 'No cycle: the graph is a forest.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Edge bounds</T>
            {r.tests.length ? (
              <MonoTable
                label="Each Euler bound and whether the graph meets it"
                header={['Bound', 'E', 'Holds?']}
                rows={r.tests.map((t) => [`E ≤ ${t.formula}`, String(r.e), t.holds ? 'yes' : 'NO'])}
                testID="pl-tests"
              />
            ) : (
              <T variant="small">With fewer than 3 vertices there is nothing to test.</T>
            )}
            <T variant="small" testID="pl-faces">
              {`If planar: F = E − V + C + 1 = ${r.e} − ${r.v} + ${r.c} + 1 = ${r.faces}, so the mean face has 2E ÷ F = ${sig(r.meanFace)} edges.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The graph</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.v} vertices on a circle with ${r.e} edges.${r.cycle ? ` A shortest cycle ${r.cycle.join(', ')} is highlighted.` : ''}`}
            >
              <Drawing r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label={r.girth ? `A shortest cycle (girth ${r.girth})` : 'No cycle to show'} />
              <LegendItem color={c.textFaint} mark="─" label="Other edges" />
            </Row>
            <T variant="caption" tone="faint">
              Vertices sit on a circle, so edges may cross here even when the graph is planar. This is not a planar drawing.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'V − E + F = 2        (connected)\nV − E + F = 1 + C    (C components)\nE ≤ 3V − 6           (V ≥ 3)\nE ≤ 2V − 4           (no triangles)\nE ≤ g(V − 2)/(g − 2) (girth g)'}
            </T>
            <T variant="small">{'Each face is bounded by at least g edges and each edge borders at most two faces, so gF ≤ 2E. Putting that into Euler’s formula gives the bounds. K5 breaks 3V − 6 and K3,3 breaks 2V − 4, so neither is planar.'}</T>
            <T variant="small">{'A planar graph always has a vertex of degree 5 or less, which is why every planar graph can be 6-coloured easily (and, much harder, 4-coloured).'}</T>
            <T variant="caption" tone="faint">
              {'The bounds are only necessary. Passing them does not prove a graph planar: K3,3 with one extra pendant vertex passes every bound and is still not planar. Kuratowski’s theorem (no subdivision of K5 or K3,3) settles it; this lab does not search for those.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="planar" />
      </Stack>
    </Screen>
  );
}
