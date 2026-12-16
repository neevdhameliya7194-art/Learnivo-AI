import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseRbTree, solveRbTree, type RbNode, type RbResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Classic', keys: '10 20 30 15 25 5 1' },
  { label: 'Inner child', keys: '10 5 7' },
  { label: 'Sorted 1 to 10', keys: '1 2 3 4 5 6 7 8 9 10' },
  { label: 'Mixed', keys: '41 38 31 12 19 8' },
];

interface Placed {
  key: number;
  red: boolean;
  x: number;
  depth: number;
}

function place(root: RbNode | null): { nodes: Placed[]; count: number } {
  const nodes: Placed[] = [];
  let i = 0;
  const walk = (n: RbNode | null, d: number): void => {
    if (!n) return;
    const me: Placed = { key: n.key, red: n.red, x: 0, depth: d };
    walk(n.left, d + 1);
    me.x = i++;
    nodes.push(me);
    walk(n.right, d + 1);
  };
  walk(root, 0);
  return { nodes, count: i };
}

function TreePicture({ root, fresh, width }: { root: RbNode | null; fresh: number; width: number }) {
  const { c } = useTheme();
  const { nodes, count } = place(root);
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const parentOf = new Map<number, number>();
  const link = (n: RbNode | null) => {
    if (!n) return;
    for (const k of [n.left, n.right]) if (k) parentOf.set(k.key, n.key);
    link(n.left);
    link(n.right);
  };
  link(root);
  const gap = Math.max(28, Math.min(56, (width - 16) / Math.max(1, count)));
  const xOf = (n: Placed) => 8 + gap / 2 + n.x * gap;
  const yOf = (d: number) => 22 + d * 52;
  const depth = Math.max(0, ...nodes.map((n) => n.depth));
  return (
    <Svg width={Math.max(width, 16 + count * gap)} height={yOf(depth) + 26}>
      {nodes.map((n) => {
        const pk = parentOf.get(n.key);
        if (pk === undefined) return null;
        const p = byKey.get(pk)!;
        return <Line key={`e${n.key}`} x1={xOf(p)} y1={yOf(p.depth)} x2={xOf(n)} y2={yOf(n.depth)} stroke={c.textMuted} strokeWidth={1.5} />;
      })}
      {nodes.map((n) => (
        <G key={`n${n.key}`}>
          <Circle cx={xOf(n)} cy={yOf(n.depth)} r={14} fill={n.red ? c.danger : c.text} fillOpacity={n.red ? 0.22 : 0.14} stroke={n.red ? c.danger : c.text} strokeWidth={n.key === fresh ? 4 : 2} strokeDasharray={n.red ? '4,2' : undefined} />
          <SvgText x={xOf(n)} y={yOf(n.depth) + 4} fontSize={12} fill={c.text} textAnchor="middle" fontWeight="bold">
            {n.key < 0 ? `−${-n.key}` : String(n.key)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function RbTreeLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.keys);
  const [width, setWidth] = useState(300);
  const parsed = parseRbTree(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RbResult>(() => solveRbTree(parseRbTree(EXAMPLES[0]!.keys).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRbTree(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const describe = (n: RbNode | null): string => (n ? `${n.key} ${n.red ? 'red' : 'black'}${n.left || n.right ? ` (${describe(n.left)}; ${describe(n.right)})` : ''}` : 'empty');

  return (
    <Screen title="Red–black trees" subtitle="Insert keys one at a time and watch the recolourings and rotations that keep the tree balanced." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.keys} onPress={() => setText(e.keys)} testID={`rb-example-${i}`} />
              ))}
            </Row>
            <Input label="Keys to insert, in order (up to 20 whole numbers)" value={text} onChangeText={setText} autoCorrect={false} testID="rb-keys" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="rb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`After inserting ${step.key < 0 ? `−${-step.key}` : step.key}`}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel={`Tree after inserting ${step.key}: ${describe(step.tree)}.`}>
              <TreePicture root={step.tree} fresh={step.key} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="◌" label="red node (dashed)" />
              <LegendItem color={c.text} mark="●" label="black node" />
              <LegendItem color={c.textMuted} mark="◎" label="thick ring: the key just inserted" />
            </Row>
            <T variant="small" tone="muted" testID="rb-counts">
              {`This insertion: ${step.rotations} rotation${step.rotations === 1 ? '' : 's'}, ${step.recolours} colour change${step.recolours === 1 ? '' : 's'}.`}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rules: every node is red or black, the root is black, a red node has no red child, and every path from a node down to a NIL leaf passes the same number of black nodes. So the height is at most 2·log₂(n + 1).'}</T>
            <T variant="small">{'A new key is a red leaf. Red parent with a red uncle: recolour parent and uncle black and the grandparent red, then look again from the grandparent. Red parent with a black uncle: one rotation (outer child) or two (inner child), and the middle key becomes black. At most two rotations per insertion.'}</T>
            <T variant="caption" tone="faint">
              {'Black height here counts the black nodes on a path from the root to a NIL leaf, the root included. Duplicate keys are skipped. Deletion is not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rbtree" />
      </Stack>
    </Screen>
  );
}
