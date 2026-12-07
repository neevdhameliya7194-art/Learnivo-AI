import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { kruskal, MST_INFO, parseGraph, prim, type LabGraph, type MstAlgorithm, type MstEdge } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook, 9 nodes', text: 'A-B 4, A-H 8, B-C 8, B-H 11, C-D 7, C-F 4, C-I 2, D-E 9, D-F 14, E-F 10, F-G 2, G-H 1, G-I 6, H-I 7' },
  { label: '5 nodes', text: 'A-B 2, A-D 6, B-C 3, B-D 8, B-E 5, C-E 7, D-E 9' },
  { label: 'Not connected', text: 'A-B 1, B-C 4, A-C 3, D-E 2' },
] as const;
const START = EXAMPLES[0].text;
const same = (e: MstEdge, a: string, b: string) => (e.a === a && e.b === b) || (e.a === b && e.b === a);

export default function MstLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [text, setText] = useState<string>(START);
  const [algorithm, setAlgorithm] = useState<MstAlgorithm>('kruskal');
  const parsed = useMemo(() => parseGraph(text), [text]);
  // The last valid graph stays on screen while a mistake is being corrected.
  const [g, setG] = useState<LabGraph>(() => parseGraph(START).graph!);
  const key = (x: LabGraph) => `${x.edges.join(';')}|${x.weights?.join(',')}`;
  if (parsed.graph && key(parsed.graph) !== key(g)) setG(parsed.graph);
  const [startText, setStart] = useState('A');
  const start = g.nodes.some((n) => n.id === startText) ? startText : g.nodes[0]!.id;
  const r = useMemo(() => (algorithm === 'kruskal' ? kruskal(g) : prim(g, start)), [g, algorithm, start]);
  const s = useStepper(r.frames.length, `${key(g)}|${algorithm}|${start}`);
  const f = r.frames[Math.min(s.index, r.frames.length - 1)]!;
  const w = Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 4;
  const h = Math.max(240, Math.min(340, w * 0.8));
  const pos = (id: string) => {
    const n = g.nodes.find((x) => x.id === id)!;
    return { x: 24 + n.x * (w - 48), y: 24 + n.y * (h - 48) };
  };
  const info = MST_INFO[algorithm];

  return (
    <Screen title="Minimum spanning tree" subtitle="Kruskal and Prim on your own weighted graph, one edge at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`mst-example-${i}`} />
              ))}
            </Row>
            <Input label="Edges with weights, like A-B 4" value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="characters" style={{ minHeight: 84 }} error={parsed.error} testID="mst-edges" />
            <Segmented<MstAlgorithm>
              options={[
                { value: 'kruskal', label: 'Kruskal' },
                { value: 'prim', label: 'Prim' },
              ]}
              value={algorithm}
              onChange={setAlgorithm}
            />
            <T variant="small" tone="muted" testID="mst-rule">
              {info.rule}
            </T>
            {algorithm === 'prim' ? (
              <>
                <T variant="smallStrong">Start from</T>
                <Row wrap gap={space.xs}>
                  {g.nodes.map((n) => (
                    <Chip key={n.id} label={n.id} selected={start === n.id} onPress={() => setStart(n.id)} testID={`mst-start-${n.id}`} />
                  ))}
                </Row>
              </>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <View accessible accessibilityRole="image" accessibilityLabel={`Graph with nodes ${g.nodes.map((n) => n.id).join(', ')}. Edges taken so far: ${f.accepted.length ? f.accepted.map((e) => `${e.a}–${e.b} weight ${e.w}`).join(', ') : 'none'}.`}>
              <Svg width={w} height={h}>
                {g.edges.map(([a, b]) => {
                  const p = pos(a);
                  const q = pos(b);
                  const now = !!f.current && same(f.current, a, b);
                  const taken = f.accepted.some((e) => same(e, a, b));
                  const dropped = f.rejected.some((e) => same(e, a, b));
                  return <Line key={a + b} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={now ? c.warning : taken ? c.accent : c.border} strokeWidth={now || taken ? 4 : dropped ? 1 : 2} strokeDasharray={taken || (now && !dropped) ? undefined : dropped ? '2 6' : '6 5'} />;
                })}
                {g.edges.map(([a, b], i) => {
                  const p = pos(a);
                  const q = pos(b);
                  return (
                    <G key={`w${a}${b}`}>
                      <Circle cx={(p.x + q.x) / 2} cy={(p.y + q.y) / 2} r={10} fill={c.card} stroke={c.border} strokeWidth={1} />
                      <SvgText x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 + 4} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="middle">
                        {String(g.weights?.[i] ?? 1)}
                      </SvgText>
                    </G>
                  );
                })}
                {g.nodes.map((n) => {
                  const p = pos(n.id);
                  const inside = f.inTree.includes(n.id);
                  return (
                    <G key={n.id}>
                      <Circle cx={p.x} cy={p.y} r={18} fill={inside ? c.accent : c.card} stroke={c.text} strokeWidth={inside ? 2 : 1} />
                      <SvgText x={p.x} y={p.y + 5} fontSize={13} fontFamily={fonts.bodySemi} fontWeight="700" fill={inside ? c.bg : c.text} textAnchor="middle">
                        {n.id}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="In the tree" />
              <LegendItem color={c.warning} mark="●" label="Edge being decided" />
              <T variant="small" tone="muted">
                Dashed = not taken yet; dotted = skipped
              </T>
            </Row>
            <StepControls s={s} note={f.note} />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="mst-answer" accessibilityLiveRegion="polite">
                {r.connected ? `Minimum spanning tree weight = ${r.total}` : 'Not connected: no spanning tree'}
              </T>
              <Badge label={`${r.edges.length} edge${r.edges.length === 1 ? '' : 's'}`} />
            </Row>
            <T variant="bodyStrong" testID="mst-edges-taken">
              {r.edges.length ? `${algorithm === 'kruskal' ? 'Taken in this order' : `From ${start}, in this order`}: ${r.edges.map((e) => `${e.a}–${e.b} (${e.w})`).join(', ')}` : 'No edge taken.'}
            </T>
            {!r.connected ? (
              <T variant="small" tone="danger" testID="mst-warning">
                {algorithm === 'kruskal' ? `The parts found weigh ${r.total} in all: a minimum spanning forest.` : `Only the part that contains ${start} was built (weight ${r.total}).`}
              </T>
            ) : null}
            {r.sorted.length ? <MonoTable header={['Edge', 'Weight', 'Decision']} rows={r.sorted.map((x) => [`${x.edge.a}–${x.edge.b}`, String(x.edge.w), x.verdict === 'taken' ? 'take' : x.verdict === 'cycle' ? 'cycle, skip' : 'not needed'])} label="Every edge in sorted order with the decision made for it" testID="mst-sorted" /> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A spanning tree of V nodes has exactly V − 1 edges. Both algorithms are greedy and both give the minimum total weight.</T>
            <T variant="small">
              {MST_INFO.kruskal.name}: {MST_INFO.kruskal.time}. {MST_INFO.prim.name}: {MST_INFO.prim.time}.
            </T>
            <T variant="caption" tone="faint">
              If two edges have the same weight, more than one minimum spanning tree can exist; the total weight is still the same. Ties here are broken alphabetically. Edges are undirected.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mst" />
      </Stack>
    </Screen>
  );
}
