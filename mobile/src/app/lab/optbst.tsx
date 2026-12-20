import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { optBstCellText, parseOptBst, solveOptBst, type OptBstNode, type OptBstResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'do, if, int, while', keys: 'do, if, int, while', p: '3 3 1 1', q: '2 3 1 1 1' },
  { label: 'Probabilities only', keys: 'a, b, c, d', p: '0.1 0.2 0.4 0.3', q: '' },
  { label: 'Five keys with gaps', keys: 'k1, k2, k3, k4, k5', p: '0.15 0.10 0.05 0.10 0.20', q: '0.05 0.10 0.05 0.05 0.05 0.10' },
  { label: 'Seven keys', keys: '1, 2, 3, 4, 5, 6, 7', p: '4 2 6 3 1 5 2', q: '1 0 1 2 0 1 1 0' },
];

const fmt = (n: number) => String(Number(n.toPrecision(4)));

/** The optimal tree: keys as boxes laid out in order, gaps as small squares when q is used. */
function Tree({ r, width }: { r: OptBstResult; width: number }) {
  const { c } = useTheme();
  const n = r.n;
  const showGaps = r.input.q.some((x) => x > 0);
  const w = Math.max(280, Math.min(width, 520));
  const depth = Math.max(...r.levels, ...(showGaps ? r.gapLevels : [0]));
  const gy = 54;
  const h = 24 + depth * gy;
  const slot = w / (2 * n + 1);
  const keyX = (k: number) => slot * (2 * k - 1) + slot / 2;
  const gapX = (g: number) => slot * 2 * g + slot / 2;
  const y = (level: number) => level * gy - gy / 2 + 6;
  const bw = Math.min(54, Math.max(30, slot * 1.6));
  const edges: { x1: number; y1: number; x2: number; y2: number; key: string; gap: boolean }[] = [];
  const nodes: OptBstNode[] = [];
  const walk = (node: OptBstNode) => {
    nodes.push(node);
    const x1 = keyX(node.key);
    const y1 = y(node.depth);
    for (const child of [node.left, node.right]) {
      if (child) {
        edges.push({ x1, y1, x2: keyX(child.key), y2: y(child.depth), key: `${node.key}-${child.key}`, gap: false });
        walk(child);
      }
    }
    for (const g of [node.leftGap, node.rightGap]) if (g !== undefined && showGaps) edges.push({ x1, y1, x2: gapX(g), y2: y(node.depth + 1), key: `${node.key}-E${g}`, gap: true });
  };
  walk(r.tree);
  const label = (k: number) => r.input.keys[k - 1]!;
  return (
    <Svg width={w} height={h} accessibilityLabel={`Optimal binary search tree. ${r.input.keys.map((k, i) => `${k} at level ${r.levels[i]}`).join(', ')}.`}>
      <G>
        {edges.map((e) => (
          <Line key={e.key} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={e.gap ? c.textFaint : c.textMuted} strokeWidth={e.gap ? 1 : 1.8} strokeDasharray={e.gap ? '3 3' : undefined} />
        ))}
        {showGaps
          ? r.gapLevels.map((lv, g) => (
              <G key={`E${g}`}>
                <Rect x={gapX(g) - 11} y={y(lv) - 10} width={22} height={20} rx={3} fill={c.card} stroke={c.textMuted} strokeWidth={1} />
                <SvgText x={gapX(g)} y={y(lv) + 4} fontSize={9} fill={c.text} textAnchor="middle">
                  {`E${g}`}
                </SvgText>
              </G>
            ))
          : null}
        {nodes.map((node) => (
          <G key={node.key}>
            <Rect x={keyX(node.key) - bw / 2} y={y(node.depth) - 13} width={bw} height={26} rx={13} fill={c.card} />
            <Rect x={keyX(node.key) - bw / 2} y={y(node.depth) - 13} width={bw} height={26} rx={13} fill={c.accent} fillOpacity={node === r.tree ? 0.35 : 0.15} stroke={c.accent} strokeWidth={node === r.tree ? 2.5 : 1.5} />
            <SvgText x={keyX(node.key)} y={y(node.depth) + 4} fontSize={label(node.key).length > 4 ? 10 : 12} fontWeight="bold" fill={c.text} textAnchor="middle">
              {label(node.key)}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const solve = (keys: string, p: string, q: string) => {
  const v = parseOptBst(keys, p, q);
  return v.values ? { r: solveOptBst(v.values) } : { error: v.error };
};

export default function OptBstLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [keys, setKeys] = useState(e0.keys);
  const [p, setP] = useState(e0.p);
  const [q, setQ] = useState(e0.q);
  const [width, setWidth] = useState(320);
  const now = solve(keys, p, q);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OptBstResult>(() => solve(e0.keys, e0.p, e0.q).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.n, JSON.stringify(r.input));
  const d = s.index + 1;
  const K = r.input.keys;
  const sumQ = r.input.q.reduce((a, b) => a + b, 0);
  const shown = r.diagonals.slice(1, d + 1).flat();

  return (
    <Screen title="Optimal binary search tree" subtitle="Given how often each key is searched for (and how often a search falls between keys), build the binary search tree with the fewest expected comparisons by dynamic programming." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keys === e.keys && p === e.p && q === e.q}
                  onPress={() => {
                    setKeys(e.keys);
                    setP(e.p);
                    setQ(e.q);
                  }}
                  testID={`ob-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys in increasing order, separated by commas (up to 8)" value={keys} onChangeText={setKeys} autoCorrect={false} autoCapitalize="none" testID="ob-keys" />
            <Input label="p: how often each key is found" value={p} onChangeText={setP} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ob-p" />
            <Input label="q0…qn: how often a search ends in each gap (blank for none)" value={q} onChangeText={setQ} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ob-q" />
            {now.error ? (
              <T variant="small" tone="danger" testID="ob-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ob-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ob-levels">
              {`Levels: ${K.map((k, i) => `${k} ${r.levels[i]}`).join(', ')}. Cost = Σ p × level${sumQ > 0 ? ' + Σ q × (gap level − 1)' : ''}.`}
            </T>
            {sumQ > 0 ? (
              <T variant="small" testID="ob-clrs">
                {`Counting the last comparison at a gap too (as CLRS does) adds Σq = ${fmt(sumQ)}: ${fmt(r.cost + sumQ)}.`}
              </T>
            ) : null}
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ alignItems: 'center' }}>
              <Tree r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="Key (root outlined thicker)" />
              {sumQ > 0 ? <LegendItem color={c.textMuted} mark="□" label="Gap E_i, a failed search" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The table, diagonal by diagonal</T>
            <StepControls s={s} note={`j − i = ${d}: ${r.diagonals[d]!.map((x) => optBstCellText(x, K)).join(' ')}`} />
            <MonoTable label={`Every cell filled so far, up to j − i = ${d}: the weight w, the cost c and the best root r`} header={['(i, j)', 'w', 'c', 'r']} rows={shown.map((x) => [`(${x.i}, ${x.j})`, fmt(x.w), fmt(x.c), K[x.r - 1]!])} testID="ob-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A balanced tree is not always best: frequent keys belong near the root. Every subtree of an optimal tree is itself optimal for its keys, so the cost of keys a(i+1)…aj is built from smaller ranges.'}</T>
            <T variant="small">{'w(i, j) = w(i, j − 1) + p_j + q_j; c(i, j) = min over i < k ≤ j of c(i, k − 1) + c(k, j), plus w(i, j), with c(i, i) = 0 and w(i, i) = q_i. Fill by j − i = 1, 2, …, n. Trying every k costs O(n³); Knuth’s rule r(i, j − 1) ≤ r(i, j) ≤ r(i + 1, j) brings it to O(n²).'}</T>
            <T variant="caption" tone="faint">
              {'Ties here pick the smallest key, so another tree with the same cost may exist. Weights are taken as given; they need not add up to 1 (the average divides by their total).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="optbst" />
      </Stack>
    </Screen>
  );
}
