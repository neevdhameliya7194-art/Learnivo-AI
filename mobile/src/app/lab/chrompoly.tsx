import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { cpNum, cpPolyText, parseChromPoly, solveChromPoly, type ChromPolyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '4-cycle C4', edges: 'A-B, B-C, C-D, D-A', k: '3' },
  { label: 'Triangle with a tail', edges: 'A-B, B-C, C-A, C-D', k: '3' },
  { label: 'Wheel: hub and 5-cycle', edges: 'H-1, H-2, H-3, H-4, H-5, 1-2, 2-3, 3-4, 4-5, 5-1', k: '4' },
  { label: 'Petersen graph', edges: '1-2, 2-3, 3-4, 4-5, 5-1, 1-6, 2-7, 3-8, 4-9, 5-10, 6-8, 8-10, 10-7, 7-9, 9-6', k: '3' },
  { label: 'Tree: a star', edges: 'A-B, A-C, A-D, A-E', k: '3' },
];

/** kᵖ as a coefficient list. */
const mono = (p: number) => [...new Array<number>(p).fill(0), 1];

/** k(k − 1)…(k − j + 1) written out. */
const falling = (j: number) => (j === 1 ? 'k' : j === 2 ? 'k(k − 1)' : j === 3 ? 'k(k − 1)(k − 2)' : `k(k − 1)…(k − ${j - 1})`);

function useClassColours() {
  const { c } = useTheme();
  return [c.accent, c.secondary, c.warning, c.danger, c.success];
}

/** The graph on a circle, each vertex filled with its colour class in an optimal colouring. */
function GraphView({ r, width }: { r: ChromPolyResult; width: number }) {
  const { c } = useTheme();
  const colours = useClassColours();
  const w = Math.min(width, 340);
  const h = w;
  const R = w / 2 - 30;
  const pos = r.input.graph.vertices.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / r.n;
    return r.n === 1 ? { x: w / 2, y: h / 2 } : { x: w / 2 + R * Math.cos(a), y: h / 2 + R * Math.sin(a) };
  });
  return (
    <Svg width={w} height={h}>
      <G>
        {r.input.graph.edges.map(([a, b]) => (
          <Line key={`${a}-${b}`} x1={pos[a]!.x} y1={pos[a]!.y} x2={pos[b]!.x} y2={pos[b]!.y} stroke={c.textMuted} strokeWidth={1.5} />
        ))}
        {r.input.graph.vertices.map((name, i) => {
          const col = colours[r.colour[i]! % colours.length]!;
          return (
            <G key={name}>
              <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={17} fill={c.bg} />
              <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={17} fill={col} fillOpacity={0.3} stroke={col} strokeWidth={2.5} />
              <SvgText x={pos[i]!.x} y={pos[i]!.y - 1} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {name}
              </SvgText>
              <SvgText x={pos[i]!.x} y={pos[i]!.y + 11} fontSize={9} fill={c.text} textAnchor="middle">
                {`c${r.colour[i]! + 1}`}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function ChromPolyLab() {
  const colours = useClassColours();
  const e0 = EXAMPLES[0]!;
  const [edges, setEdges] = useState(e0.edges);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseChromPoly(edges, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChromPolyResult>(() => solveChromPoly(parseChromPoly(e0.edges, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChromPoly(parsed.values));
  const r = last;
  const names = r.input.graph.vertices;
  const classes = Array.from({ length: r.chi }, (_, j) => names.filter((_, v) => r.colour[v] === j));
  const terms = r.splits.map((a, j) => (j > 0 && a > 0 ? `${a} × ${falling(j)}` : '')).filter(Boolean);

  return (
    <Screen title="Chromatic polynomial" subtitle="How many ways can a graph be properly coloured with k colours? P(G, k) from the splits into colour classes, checked against deletion–contraction rules." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={edges === e.edges && k === e.k}
                  onPress={() => {
                    setEdges(e.edges);
                    setK(e.k);
                  }}
                  testID={`cp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Edges (like A-B, B-C; a name alone is an isolated vertex)" value={edges} onChangeText={setEdges} multiline testID="cp-edges" />
            <Input label="Number of colours k" value={k} onChangeText={setK} keyboardType="number-pad" testID="cp-k" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="cp-table">
              {`P(G, 0), P(G, 1), …, P(G, 5) = ${r.table.map(cpNum).join(', ')}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">A colouring with the fewest colours</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.n} vertices and ${r.m} edges coloured with ${r.chi} colours: ${classes.map((cl, j) => `colour ${j + 1} ${cl.join(', ')}`).join('; ')}.`}
            >
              <GraphView r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {classes.map((cl, j) => (
                <LegendItem key={j} color={colours[j % colours.length]!} mark={`c${j + 1}`} label={`{${cl.join(', ')}}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the polynomial comes from</T>
            <T variant="small" testID="cp-splits">
              {`Ways to split the ${r.n} vertices into j non-empty colour classes with no edge inside a class: ${r.splits
                .map((a, j) => (j > 0 ? `a${j} = ${a}` : ''))
                .filter(Boolean)
                .join(', ')}.`}
            </T>
            <T variant="small" testID="cp-sum">
              {`Each split into j classes can be given colours in k(k − 1)…(k − j + 1) ways, so P(G, k) = ${terms.join(' + ')} = ${r.poly}.`}
            </T>
            <T variant="small" testID="cp-checks">
              {`Checks: the leading term is ${cpPolyText(mono(r.n))} (${r.n} ${r.n === 1 ? 'vertex' : 'vertices'}); the next coefficient is ${cpNum(r.coeffs[r.n - 1] ?? 0)} = −(number of edges, ${r.m}); the signs alternate; the lowest power is ${cpPolyText(mono(r.components))}, one k for each of the ${r.components} connected ${r.components === 1 ? 'piece' : 'pieces'}. The smallest k with P(G, k) > 0 is the chromatic number, ${r.chi}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{`Families to know: a tree on n vertices gives k(k − 1)^(n − 1); a cycle Cn gives (k − 1)^n + (−1)^n (k − 1); the complete graph Kn gives k(k − 1)…(k − n + 1) = ${cpPolyText([0, 2, -3, 1])} for n = 3.`}</T>
            <T variant="small">{'Deletion–contraction: for any edge e, P(G, k) = P(G − e, k) − P(G / e, k). Remove the edge, or merge its two ends, and keep going until no edges are left (kⁿ).'}</T>
            <T variant="small">{'Separate pieces multiply, and joining two graphs at one vertex gives P(G1)·P(G2)/k. A graph with a triangle has P(G, 2) = 0.'}</T>
            <T variant="caption" tone="faint">
              {'Exact for simple graphs with up to 10 vertices, found by listing every split into independent sets. The colouring shown is one of possibly many with the fewest colours.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chrompoly" />
      </Stack>
    </Screen>
  );
}
