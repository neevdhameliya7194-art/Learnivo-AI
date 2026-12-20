import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { SPLAY_EXAMPLES, parseSplay, showSplayKey, solveSplay, type SplayResult, type SplayTreeNode } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Placed {
  key: number;
  x: number;
  depth: number;
  parent: number | null;
}

function place(root: SplayTreeNode | null): Placed[] {
  const out: Placed[] = [];
  let i = 0;
  const walk = (n: SplayTreeNode | null, d: number, parent: number | null): void => {
    if (!n) return;
    walk(n.left, d + 1, n.key);
    out.push({ key: n.key, x: i++, depth: d, parent });
    walk(n.right, d + 1, n.key);
  };
  walk(root, 0, null);
  return out;
}

/** The tree after one step, keys spread by in-order position; the node being moved ringed. */
function TreePicture({ root, focus, width }: { root: SplayTreeNode | null; focus: number | null; width: number }) {
  const { c } = useTheme();
  const nodes = place(root);
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const gap = Math.max(30, Math.min(56, (width - 16) / Math.max(1, nodes.length)));
  const xOf = (n: Placed) => 8 + gap / 2 + n.x * gap;
  const yOf = (d: number) => 22 + d * 48;
  const depth = Math.max(0, ...nodes.map((n) => n.depth));
  if (!nodes.length)
    return (
      <Svg width={width} height={44}>
        <SvgText x={width / 2} y={26} fontSize={12} textAnchor="middle" fill={c.text}>
          The tree is empty.
        </SvgText>
      </Svg>
    );
  return (
    <Svg width={Math.max(width, 16 + nodes.length * gap)} height={yOf(depth) + 26}>
      {nodes.map((n) => {
        if (n.parent === null) return null;
        const p = byKey.get(n.parent)!;
        return <Line key={`e${n.key}`} x1={xOf(p)} y1={yOf(p.depth)} x2={xOf(n)} y2={yOf(n.depth)} stroke={c.textMuted} strokeWidth={1.5} />;
      })}
      {nodes.map((n) => {
        const on = n.key === focus;
        return (
          <G key={`n${n.key}`}>
            <Circle cx={xOf(n)} cy={yOf(n.depth)} r={15} fill={on ? c.warning : c.accent} fillOpacity={on ? 0.3 : 0.14} stroke={on ? c.warning : c.accent} strokeWidth={on ? 3.5 : 1.5} />
            <SvgText x={xOf(n)} y={yOf(n.depth) + 4} fontSize={12} fill={c.text} textAnchor="middle" fontWeight="bold">
              {showSplayKey(n.key)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const describe = (n: SplayTreeNode | null): string => (n ? `${showSplayKey(n.key)}${n.left || n.right ? ` (${describe(n.left)}; ${describe(n.right)})` : ''}` : 'empty');

const solve = (text: string) => {
  const p = parseSplay(text);
  return p.values ? { r: solveSplay(p.values) } : { error: p.error };
};

export default function SplayLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(SPLAY_EXAMPLES[0].text);
  const [width, setWidth] = useState(300);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SplayResult>(() => solve(SPLAY_EXAMPLES[0].text).r!);
  if (now.r && JSON.stringify(now.r.ops) !== JSON.stringify(last.ops)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.ops));
  const step = r.steps[s.index]!;
  const op = r.ops[step.op]!;

  return (
    <Screen title="Splay trees" subtitle="Every access moves the key to the root by zig, zig-zig and zig-zag rotations, so keys used often stay near the top." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SPLAY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`sp-example-${i}`} />
              ))}
            </Row>
            <Input label="Operations: insert, find or delete and the keys, one kind per line" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 90, fontFamily: 'monospace' }} testID="sp-ops" />
            {now.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Up to 16 operations on whole numbers; a line of bare numbers inserts them.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sp-op">{`Operation ${step.op + 1}: ${op.kind} ${showSplayKey(op.key)}`}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ overflow: 'hidden' }} accessible accessibilityRole="image" accessibilityLabel={`Tree: ${describe(step.tree)}.`}>
              <TreePicture root={step.tree} focus={step.key} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="◎" label="the key being moved" />
              <LegendItem color={c.accent} mark="○" label="other keys" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cost of each operation</T>
            <MonoTable
              label="Cost of each operation"
              header={['#', 'Operation', 'Rotations', 'Φ after', 'Amortised']}
              rows={r.summaries.map((x, i) => [String(i + 1), `${x.op.kind} ${showSplayKey(x.op.key)}`, String(x.rotations), x.potential.toFixed(2), x.amortised.toFixed(2).replace('-', '−')])}
              testID="sp-table"
            />
            <T variant="caption" tone="faint">
              {'Φ is the sum of log₂(size) over every subtree. Amortised cost = rotations + change in Φ: a long, expensive splay flattens the tree and pays for itself.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Zig (parent is the root): one rotation. Zig-zig (node and parent on the same side): rotate the grandparent first, then the parent. Zig-zag (opposite sides): rotate the node twice, like an AVL double rotation.'}</T>
            <T variant="small">{'Splaying a node at depth d takes d rotations and roughly halves the depth of every node on the path. Access lemma: the amortised cost of a splay is at most 3·log₂ n + 1, so any m operations cost O(m log n).'}</T>
            <T variant="small">{'Delete splays the key to the root, removes it, splays the largest key of the left subtree and hangs the right subtree on it.'}</T>
            <T variant="caption" tone="faint">
              {'A single operation can still take O(n), as find 1 after inserting 1 to n in order shows. This is the bottom-up splay; the top-down version used in many libraries gives the same costs but can build slightly different trees.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="splay" />
      </Stack>
    </Screen>
  );
}
