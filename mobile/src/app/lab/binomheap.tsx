import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { BINOM_EXAMPLES, binomName, binomSize, parseBinomHeap, solveBinomHeap, type BinomForest, type BinomOp, type BinomResult, type BinomTree } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { op: BinomOp; a: string; b: string };
type Spot = { x: number; y: number; key: number; px: number | null; py: number | null };

/** Columns taken by a tree of degree k. */
const cols = (k: number) => (k === 0 ? 1 : 2 ** (k - 1));

/** Places a tree with its root over the right-most column, children largest first. */
function place(t: BinomTree, k: number, left: number, depth: number, px: number | null, out: Spot[]) {
  const x = left + cols(k) - 1;
  out.push({ x, y: depth, key: t.key, px, py: px === null ? null : depth - 1 });
  let at = left;
  t.kids.forEach((kid, i) => {
    const d = k - 1 - i;
    place(kid, d, d === 0 ? x : at, depth + 1, x, out);
    at += cols(d);
  });
}

type Shown = { tree: BinomTree; k: number; tone: 'plain' | 'active' | 'carry' };

/** Trees side by side, the largest first, as the digits of a binary number are written. */
function Forest({ trees, width }: { trees: Shown[]; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 460);
  const order = trees.slice().sort((p, q) => q.k - p.k);
  const total = order.reduce((s, t) => s + cols(t.k), 0) + 0.7 * Math.max(0, order.length - 1);
  const pitch = Math.min(34, (w - 8) / Math.max(total, 1));
  const R = Math.min(12, pitch * 0.46);
  const [rowH, top] = [32, 30];
  const deep = Math.max(...order.map((t) => t.k));
  const x0 = (w - total * pitch) / 2;
  return (
    <Svg width={w} height={top + deep * rowH + R + 6}>
      <G>
        {order.map((t, n) => {
          const spots: Spot[] = [];
          place(t.tree, t.k, 0, 0, null, spots);
          const start = x0 + order.slice(0, n).reduce((s, q) => s + cols(q.k) + 0.7, 0) * pitch;
          const X = (v: number) => start + (v + 0.5) * pitch;
          const Y = (v: number) => top + v * rowH;
          const tone = t.tone === 'active' ? c.accent : t.tone === 'carry' ? c.warning : c.textMuted;
          return (
            <G key={n}>
              {spots.map((s, i) => (s.px === null ? null : <Line key={`l${i}`} x1={X(s.px)} y1={Y(s.py!)} x2={X(s.x)} y2={Y(s.y)} stroke={tone} strokeWidth={1.6} />))}
              {spots.map((s, i) => (
                <G key={`n${i}`}>
                  <Circle cx={X(s.x)} cy={Y(s.y)} r={R} fill={c.card} />
                  <Circle cx={X(s.x)} cy={Y(s.y)} r={R} fill={tone} fillOpacity={t.tone === 'plain' ? 0.06 : 0.2} stroke={tone} strokeWidth={i === 0 ? 2.6 : 1.4} />
                  <SvgText x={X(s.x)} y={Y(s.y) + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {String(s.key)}
                  </SvgText>
                </G>
              ))}
              <SvgText x={X(spots[0]!.x)} y={13} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {binomName(t.k)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

function ForestRow({ title, trees, width, testID }: { title: string; trees: Shown[]; width: number; testID: string }) {
  return (
    <Stack gap={space.xs}>
      <T variant="smallStrong" testID={testID}>
        {title}
      </T>
      {trees.length ? (
        <View accessible accessibilityRole="image" accessibilityLabel={`${title}. ${trees.map((t) => `${binomName(t.k)} with root ${t.tree.key}`).join(', ')}.`} style={{ alignItems: 'center' }}>
          <Forest trees={trees} width={width} />
        </View>
      ) : (
        <T variant="small" tone="muted">
          Nothing yet.
        </T>
      )}
    </Stack>
  );
}

const shown = (f: BinomForest, tone: (k: number) => Shown['tone']): Shown[] => f.flatMap((tree, k) => (tree ? [{ tree, k, tone: tone(k) }] : []));
const pickFields = (e: Fields): Fields => ({ op: e.op, a: e.a, b: e.b });
const START = pickFields(BINOM_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseBinomHeap(f.op, f.a, f.b);
  return v.values ? { r: solveBinomHeap(v.values) } : { error: v.error };
};

export default function BinomHeapLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BinomResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const extract = r.input.op === 'extract';
  const count = (n: number) => `${n} = ${n.toString(2)} in binary`;
  const here = (k: number) => (k === step.k ? 'active' : 'plain');
  const result: Shown[] = [...shown(step.done, () => 'plain'), ...(step.carryOut ? [{ tree: step.carryOut, k: step.k + 1, tone: 'carry' as const }] : [])];

  return (
    <Screen title="Binomial heap" subtitle="A priority queue made of trees whose sizes are powers of two. Joining two heaps works like adding binary numbers." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BINOM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`bh-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Your own heap</T>
            <Row wrap gap={space.xs}>
              <Chip label="Join two heaps" selected={f.op === 'union'} onPress={() => setF({ ...f, op: 'union', b: f.b || START.b })} testID="bh-op-union" />
              <Chip label="Take out the minimum" selected={f.op === 'extract'} onPress={() => setF({ ...f, op: 'extract' })} testID="bh-op-extract" />
            </Row>
            <Input label={f.op === 'union' ? 'Heap A: keys in the order they are inserted' : 'Keys in the order they are inserted'} value={f.a} onChangeText={(t) => setF({ ...f, a: t })} autoCorrect={false} testID="bh-a" />
            {f.op === 'union' ? <Input label="Heap B" value={f.b} onChangeText={(t) => setF({ ...f, b: t })} autoCorrect={false} testID="bh-b" /> : null}
            {now.error ? (
              <T variant="small" tone="danger" testID="bh-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="bh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="bh-links">
              {`The join made ${r.links} link${r.links === 1 ? '' : 's'}, with one comparison each.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} />
            {r.before ? <ForestRow title={`Before: ${count(binomSize(r.before))}`} trees={shown(r.before, (k) => (k === r.removedDegree ? 'carry' : 'plain'))} width={width} testID="bh-before" /> : null}
            <ForestRow title={extract ? `Left over: ${count(binomSize(r.left))}` : `Heap A: ${count(binomSize(r.left))}`} trees={shown(r.left, here)} width={width} testID="bh-left" />
            <ForestRow title={extract ? `Children of ${r.removed}: ${count(binomSize(r.right))}` : `Heap B: ${count(binomSize(r.right))}`} trees={shown(r.right, here)} width={width} testID="bh-right" />
            <ForestRow title={step.carryOut ? `Result so far, with a ${binomName(step.k + 1)} carried` : 'Result so far'} trees={result} width={width} testID="bh-result" />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="○" label="trees in this column" />
              <LegendItem color={c.warning} mark="○" label={extract ? 'carried, or losing its root' : 'carried to the next column'} />
            </Row>
            <StepControls s={s} note={step.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Bₖ = two Bₖ₋₁ linked\n2ᵏ keys, height k\nroot has k children'}
            </T>
            <T variant="small">{'Every parent is at most as large as its children, and there is at most one tree of each size. So n keys need only as many trees as n has 1s in binary.'}</T>
            <T variant="small">{'Joining, inserting, and taking out the minimum all take O(log n) time. An ordinary binary heap needs O(n) to join two heaps. Inserting n keys one by one costs O(1) each on average.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: up to 12 keys in each heap, built by inserting them one by one. When three trees meet, this page keeps the carried one. Some books keep another, which gives a different but equally correct heap.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="binomheap" />
      </Stack>
    </Screen>
  );
}
