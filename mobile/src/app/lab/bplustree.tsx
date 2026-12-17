import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { BTREE_LIMITS, bplusLeafChain, parseBPlus, solveBPlus, type BPlusBias, type BPlusResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; keys: string; order: number; bias: BPlusBias }[] = [
  { label: 'Order 3: 10 to 70', keys: '10 20 30 40 50 60 70', order: 3, bias: 'left' },
  { label: 'Order 4 textbook', keys: '1 4 7 10 17 21 31 25 19 20 28 42', order: 4, bias: 'left' },
  { label: 'Right gets more', keys: '10 20 30 40 50 60 70', order: 3, bias: 'right' },
  { label: 'Order 5, mixed', keys: '50 15 80 33 2 64 97 41 23 70 8 59 88 12', order: 5, bias: 'left' },
];
const ORDERS = Array.from({ length: BTREE_LIMITS.maxOrder - BTREE_LIMITS.minOrder + 1 }, (_, i) => BTREE_LIMITS.minOrder + i);

const CELL = 26;
const GAP = 14;
const ROW = 64;

/** The tree level by level: leaves along the bottom with the chain arrows, internal nodes centred over their children. */
function Tree({ levels, inserted, minWidth }: { levels: number[][][]; inserted: number; minWidth: number }) {
  const { c } = useTheme();
  const depth = levels.length;
  const nodeW = (n: number[]) => Math.max(1, n.length) * CELL;
  // x of the left edge of every node, computed from the leaves up.
  const xs: number[][] = levels.map(() => []);
  const leaves = levels[depth - 1]!;
  let x = 8;
  for (const n of leaves) {
    xs[depth - 1]!.push(x);
    x += nodeW(n) + GAP;
  }
  const natural = x - GAP + 8;
  for (let d = depth - 2; d >= 0; d--) {
    let child = 0;
    for (const n of levels[d]!) {
      const first = child;
      const last = child + n.length;
      const mid = (xs[d + 1]![first]! + xs[d + 1]![last]! + nodeW(levels[d + 1]![last]!)) / 2;
      xs[d]!.push(mid - nodeW(n) / 2);
      child = last + 1;
    }
  }
  const width = Math.max(minWidth, natural);
  const shift = (width - natural) / 2;
  const y = (d: number) => 10 + d * ROW;
  return (
    <Svg width={width} height={y(depth - 1) + 30 + 26}>
      {levels.slice(0, -1).map((row, d) => {
        let child = 0;
        return row.map((n, i) => {
          const px = xs[d]![i]! + shift;
          const lines = n.map((_, k) => k).concat(n.length).map((k) => {
            const ci = child + k;
            const cx = xs[d + 1]![ci]! + shift + nodeW(levels[d + 1]![ci]!) / 2;
            return <Line key={`${d}-${i}-${k}`} x1={px + k * CELL} y1={y(d) + 26} x2={cx} y2={y(d + 1)} stroke={c.text} strokeOpacity={0.45} strokeWidth={1} />;
          });
          child += n.length + 1;
          return <G key={`l${d}-${i}`}>{lines}</G>;
        });
      })}
      {levels.map((row, d) =>
        row.map((n, i) => {
          const isLeaf = d === depth - 1;
          const col = isLeaf ? c.accent : c.secondary;
          const nx = xs[d]![i]! + shift;
          return (
            <G key={`n${d}-${i}`}>
              {n.map((k, j) => {
                const hot = isLeaf && k === inserted;
                return (
                  <G key={k}>
                    <Rect x={nx + j * CELL} y={y(d)} width={CELL} height={26} fill={hot ? c.warning : col} fillOpacity={hot ? 0.35 : 0.14} stroke={hot ? c.warning : col} strokeWidth={hot ? 2 : 1} />
                    <SvgText x={nx + j * CELL + CELL / 2} y={y(d) + 17} fontSize={11} textAnchor="middle" fill={c.text}>
                      {String(k)}
                    </SvgText>
                  </G>
                );
              })}
              {isLeaf && i < row.length - 1 ? (
                <G>
                  <Line x1={nx + nodeW(n) + 1} y1={y(d) + 13} x2={xs[d]![i + 1]! + shift - 5} y2={y(d) + 13} stroke={c.accent} strokeWidth={1.5} />
                  <Polygon points={`${xs[d]![i + 1]! + shift - 1},${y(d) + 13} ${xs[d]![i + 1]! + shift - 6},${y(d) + 10} ${xs[d]![i + 1]! + shift - 6},${y(d) + 16}`} fill={c.accent} />
                </G>
              ) : null}
            </G>
          );
        }),
      )}
      <SvgText x={8} y={y(depth - 1) + 44} fontSize={10} fill={c.text}>
        {depth > 1 ? 'Leaves hold every key and link left to right; upper keys only guide the search.' : 'One leaf, which is also the root.'}
      </SvgText>
    </Svg>
  );
}

