import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { AVL_CASES, AVL_LIMITS, avlInsert, bstHeight, bstLayout, bstTraversal, levelOrder, parseAvlValues } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, MAX_CONTENT_WIDTH, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'All four cases', values: '10, 20, 30, 40, 50, 25, 5, 4, 8, 9' },
  { label: 'Sorted input', values: '1, 2, 3, 4, 5, 6, 7' },
  { label: 'Left-right', values: '30, 10, 20' },
  { label: 'Right-left', values: '10, 30, 20' },
] as const;
const START = EXAMPLES[0].values;
const show = (v: number) => (v > 0 ? `+${v}` : String(v).replace('-', '−'));

export default function AvlLab() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [text, setText] = useState<string>(START);
  const parsed = useMemo(() => parseAvlValues(text), [text]);
  // The last valid list stays on screen while a mistake is being corrected.
  const [values, setValues] = useState<number[]>(() => parseAvlValues(START).values!);
  if (parsed.values && parsed.values.join(',') !== values.join(',')) setValues(parsed.values);
  const r = useMemo(() => avlInsert(values), [values]);
  const s = useStepper(r.frames.length, values.join(','));
  const f = r.frames[Math.min(s.index, r.frames.length - 1)]!;
  const w = Math.min(width, MAX_CONTENT_WIDTH) - space.lg * 4;
  const nodes = bstLayout(f.root);
  const depth = Math.max(1, bstHeight(f.root));
  const h = 44 + depth * 60;
  const at = (n: { x: number; depth: number }) => ({ x: 22 + n.x * (w - 44), y: 34 + n.depth * 60 });
  const byValue = new Map(nodes.map((n) => [n.value, n]));
  const singles = r.cases.filter((k) => k === 'LL' || k === 'RR').length;
  const doubles = r.cases.length - singles;

  return (
    <Screen title="AVL trees" subtitle="Insert values one at a time and watch each rotation restore the balance." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.values} onPress={() => setText(e.values)} testID={`avl-example-${i}`} />
              ))}
            </Row>
            <Input label={`Insert these values, in order (up to ${AVL_LIMITS.maxValues})`} value={text} onChangeText={setText} autoCorrect={false} error={parsed.error} testID="avl-values" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <View accessible accessibilityRole="image" accessibilityLabel={f.root ? `AVL tree, level by level: ${levelOrder(f.root).join(', ')}. Root ${f.root.value}.${f.unbalanced !== undefined ? ` ${f.unbalanced} is out of balance.` : ''}` : 'Empty tree'}>
              <Svg width={w} height={h}>
                {nodes.map((n) => {
                  if (n.parent === undefined) return null;
                  const p = at(byValue.get(n.parent)!);
                  const q = at(n);
                  const hot = f.highlight.includes(n.value) && f.highlight.includes(n.parent);
                  return <Line key={`e${n.value}`} x1={p.x} y1={p.y} x2={q.x} y2={q.y} stroke={hot ? c.secondary : c.border} strokeWidth={hot ? 4 : 2} />;
                })}
                {nodes.map((n) => {
                  const p = at(n);
                  const bad = f.unbalanced === n.value;
                  const hl = f.highlight.includes(n.value);
                  return (
                    <G key={`n${n.value}`}>
                      <Circle cx={p.x} cy={p.y} r={16} fill={bad ? c.danger : hl ? c.warning : c.card} stroke={c.text} strokeWidth={bad || hl ? 3 : 1} />
                      <SvgText x={p.x} y={p.y + 4} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={bad || hl ? c.bg : c.text} textAnchor="middle">
                        {String(n.value)}
                      </SvgText>
                      <SvgText x={p.x} y={p.y - 21} fontSize={11} fontFamily={fonts.bodySemi} fontWeight="700" fill={c.text} textAnchor="middle">
                        {show(f.balance[n.value] ?? 0)}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="●" label="New node or rotating" />
              <LegendItem color={c.danger} mark="±2" label="Out of balance" />
            </Row>
            <T variant="caption" tone="muted">
              The number above each node is its balance factor: height of the left subtree − height of the right subtree.
            </T>
            <StepControls s={s} note={f.note} />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3">Finished tree</T>
            <T variant="bodyStrong" testID="avl-result" accessibilityLiveRegion="polite">
              Level order: {levelOrder(r.root).join(', ') || 'empty'}
            </T>
            <T variant="small" testID="avl-orders">
              Pre-order: {bstTraversal(r.root, 'preorder').join(', ')}. In-order (sorted): {bstTraversal(r.root, 'inorder').join(', ')}.
            </T>
            <T variant="small" testID="avl-summary">
              Height {r.height} for {r.inserted.length} value{r.inserted.length === 1 ? '' : 's'}; a plain binary search tree with the same insertions would have height {r.bstHeight}. {singles} single and {doubles} double rotation{doubles === 1 ? '' : 's'}
              {r.cases.length ? ` (${r.cases.join(', ')})` : ''}.
            </T>
            {r.duplicates.length ? (
              <T variant="small" tone="muted" testID="avl-duplicates">
                Already in the tree, so skipped: {r.duplicates.join(', ')}.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">The four cases</T>
            {(['LL', 'RR', 'LR', 'RL'] as const).map((k) => (
              <T key={k} variant="small">
                {k} ({AVL_CASES[k].name.toLowerCase()}): {AVL_CASES[k].fix}.
              </T>
            ))}
            <T variant="small" tone="muted">
              The case is named from the first unbalanced node on the way back up: which child, then which grandchild, the new value went under. One fix per insertion is always enough, so insert, search and delete all stay O(log n).
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="avl" />
      </Stack>
    </Screen>
  );
}
