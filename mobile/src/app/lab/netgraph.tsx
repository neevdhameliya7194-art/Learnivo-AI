import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { fmtNetEntry, parseNetGraph, solveNetGraph, type NetGraphResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { nodes: string; branches: string; tree: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Bridge: 4 nodes, 6 branches', f: { nodes: '4', branches: '1-2 2-3 3-4 1-3 2-4 1-4', tree: '1 2 3' } },
  { label: 'Same graph, star tree', f: { nodes: '4', branches: '1-2 2-3 3-4 1-3 2-4 1-4', tree: '1 4 6' } },
  { label: 'Two meshes', f: { nodes: '4', branches: '1-2 2-3 3-4 4-1 2-4', tree: '' } },
  { label: 'Parallel branches', f: { nodes: '3', branches: '1-2 1-2 2-3 3-1 3-1', tree: '' } },
];

const SIZE = 260;

/** Nodes on a circle; twigs solid, links dashed; the chosen loop or cut-set drawn heavy with arrows. */
function GraphDiagram({ r, sel, width }: { r: NetGraphResult; sel: number[]; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const n = r.input.nodes;
  const cx = w / 2;
  const cy = SIZE / 2;
  const R = SIZE / 2 - 30;
  const pos = (k: number) => {
    const a = -Math.PI / 2 + (2 * Math.PI * (k - 1)) / n;
    return { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) };
  };
  // Parallel branches between the same pair bow out by different amounts.
  const seen = new Map<string, number>();
  const twigs = new Set(r.twigs);
  return (
    <Svg width={w} height={SIZE}>
      {r.input.branches.map((br) => {
        const key = `${Math.min(br.from, br.to)}-${Math.max(br.from, br.to)}`;
        const k = seen.get(key) ?? 0;
        seen.set(key, k + 1);
        const p = pos(br.from);
        const q = pos(br.to);
        const mx = (p.x + q.x) / 2;
        const my = (p.y + q.y) / 2;
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        // Normal of the pair in a fixed orientation, so parallel branches spread to both sides.
        const lo = pos(Math.min(br.from, br.to));
        const hi = pos(Math.max(br.from, br.to));
        const nx = -(hi.y - lo.y) / len;
        const ny = (hi.x - lo.x) / len;
        const bow = (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 30;
        const ctrl = { x: mx + nx * bow * 2, y: my + ny * bow * 2 };
        const mid = { x: mx + nx * bow, y: my + ny * bow };
        // Arrowhead at the midpoint, pointing from → to along the curve's tangent there.
        const tx = q.x - p.x;
        const ty = q.y - p.y;
        const tl = Math.hypot(tx, ty) || 1;
        const ux = tx / tl;
        const uy = ty / tl;
        const on = sel[br.id - 1] ?? 0;
        const colour = on ? c.warning : twigs.has(br.id) ? c.accent : c.secondary;
        const head = `${mid.x + ux * 7},${mid.y + uy * 7} ${mid.x - ux * 5 - uy * 5},${mid.y - uy * 5 + ux * 5} ${mid.x - ux * 5 + uy * 5},${mid.y - uy * 5 - ux * 5}`;
        return (
          <G key={br.id}>
            <Path d={`M${p.x},${p.y} Q${ctrl.x},${ctrl.y} ${q.x},${q.y}`} fill="none" stroke={colour} strokeWidth={on ? 3.5 : 2} strokeDasharray={twigs.has(br.id) ? undefined : '6 4'} />
            <Polygon points={head} fill={colour} />
            <SvgText x={mid.x + nx * 13} y={mid.y + ny * 13 + 4} fontSize={11} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
              {`b${br.id}${on ? (on > 0 ? ' +' : ' −') : ''}`}
            </SvgText>
          </G>
        );
      })}
      {Array.from({ length: n }, (_, i) => i + 1).map((k) => {
        const p = pos(k);
        return (
          <G key={k}>
            <Circle cx={p.x} cy={p.y} r={12} fill={c.card} stroke={k === r.reference ? c.text : c.textMuted} strokeWidth={k === r.reference ? 2 : 1} />
            <SvgText x={p.x} y={p.y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {String(k)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const fmtRow = (row: number[]) => row.map(fmtNetEntry);

export default function NetGraphLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const [pick, setPick] = useState('L0');
  const parsed = parseNetGraph(f.nodes, f.branches, f.tree);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NetGraphResult>(() => solveNetGraph(parseNetGraph(e0.f.nodes, e0.f.branches, e0.f.tree).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNetGraph(parsed.values));
  const r = last;
  const kind = pick[0] === 'C' || !r.links.length ? 'C' : 'L';
  const idx = Number(pick.slice(1));
  const rows = kind === 'L' ? r.tieSet : r.cutSet;
  const at = idx < rows.length ? idx : 0;
  const sel = rows[at] ?? [];
  const selName = kind === 'L' ? `the fundamental loop of link b${r.links[at]}` : `the fundamental cut-set of twig b${r.twigs[at]}`;
  const members = sel
    .map((v, i) => (v ? `${v > 0 ? '+' : '−'}b${i + 1}` : ''))
    .filter(Boolean)
    .join(' ');
  const header = ['', ...r.input.branches.map((b) => `b${b.id}`)];

  return (
    <Screen title="Tie-set and cut-set matrices" subtitle="Describe a circuit's wiring by its graph: which branches meet at each node, which form loops and which cut it in two." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={JSON.stringify(f) === JSON.stringify(e.f)}
                  onPress={() => {
                    setF(e.f);
                    setPick('L0');
                  }}
                  testID={`ng-example-${k}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 90, flexGrow: 1 }}>
                <Input label="Nodes (2 to 8)" value={f.nodes} onChangeText={(v) => setF({ ...f, nodes: v })} keyboardType="number-pad" testID="ng-nodes" />
              </View>
              <View style={{ flexBasis: 200, flexGrow: 3 }}>
                <Input label="Branches as from-to, numbered b1, b2, …" value={f.branches} onChangeText={(v) => setF({ ...f, branches: v })} autoCapitalize="none" testID="ng-branches" />
              </View>
            </Row>
            <Input label="Tree branches (blank: choose one)" value={f.tree} onChangeText={(v) => setF({ ...f, tree: v })} keyboardType="numbers-and-punctuation" testID="ng-tree" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ng-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ng-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The graph</T>
            <Row wrap gap={space.xs}>
              {r.links.map((l, i) => (
                <Chip key={`L${l}`} label={`Loop of b${l}`} selected={kind === 'L' && at === i} onPress={() => setPick(`L${i}`)} testID={`ng-loop-${l}`} />
              ))}
              {r.twigs.map((t, i) => (
                <Chip key={`C${t}`} label={`Cut-set of b${t}`} selected={kind === 'C' && at === i} onPress={() => setPick(`C${i}`)} testID={`ng-cut-${t}`} />
              ))}
            </Row>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of ${r.input.nodes} nodes. Twigs ${r.twigs.map((t) => `b${t}`).join(', ')}; links ${r.links.map((l) => `b${l}`).join(', ') || 'none'}. Highlighted: ${selName}, ${members}.`}
              style={{ alignItems: 'center' }}
            >
              <GraphDiagram r={r} sel={sel} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="twig (tree)" />
              <LegendItem color={c.secondary} mark="- -" label="link" />
              <LegendItem color={c.warning} mark="±" label="chosen loop or cut-set" />
            </Row>
            <T variant="small" testID="ng-selected">{`${selName[0]!.toUpperCase()}${selName.slice(1)}: ${members}.`}</T>
            <T variant="caption" tone="muted">{`Node ${r.reference} (outlined) is the reference node, left out of the reduced incidence matrix.${r.autoTree ? ' The tree was chosen by taking branches in order and skipping any that would close a loop.' : ''}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Reduced incidence matrix A</T>
            <MonoTable label="Reduced incidence matrix" header={header} rows={r.incidence.map((row, i) => [`n${i + 1}`, ...fmtRow(row)])} testID="ng-incidence" />
            <T variant="h3">Tie-set matrix B</T>
            {r.links.length ? <MonoTable label="Fundamental tie-set matrix" header={header} rows={r.tieSet.map((row, i) => [`L b${r.links[i]}`, ...fmtRow(row)])} testID="ng-tieset" /> : <T variant="small">No links: the graph is itself a tree, so it has no loops.</T>}
            <T variant="h3">Cut-set matrix Q</T>
            <MonoTable label="Fundamental cut-set matrix" header={header} rows={r.cutSet.map((row, i) => [`C b${r.twigs[i]}`, ...fmtRow(row)])} testID="ng-cutset" />
            <T variant="small" testID="ng-checks">{`A·Bᵀ = 0: ${r.orthogonalAB ? 'yes' : 'no'}. Q·Bᵀ = 0: ${r.orthogonalQB ? 'yes' : 'no'}. Trees = det(A·Aᵀ) = ${r.trees}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A graph of n nodes and b branches has n − 1 twigs in any tree and b − n + 1 links. Each link closes exactly one fundamental loop; each twig defines exactly one fundamental cut-set.'}</T>
            <T variant="small">{'KCL is Q·I = 0 (or A·I = 0) and KVL is B·V = 0. Every loop crosses every cut-set an even number of times with opposite signs, which is why Q·Bᵀ = 0 and A·Bᵀ = 0.'}</T>
            <T variant="small">{'Order the columns twigs first: Q = [I | F] and B = [−Fᵀ | I], so one matrix gives the other.'}</T>
            <T variant="caption" tone="faint">{'Signs: +1 in A where a branch leaves a node; in B where a branch points the way round its link’s loop; in Q where it crosses the cut the same way as its twig. Some books use the opposite sign in A; the loops and cut-sets are the same.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="netgraph" />
      </Stack>
    </Screen>
  );
}
