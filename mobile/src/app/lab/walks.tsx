import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseWalks, solveWalks, WALKS_LIMITS, type WalksResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Square and diagonal', edges: '1-2 2-3 3-4 4-1 1-3', from: '1', to: '3', k: '3' },
  { label: 'Triangle with a tail', edges: 'A-B B-C C-A C-D', from: 'A', to: 'D', k: '4' },
  { label: 'Directed', edges: '1>2 2>3 3>1 3>4 4>1', from: '1', to: '1', k: '3' },
  { label: 'K4', edges: '1-2 1-3 1-4 2-3 2-4 3-4', from: '1', to: '2', k: '2' },
];

function Graph({ r, width, walk }: { r: WalksResult; width: number; walk: string[] | undefined }) {
  const { c } = useTheme();
  const w = Math.max(240, Math.min(width, 360));
  const h = Math.min(w, 260);
  const { vertices, arcs, directed, from, to } = r.input;
  const n = vertices.length;
  const R = Math.min(w, h) / 2 - 26;
  const rad = 14;
  const pos = vertices.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: w / 2 + R * Math.cos(a), y: h / 2 + R * Math.sin(a) };
  });
  const onWalk = new Set<string>();
  if (walk) for (let i = 1; i < walk.length; i++) onWalk.add(`${vertices.indexOf(walk[i - 1]!)}>${vertices.indexOf(walk[i]!)}`);
  const drawn = arcs.filter(([i, j]) => directed || i < j);
  return (
    <Svg width={w} height={h}>
      <G>
        {drawn.map(([i, j]) => {
          const p = pos[i]!;
          const q = pos[j]!;
          const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
          const ux = (q.x - p.x) / len;
          const uy = (q.y - p.y) / len;
          // A pair of opposite arcs is drawn side by side.
          const twin = directed && arcs.some(([a, b]) => a === j && b === i);
          const ox = twin ? -uy * 4 : 0;
          const oy = twin ? ux * 4 : 0;
          const x1 = p.x + ux * rad + ox;
          const y1 = p.y + uy * rad + oy;
          const x2 = q.x - ux * (rad + 1) + ox;
          const y2 = q.y - uy * (rad + 1) + oy;
          const hot = onWalk.has(`${i}>${j}`) || (!directed && onWalk.has(`${j}>${i}`));
          const col = hot ? c.accent : c.textMuted;
          return (
            <G key={`a${i}-${j}`}>
              <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={col} strokeWidth={hot ? 3 : 1.4} />
              {directed ? <Polygon points={`${x2},${y2} ${x2 - ux * 8 - uy * 4},${y2 - uy * 8 + ux * 4} ${x2 - ux * 8 + uy * 4},${y2 - uy * 8 - ux * 4}`} fill={col} /> : null}
            </G>
          );
        })}
        {vertices.map((v, i) => {
          const col = i === from ? c.accent : i === to ? c.secondary : c.textMuted;
          return (
            <G key={`v${i}`}>
              <Circle cx={pos[i]!.x} cy={pos[i]!.y} r={rad} fill={col} fillOpacity={i === from || i === to ? 0.3 : 0.12} stroke={col} strokeWidth={i === from || i === to ? 2.5 : 1.2} />
              <SvgText x={pos[i]!.x} y={pos[i]!.y + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                {v}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function WalksLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [edges, setEdges] = useState(e0.edges);
  const [from, setFrom] = useState(e0.from);
  const [to, setTo] = useState(e0.to);
  const [k, setK] = useState(e0.k);
  const [width, setWidth] = useState(320);
  const parsed = parseWalks(edges, from, to, k);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WalksResult>(() => solveWalks(parseWalks(e0.edges, e0.from, e0.to, e0.k).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWalks(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const names = r.input.vertices;
  const more = r.count > r.listed.length ? ` (the first ${r.listed.length} of ${r.count})` : '';

  return (
    <Screen title="Walks: powers of the adjacency matrix" subtitle="Entry (i, j) of Aᵏ counts the walks of length k from i to j. Watch each power come from the one before." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={edges === ex.edges && from === ex.from && to === ex.to && k === ex.k}
                  onPress={() => {
                    setEdges(ex.edges);
                    setFrom(ex.from);
                    setTo(ex.to);
                    setK(ex.k);
                  }}
                  testID={`wk-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Edges: a-b (both ways) or arcs a>b (one way)" value={edges} onChangeText={setEdges} autoCorrect={false} autoCapitalize="characters" testID="wk-edges" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="From" value={from} onChangeText={setFrom} autoCorrect={false} autoCapitalize="characters" testID="wk-from" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="To" value={to} onChangeText={setTo} autoCorrect={false} autoCapitalize="characters" testID="wk-to" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={`Length (1–${WALKS_LIMITS.maxK})`} value={k} onChangeText={setK} keyboardType="number-pad" testID="wk-k" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.directed ? 'Directed' : 'Undirected'} graph on ${names.length} vertices with start ${names[r.input.from]} and end ${names[r.input.to]}${r.listed[0] ? `; the walk ${r.listed[0].join(' to ')} is highlighted` : ''}.`}
            >
              <Graph r={r} width={width} walk={r.listed[0]} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="Start" />
              <LegendItem color={c.secondary} mark="●" label="End" />
              <LegendItem color={c.accent} mark="—" label="First walk listed" />
            </Row>
            <StepControls s={s} note={step.note} />
            <MonoTable label={`The matrix A to the power ${step.power}`} header={[`A^${step.power}`, ...names]} rows={step.matrix.map((row, i) => [names[i]!, ...row.map(String)])} testID="wk-matrix" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The walks${more}`}</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="wk-walks">
              {r.listed.length ? r.listed.map((x) => x.join(' → ')).join('\n') : `No walk of length ${r.input.k} from ${names[r.input.from]} to ${names[r.input.to]}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Aᵏ[i][j] = number of walks of length k from i to j\nAᵏ[i][j] = Σₘ Aᵏ⁻¹[i][m] · A[m][j]\nA²[i][i] = degree of i (undirected)\ntriangles = trace(A³) / 6; directed 3-cycles = trace(A³) / 3'}
            </T>
            <T variant="small">{'A walk may repeat vertices and edges, so these counts grow fast; a path may not, and counting paths is much harder. Two vertices are joined by some walk exactly when an entry of A + A² + … + Aⁿ⁻¹ is not zero, which is how reachability can be read from matrices.'}</T>
            <T variant="caption" tone="faint">
              {'Simple graphs only: no loops and no repeated edges, up to 8 vertices. At most 12 walks are listed; the count itself comes from the matrix.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="walks" />
      </Stack>
    </Screen>
  );
}
