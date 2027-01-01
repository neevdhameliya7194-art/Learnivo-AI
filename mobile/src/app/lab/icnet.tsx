import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { ICNET_KINDS, icnetLabel, icnetShow, icnetStats, parseIcnet, solveIcnet, type IcnetKind, type IcnetResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; kind: IcnetKind; size: string; from: string; to: string }[] = [
  { label: '4-cube', kind: 'cube', size: '4', from: '2', to: '13' },
  { label: '4 × 4 mesh', kind: 'mesh', size: '4', from: '0', to: '15' },
  { label: '4 × 4 torus', kind: 'torus', size: '4', from: '0', to: '15' },
  { label: 'Ring of 8', kind: 'ring', size: '8', from: '1', to: '6' },
];

const SIXTEEN: { name: string; kind: IcnetKind; size: number }[] = [
  { name: 'Ring', kind: 'ring', size: 16 },
  { name: 'Mesh', kind: 'mesh', size: 4 },
  { name: 'Torus', kind: 'torus', size: 4 },
  { name: 'Hypercube', kind: 'cube', size: 4 },
];

/** Drawing directions of each address bit, chosen so that no link runs through another node. */
const CUBE_DIRS: Record<number, [number, number][]> = {
  1: [[0.5, 0]],
  2: [[0.5, 0], [0, -0.5]],
  3: [[0.5, 0], [0, -0.5], [0.2, -0.2]],
  4: [[0.22, 0.06], [0.01, -0.28], [0.07, -0.14], [0.42, 0]],
  5: [[0.24, 0.05], [-0.02, -0.27], [0.13, -0.12], [0.49, -0.01], [-0.1, 0.66]],
};

/** Where node v sits, as fractions of the drawing. */
function place(kind: IcnetKind, size: number, v: number, n: number): [number, number] {
  if (kind === 'ring') {
    const a = (2 * Math.PI * v) / n - Math.PI / 2;
    return [0.5 + 0.42 * Math.cos(a), 0.5 + 0.42 * Math.sin(a)];
  }
  if (kind !== 'cube') {
    const at = (i: number) => 0.12 + (0.76 * i) / (size - 1);
    return [at(v % size), at(Math.floor(v / size))];
  }
  // Each address bit moves a node by its own vector; the drawing is then scaled and centred.
  const dirs = CUBE_DIRS[size]!;
  const at = (axis: 0 | 1) => {
    const of = (u: number) => dirs.reduce((a, d, b) => a + ((u >> b) & 1) * d[axis], 0);
    const low = dirs.reduce((a, d) => a + Math.min(0, d[axis]), 0);
    const high = dirs.reduce((a, d) => a + Math.max(0, d[axis]), 0);
    return { v: of(v) - (low + high) / 2, span: high - low };
  };
  const [x, y] = [at(0), at(1)];
  const scale = 0.88 / Math.max(x.span, y.span);
  return [0.5 + x.v * scale, 0.5 + y.v * scale];
}

