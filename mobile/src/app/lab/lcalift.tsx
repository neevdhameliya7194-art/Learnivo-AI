import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { LCA_EXAMPLES, parseLca, solveLca, type LcaResult, type LcaStep } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { edges: string; u: string; v: string };

/** Leaves get columns from left to right; a parent sits above the middle of its children. */
function layout(parent: number[]) {
  const x = parent.map(() => 0);
  let next = 0;
  const place = (i: number) => {
    const kids = parent.map((p, k) => (p === i ? k : -1)).filter((k) => k >= 0);
    kids.forEach(place);
    x[i] = kids.length ? (x[kids[0]!]! + x[kids.at(-1)!]!) / 2 : next++;
  };
  place(parent.indexOf(-1));
  return { x, columns: next };
}

function Tree({ r, step, width }: { r: LcaResult; step: LcaStep; width: number }) {
  const { c } = useTheme();
  const { nodes, parent } = r.input;
  const w = Math.min(Math.max(width, 260), 440);
  const { x, columns } = layout(parent);
  const col = (w - 48) / Math.max(columns - 1, 1);
  const deepest = Math.max(...r.depth);
  const gap = deepest > 8 ? 34 : 42;
  const X = (i: number) => (columns === 1 ? w / 2 : 24 + x[i]! * col);
  const Y = (i: number) => 20 + r.depth[i]! * gap;
  const dot = Math.min(14, columns > 1 ? col * 0.45 : 14);
  return (
    <Svg width={w} height={40 + deepest * gap}>
      <G>
        {parent.map((p, i) => (p < 0 ? null : <Line key={i} x1={X(p)} y1={Y(p)} x2={X(i)} y2={Y(i)} stroke={c.textMuted} strokeWidth={1.4} />))}
        {nodes.map((n, i) => {
          const [isU, isV] = [step.u === i, step.v === i];
          return (
            <G key={n}>
              {isU ? <Circle cx={X(i)} cy={Y(i)} r={dot + 4.5} fill="none" stroke={c.secondary} strokeWidth={2.4} strokeDasharray="4 3" /> : null}
              <Circle cx={X(i)} cy={Y(i)} r={dot} fill={c.card} stroke={isV ? c.accent : c.textMuted} strokeWidth={isV ? 4 : 1.4} />
              <SvgText x={X(i)} y={Y(i) + 4.5} fontSize={Math.min(13, dot + 1)} fontWeight="700" textAnchor="middle" fill={c.text}>
                {n}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ edges: e.edges, u: e.u, v: e.v });
const START = pickFields(LCA_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseLca(f.edges, f.u, f.v);
  return v.values ? { r: solveLca(v.values) } : { error: v.error };
};

export default function LcaLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LcaResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { nodes, u, v } = r.input;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Lowest common ancestor" subtitle="Where do two branches of a tree meet? Jumps of 1, 2, 4, 8… levels find it without climbing one step at a time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {LCA_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`lc-example-${i}`} />
              ))}
            </Row>
            <Input label="Tree as parent-child pairs (up to 15 nodes)" value={f.edges} onChangeText={(t) => setF({ ...f, edges: t })} multiline autoCapitalize="characters" autoCorrect={false} testID="lc-edges" />
            <Row wrap gap={space.sm}>
              {(['u', 'v'] as const).map((k) => (
                <View key={k} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={k === 'u' ? 'First node' : 'Second node'} value={f[k]} onChangeText={(t) => setF({ ...f, [k]: t })} autoCapitalize="characters" autoCorrect={false} testID={`lc-${k}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="lc-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`The tree. The two markers are at ${nodes[step.u]} and ${nodes[step.v]}.`} style={{ alignItems: 'center' }}>
              <Tree r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="○" label={`marker that started at ${nodes[u]} (dashed)`} />
              <LegendItem color={c.accent} mark="○" label={`marker that started at ${nodes[v]} (thick)`} />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Jump table</T>
            <T variant="small">{'Each row is made from the one above it: 4 levels up is 2 levels up, twice.'}</T>
            <MonoTable label="Ancestors 1, 2, 4 and 8 levels up" header={['up', ...nodes]} rows={[['depth', ...r.depth.map(String)], ...r.up.map((row, k) => [String(2 ** k), ...row.map((a) => (a < 0 ? '·' : nodes[a]!))])]} testID="lc-table" />
            <T variant="small" testID="lc-distance">{`Distance: depth ${r.depth[u]} + depth ${r.depth[v]} − 2 × depth ${r.depth[r.lca]} = ${r.distance}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'up[k][v] = up[k−1][ up[k−1][v] ]\nbuild O(n log n), query O(log n)'}
            </T>
            <T variant="small">{'First make the depths equal: write the difference in binary and make one jump for each 1. Then try the jumps from long to short, and jump only when the two ancestors differ.'}</T>
            <T variant="small">{'If both ancestors are the same, the jump may have gone too far. So both nodes stop just below the answer, and their parent is the answer.'}</T>
            <T variant="small">{'A node counts as its own ancestor. If one node is above the other, it is the answer.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 15 nodes and a tree that does not change. For one single question, climbing step by step is simpler. The table pays off for many questions on a deep tree.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lcalift" />
      </Stack>
    </Screen>
  );
}
