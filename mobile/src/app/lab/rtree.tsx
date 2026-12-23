import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRt, solveRt, type RTreeInput, type RTreeNode } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; points: string; window: string; max: number }[] = [
  { label: 'Shops in a town', points: '12 18, 20 30, 28 12, 70 75, 82 88, 90 70, 15 80, 25 90, 60 20, 75 15', window: '5 5 35 35', max: 3 },
  { label: 'Empty window', points: '12 18, 20 30, 28 12, 70 75, 82 88, 90 70, 15 80, 25 90, 60 20, 75 15', window: '22 25 65 78', max: 3 },
  { label: 'Along a road', points: '5 10, 15 18, 25 30, 35 36, 45 50, 55 52, 65 70, 75 72, 85 90, 95 94', window: '40 40 60 60', max: 4 },
  { label: '16 points', points: '10 10, 30 12, 52 9, 72 11, 11 33, 31 30, 50 34, 70 31, 9 52, 29 50, 51 53, 71 51, 12 71, 30 73, 49 70, 90 90', window: '0 0 40 40', max: 4 },
];

const all = (n: RTreeNode): RTreeNode[] => [n, ...n.children.flatMap(all)];

/** The plane: points, the rectangles of the nodes and the window. */
function Plane({ root, input, added, width }: { root: RTreeNode; input: RTreeInput; added: string; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 380);
  const x = (v: number) => (width - size) / 2 + 16 + (v / 100) * (size - 32);
  const y = (v: number) => size - 16 - (v / 100) * (size - 32);
  const nodes = all(root);
  const deepest = Math.max(...nodes.map((n) => n.depth));
  const w = input.window;
  return (
    <Svg width={width} height={size}>
      <Rect x={(width - size) / 2 + 1} y={1} width={size - 2} height={size - 2} rx={8} fill={c.cardAlt} stroke={c.border} strokeWidth={1} />
      <Rect x={x(w.x1)} y={y(w.y2)} width={Math.max(2, x(w.x2) - x(w.x1))} height={Math.max(2, y(w.y1) - y(w.y2))} fill={c.warning} fillOpacity={0.16} stroke={c.warning} strokeWidth={2} strokeDasharray="6,4" />
      {nodes.map((n) => {
        const pad = 5 + (deepest - n.depth) * 4;
        const color = n.children.length ? c.secondary : c.accent;
        return n.depth || !n.children.length ? (
          <G key={n.name}>
            <Rect x={x(n.box.x1) - pad} y={y(n.box.y2) - pad} width={x(n.box.x2) - x(n.box.x1) + 2 * pad} height={y(n.box.y1) - y(n.box.y2) + 2 * pad} rx={4} fill="none" stroke={color} strokeWidth={n.children.length ? 2.5 : 1.8} />
            <SvgText x={n.children.length ? x(n.box.x2) + pad - 2 : x(n.box.x1) - pad + 2} y={n.children.length ? y(n.box.y1) + pad + 12 : y(n.box.y2) - pad - 3} fontSize={11} fontWeight="700" textAnchor={n.children.length ? 'end' : 'start'} fill={c.text}>
              {n.name}
            </SvgText>
          </G>
        ) : null;
      })}
      {nodes.flatMap((n) => n.points).map((p) => (
        <G key={p.name}>
          <Circle cx={x(p.x)} cy={y(p.y)} r={p.name === added ? 5.5 : 3.5} fill={p.name === added ? c.danger : c.text} />
          <SvgText x={x(p.x) + 7} y={y(p.y) + 11} fontSize={12} fontWeight="700" fill={c.text}>
            {p.name}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

/** The tree. Opened nodes of the search are filled. */
function Tree({ root, added, width }: { root: RTreeNode; added: string; width: number }) {
  const { c } = useTheme();
  const nodes = all(root);
  const leaves = nodes.filter((n) => !n.children.length);
  const depth = leaves[0]!.depth;
  const step = 54;
  const slot = width / leaves.length;
  const place = new Map<string, number>();
  leaves.forEach((n, i) => place.set(n.name, slot * (i + 0.5)));
  const put = (n: RTreeNode): number => {
    const known = place.get(n.name);
    if (known !== undefined) return known;
    const xs = n.children.map(put);
    const mid = (xs[0]! + xs.at(-1)!) / 2;
    place.set(n.name, mid);
    return mid;
  };
  put(root);
  const w = Math.min(46, slot - 4);
  const tall = Math.max(...leaves.map((n) => n.points.length)) * 16 + 24;
  const top = (n: RTreeNode) => 4 + n.depth * step;
  return (
    <Svg width={width} height={depth * step + tall + 8}>
      {nodes.flatMap((n) => n.children.map((k) => <Line key={k.name} x1={place.get(n.name)!} y1={top(n) + 26} x2={place.get(k.name)!} y2={top(k)} stroke={k.opened ? c.warning : c.textMuted} strokeWidth={k.opened ? 3 : 1.5} />))}
      {nodes.map((n) => {
        const x = place.get(n.name)!;
        const leaf = !n.children.length;
        return (
          <G key={n.name}>
            <Rect x={x - w / 2} y={top(n)} width={w} height={leaf ? n.points.length * 16 + 22 : 26} rx={6} fill={n.opened ? c.warning : c.card} fillOpacity={n.opened ? 0.24 : 1} stroke={leaf ? c.accent : c.secondary} strokeWidth={2} />
            <SvgText x={x} y={top(n) + 17} fontSize={w < 34 ? 10 : 12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.name}
            </SvgText>
            {n.points.map((p, i) => (
              <SvgText key={p.name} x={x} y={top(n) + 33 + i * 16} fontSize={13} fontWeight={p.name === added ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {p.name === added ? `${p.name} ●` : p.name}
              </SvgText>
            ))}
          </G>
        );
      })}
    </Svg>
  );
}

export default function RTreeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRt(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveRt(parseRt(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveRt(parsed.values));
  const s = useStepper(r.frames.length, r);
  const frame = r.frames[s.index]!;

  return (
    <Screen title="R-tree" subtitle="An index for places on a map: rectangles inside rectangles." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`rt-example-${i}`} />
              ))}
            </Row>
            <Input label="Points x y, in the order they are inserted" value={f.points} onChangeText={(v) => setF({ ...f, points: v })} autoCorrect={false} testID="rt-points" />
            <Input label="Search window: left, bottom, right, top" value={f.window} onChangeText={(v) => setF({ ...f, window: v })} autoCorrect={false} testID="rt-window" />
            <Row wrap gap={space.xs}>
              {[3, 4].map((m) => (
                <Chip key={m} label={`At most ${m} entries in a node`} selected={f.max === m} onPress={() => setF({ ...f, max: m })} testID={`rt-max-${m}`} />
              ))}
            </Row>
            <T variant="caption" tone="faint">
              Coordinates are 0 to 100. The points are named A, B, C and so on.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} testID="rt-plane" accessible accessibilityRole="image" accessibilityLabel={`After ${s.index + 1} points. ${all(frame.root).filter((n) => n.points.length).map((n) => `${n.name} holds ${n.points.map((p) => p.name).join(', ')}`).join('; ')}.`}>
              <Plane root={frame.root} input={r.input} added={frame.added} width={width} />
              <Tree root={frame.root} added={frame.added} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▭" label="leaf with points" />
              <LegendItem color={c.secondary} mark="▭" label="node with nodes below" />
              <LegendItem color={c.warning} mark="?" label="window, and nodes it opens" />
              <LegendItem color={c.danger} mark="●" label="just inserted" />
            </Row>
            <StepControls s={s} note={frame.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Searching the finished tree</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="rt-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A B+ tree sorts by one key. Places have two, so an R-tree groups near points in rectangles and stores for each node the smallest rectangle round everything below it.</T>
            <T variant="small">Insert: go to the child whose rectangle grows least. Split a full node by starting two groups with the two entries that fit together worst.</T>
            <T variant="small">Search: open every child whose rectangle meets the window. Rectangles may overlap, so more than one path can be needed, even for a single point. All leaves are on the same level.</T>
            <T variant="caption" tone="faint">
              This is Guttman’s R-tree with the quadratic split; the R* tree and bulk loading choose better rectangles. Real nodes fill a disk page and hold about a hundred entries. In the drawing rectangles are a little larger than they are, so that you can see them. Deleting is not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rtree" />
      </Stack>
    </Screen>
  );
}