function Net({ r, width, at }: { r: IcnetResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 420));
  const { kind, size, from, to } = r.input;
  const n = r.stats.nodes;
  const pos = Array.from({ length: n }, (_, v) => {
    const [x, y] = place(kind, size, v, n);
    return [x * w, y * w] as const;
  });
  const done = r.route.slice(0, at + 1);
  const used = new Set(done.slice(1).map((v, i) => `${Math.min(v, done[i]!)}-${Math.max(v, done[i]!)}`));
  const here = done[done.length - 1]!;
  const rad = n > 24 ? 9 : 11;
  return (
    <Svg width={w} height={w}>
      <G>
        {r.edges.map(([a, b]) => {
          const on = used.has(`${Math.min(a, b)}-${Math.max(a, b)}`);
          const [p, q] = [pos[a]!, pos[b]!];
          const stroke = on ? c.accent : c.textFaint;
          const sw = on ? 3.5 : 1;
          const wrap = kind === 'torus' && Math.hypot(p[0] - q[0], p[1] - q[1]) > w * 0.7;
          if (!wrap) return <Line key={`${a}-${b}`} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke={stroke} strokeWidth={sw} />;
          // Wrap-around links bow outside the row or column.
          const row = Math.abs(p[1] - q[1]) < 1;
          const mx = (p[0] + q[0]) / 2 - (row ? 0 : w * 0.17);
          const my = (p[1] + q[1]) / 2 - (row ? w * 0.17 : 0);
          return <Path key={`${a}-${b}`} d={`M ${p[0]} ${p[1]} Q ${mx} ${my} ${q[0]} ${q[1]}`} stroke={stroke} strokeWidth={sw} strokeDasharray={on ? undefined : '4,3'} fill="none" />;
        })}
        {pos.map(([x, y], v) => {
          const onRoute = done.includes(v);
          const end = v === from || v === to;
          return (
            <G key={v}>
              <Circle cx={x} cy={y} r={rad} fill={c.card} stroke={v === here ? c.warning : onRoute ? c.accent : end ? c.secondary : c.textMuted} strokeWidth={v === here || onRoute || end ? 3 : 1.2} />
              <SvgText x={x} y={y + 3.5} fontSize={10} fontWeight={end ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {String(v)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function IcnetLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<IcnetKind>(e0.kind);
  const [size, setSize] = useState(e0.size);
  const [from, setFrom] = useState(e0.from);
  const [to, setTo] = useState(e0.to);
  const [width, setWidth] = useState(320);
  const parsed = parseIcnet(kind, size, from, to);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IcnetResult>(() => solveIcnet(parseIcnet(e0.kind, e0.size, e0.from, e0.to).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIcnet(parsed.values));
  const r = last;
  const s = useStepper(r.notes.length, JSON.stringify(r.input));
  const label = (v: number) => icnetLabel(r.input.kind, r.input.size, v);
  const info = ICNET_KINDS.find((k) => k.id === kind)!;

  return (
    <Screen title="Interconnection networks: mesh, torus and hypercube" subtitle="How should the processors of a parallel computer be wired together? Compare the links you pay for with the hops a message takes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={kind === ex.kind && size === ex.size && from === ex.from && to === ex.to}
                  onPress={() => {
                    setKind(ex.kind);
                    setSize(ex.size);
                    setFrom(ex.from);
                    setTo(ex.to);
                  }}
                  testID={`icn-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Network</T>
            <Row wrap gap={space.xs}>
              {ICNET_KINDS.map((k) => (
                <Chip key={k.id} label={k.name} selected={kind === k.id} onPress={() => setKind(k.id)} testID={`icn-kind-${k.id}`} />
              ))}
            </Row>
            <Input label={`Size: ${info.size} (${info.min} to ${info.max})`} value={size} onChangeText={setSize} keyboardType="number-pad" testID="icn-size" />
            <Input label="Message from node" value={from} onChangeText={setFrom} keyboardType="number-pad" testID="icn-from" />
            <Input label="Message to node" value={to} onChangeText={setTo} keyboardType="number-pad" testID="icn-to" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="icn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="icn-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="icn-more">
              {`Each node has ${r.stats.minDegree === r.stats.maxDegree ? r.stats.maxDegree : `${r.stats.minDegree} to ${r.stats.maxDegree}`} link${r.stats.maxDegree === 1 ? '' : 's'}; two different nodes are ${icnetShow(r.stats.average)} hops apart on average.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Network of ${r.stats.nodes} nodes and ${r.stats.links} links. Route so far: ${r.route.slice(0, s.index + 1).join(', ')}.`}
            >
              <Net r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="○" label="Source and destination" />
              <LegendItem color={c.warning} mark="○" label="Message is here" />
              <LegendItem color={c.accent} mark="━" label="Links used" />
            </Row>
            <StepControls s={s} note={r.notes[s.index]!} />
            <T variant="small" testID="icn-route">{`Route: ${r.route.map(label).join(' → ')}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Sixteen processors, four ways</T>
            <MonoTable
              label="Links, most links at a node, diameter, bisection width and average distance of four networks of 16 nodes"
              header={['Network', 'Links', 'Degree', 'Diameter', 'Bisection', 'Average']}
              rows={SIXTEEN.map((x) => {
                const t = icnetStats(x.kind, x.size);
                return [x.name, String(t.links), String(t.maxDegree), String(t.diameter), String(t.bisection), icnetShow(t.average)];
              })}
              testID="icn-table"
            />
            <T variant="small">With 16 nodes the 4 × 4 torus and the 4-dimensional hypercube are the same network drawn in two ways.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'ring of n: n links\n  diameter ⌊n/2⌋, bisection 2\nk × k mesh: 2k(k−1) links\n  diameter 2(k−1), bisection k\nk × k torus: 2k² links\n  diameter 2⌊k/2⌋, bisection 2k\nd-cube: d·2^(d−1) links\n  diameter d, bisection 2^(d−1)'}
            </T>
            <T variant="small">
              {'Diameter is the worst-case number of hops. Bisection width is the fewest links cut to split the machine into two halves, so it limits traffic between them. A hypercube keeps the distance small, but every node needs d ports, which is why large machines often use a torus instead.'}
            </T>
            <T variant="caption" tone="faint">
              {'The mesh and torus bisection formulas are for even k; for odd k they are k + 1 and 2k + 2, as used here. Hops are counted, not time: queues, link speed and message length are left out. The message goes along the row first, then the column; on a hypercube the lowest differing bit is fixed first (e-cube routing).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="icnet" />
      </Stack>
    </Screen>
  );
}