export default function BPlusTreeLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [keys, setKeys] = useState(e0.keys);
  const [order, setOrder] = useState(e0.order);
  const [bias, setBias] = useState<BPlusBias>(e0.bias);
  const [width, setWidth] = useState(320);
  const parsed = parseBPlus(keys, order, bias);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BPlusResult>(() => solveBPlus(parseBPlus(e0.keys, e0.order, e0.bias).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBPlus(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="B+ tree insertion" subtitle="Insert keys one at a time: leaves split and copy a key up, internal nodes split and move one up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && order === e.order && bias === e.bias}
                  onPress={() => {
                    setKeys(e.keys);
                    setOrder(e.order);
                    setBias(e.bias);
                  }}
                  testID={`bp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys to insert, in order" value={keys} onChangeText={setKeys} autoCapitalize="none" autoCorrect={false} testID="bp-keys" />
            <T variant="smallStrong">Order (most children per node)</T>
            <Row wrap gap={space.xs}>
              {ORDERS.map((o) => (
                <Chip key={o} label={`${o} (≤ ${o - 1} keys)`} selected={order === o} onPress={() => setOrder(o)} testID={`bp-order-${o}`} />
              ))}
            </Row>
            <T variant="smallStrong">When a node splits, the extra key goes</T>
            <Row wrap gap={space.xs}>
              <Chip label="Left (⌈m/2⌉ stay)" selected={bias === 'left'} onPress={() => setBias('left')} testID="bp-bias-left" />
              <Chip label="Right" selected={bias === 'right'} onPress={() => setBias('right')} testID="bp-bias-right" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bp-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Insertion by insertion</T>
            <T variant="smallStrong" testID="bp-step">{`Key ${s.index + 1} of ${r.steps.length}: ${step.key}`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`B+ tree after inserting ${step.key}: ${step.levels.map((row, d) => `${d === step.levels.length - 1 ? 'leaves' : `level ${d + 1}`} ${row.map((n) => n.join(' ')).join(', ')}`).join('; ')}.`}
            >
              <ScrollView horizontal>
                <Tree levels={step.levels} inserted={step.key} minWidth={width} />
              </ScrollView>
            </View>
            <StepControls s={s} note={step.notes.join(' ')} />
            <T variant="small" testID="bp-chain">{`Leaf chain: ${bplusLeafChain(step.levels)}`}</T>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▮" label="Internal node (signposts)" />
              <LegendItem color={c.accent} mark="▮" label="Leaf (holds the keys)" />
              <LegendItem color={c.warning} mark="▮" label="Key just inserted" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Order m: at most m children and m − 1 keys in a node. Every key is stored in a leaf, and the leaves are linked, so a range query finds the first key and then walks the chain.'}</T>
            <T variant="small">{'A full leaf splits in two and the first key of the new right leaf is COPIED up, so it stays in the leaf too. A full internal node splits and its middle key is MOVED up. Splitting the root adds a level, so all leaves stay at the same depth.'}</T>
            <T variant="small">{'Searching goes right when the key is equal to a separator: a separator is the smallest key of the subtree on its right. A B-tree, by contrast, keeps each key once and can stop at an internal node.'}</T>
            <T variant="caption" tone="faint">
              {`Up to ${BTREE_LIMITS.maxKeys} different whole-number keys from 0 to ${BTREE_LIMITS.maxKey}, orders ${BTREE_LIMITS.minOrder} to ${BTREE_LIMITS.maxOrder}, insertion only (no deletion, merging or redistribution to siblings). Books differ on which half keeps the extra key; choose the rule your course uses.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bplus" />
      </Stack>
    </Screen>
  );
}
