import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import { SPANTREE_EXAMPLES, parseSpanTree, showSpanEdge, solveSpanTree, type SpanResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const neg = (x: number) => (x < 0 ? `−${-x}` : String(x));

/** Vertices on a circle; the edges of the current spanning tree are drawn bold, the rest dashed. */
function Graph({ r, tree, width }: { r: SpanResult; tree: number[] | null; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const h = Math.min(w, 300);
  const n = r.input.vertices.length;
  const rad = Math.min(w, h) / 2 - 26;
  const pos = r.input.vertices.map((_, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: w / 2 + rad * Math.cos(a), y: h / 2 + rad * Math.sin(a) };
  });
  const inTree = new Set(tree ?? []);
  // Parallel edges between the same pair bend apart so each one stays visible.
  const seen = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const e of r.input.edges) {
    const key = [Math.min(e.u, e.v), Math.max(e.u, e.v)].join('-');
    totals.set(key, (totals.get(key) ?? 0) + 1);
  }
  return (
    <Svg width={w} height={h}>
      {r.input.edges.map((e, k) => {
        const key = [Math.min(e.u, e.v), Math.max(e.u, e.v)].join('-');
        const idx = seen.get(key) ?? 0;
        seen.set(key, idx + 1);
        const total = totals.get(key)!;
        const a = pos[Math.min(e.u, e.v)]!;
        const b = pos[Math.max(e.u, e.v)]!;
        const bend = (idx - (total - 1) / 2) * 26;
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const mx = (a.x + b.x) / 2 - ((b.y - a.y) / len) * bend;
        const my = (a.y + b.y) / 2 + ((b.x - a.x) / len) * bend;
        const on = inTree.has(k);
        return <Path key={k} d={`M${a.x},${a.y} Q${mx},${my} ${b.x},${b.y}`} stroke={on ? c.accent : c.textFaint} strokeWidth={on ? 4 : 1.5} strokeDasharray={on ? undefined : '5 4'} fill="none" />;
      })}
      {pos.map((p, i) => (
        <G key={i}>
          <Circle cx={p.x} cy={p.y} r={15} fill={c.card} />
          <Circle cx={p.x} cy={p.y} r={15} fill={i === r.input.removed ? c.secondary : c.accent} fillOpacity={0.2} stroke={i === r.input.removed ? c.secondary : c.accent} strokeWidth={2} />
          <SvgText x={p.x} y={p.y + 4} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {r.input.vertices[i]}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

type Form = { edges: string; removed: string };
const fromExample = (i: number): Form => ({ edges: SPANTREE_EXAMPLES[i]!.edges, removed: SPANTREE_EXAMPLES[i]!.removed });
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseSpanTree(f.edges, f.removed);
  return p.values ? { r: solveSpanTree(p.values) } : { error: p.error };
};

export default function SpanTreeLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SpanResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(Math.max(1, r.trees.length), JSON.stringify(r.input));
  const tree = r.trees[s.index] ?? null;
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const names = r.input.vertices;
  const keep = names.filter((_, i) => i !== r.input.removed);
  const treeText = tree ? tree.map((k) => showSpanEdge(r.input, k)).join(', ') : '';
  const note = tree
    ? `Spanning tree ${s.index + 1} of ${r.count}${r.trees.length < r.count ? ` (the first ${r.trees.length} are listed)` : ''}: ${treeText}.`
    : 'No spanning tree: some vertices cannot be reached from the others.';

  return (
    <Screen title="Counting spanning trees" subtitle="Kirchhoff's matrix-tree theorem: build the Laplacian of a graph, delete one row and column, and the determinant counts every spanning tree. Step through the trees themselves to check." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SPANTREE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`st-example-${i}`} />
              ))}
            </Row>
            <Input label="Edges, such as A-B B-C (a repeated edge counts twice)" value={form.edges} onChangeText={set('edges')} multiline autoCapitalize="characters" autoCorrect={false} testID="st-edges" />
            <Input label="Delete the row and column of vertex" value={form.removed} onChangeText={set('removed')} autoCapitalize="characters" autoCorrect={false} testID="st-removed" />
            {now.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={tree ? `Graph with spanning tree ${s.index + 1} drawn bold: ${treeText}.` : 'Graph with no spanning tree.'} style={{ alignItems: 'center' }}>
              <Graph r={r} tree={tree} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="edge in this tree" />
              <LegendItem color={c.textFaint} mark="┅" label="edge left out" />
              <LegendItem color={c.secondary} mark="●" label="row and column deleted" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Laplacian L = D − A</T>
            <MonoTable label="Laplacian matrix" header={['', ...names]} rows={r.laplacian.map((row, i) => [names[i]!, ...row.map(neg)])} testID="st-laplacian" />
            <T variant="small">{`Minor without ${names[r.input.removed]} (rows and columns ${keep.join(', ')}):`}</T>
            <MonoTable label="Minor of the Laplacian" header={['', ...keep]} rows={r.minor.map((row, i) => [keep[i]!, ...row.map(neg)])} testID="st-minor" />
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`st-step-${i}`}>
                {x}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'τ(G) = any cofactor of L = D − A. Every choice of deleted vertex gives the same number.'}</T>
            <T variant="small">{"Known counts: Kₙ has nⁿ⁻² (Cayley), the cycle Cₙ has n, a tree has 1, and K(m, n) has mⁿ⁻¹·nᵐ⁻¹. A disconnected graph has none, so its cofactors are all 0."}</T>
            <T variant="small">{'A spanning tree uses all n vertices and exactly n − 1 edges with no cycle. Kruskal and Prim find the cheapest one; this theorem counts them all.'}</T>
            <T variant="caption" tone="faint">
              {'Undirected graphs only, up to 7 vertices and 21 edges. Loops are not allowed (they never lie in a spanning tree). Parallel edges are different edges, so trees that use different copies count separately. At most 300 trees are listed.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="spantree" />
      </Stack>
    </Screen>
  );
}
