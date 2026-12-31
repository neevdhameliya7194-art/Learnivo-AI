import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { FLOYD_CYCLE_EXAMPLES, parseFloydCycle, solveFloydCycle, type FloydCycleFields, type FloydCycleResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const GAP = 29;
const R = 10;

/** The tail as a row, the loop as a circle whose leftmost node is the entrance. */
function place(r: FloydCycleResult) {
  const radius = r.loop > 1 ? Math.max(18, (r.loop * GAP) / (2 * Math.PI)) : 0;
  const cy = Math.max(38, radius + 22);
  const x0 = 18;
  const points = r.order.map((_, i) => {
    if (i < r.tail || r.loop < 2) return { x: x0 + i * GAP, y: cy };
    const a = Math.PI + (2 * Math.PI * (i - r.tail)) / r.loop;
    return { x: x0 + r.tail * GAP + radius + radius * Math.cos(a), y: cy + radius * Math.sin(a) };
  });
  const width = r.loop ? x0 * 2 + r.tail * GAP + 2 * radius : x0 * 2 + r.tail * GAP;
  return { points, width, height: 2 * cy };
}

function Picture({ r, slow, fast }: { r: FloydCycleResult; slow: number | null; fast: number | null }) {
  const { c } = useTheme();
  const { points, width, height } = place(r);
  const links = points.map((p, i) => ({ from: p, to: points[i + 1] ?? (r.loop > 1 ? points[r.tail]! : null) }));
  const end = points.at(-1)!;
  return (
    <Svg width={width} height={height}>
      <G>
        {links.map(({ from, to }, i) => {
          if (!to) return null;
          const d = Math.hypot(to.x - from.x, to.y - from.y);
          const [ux, uy] = [(to.x - from.x) / d, (to.y - from.y) / d];
          // In a loop of two the two links would lie on each other: move each a little to its own side.
          const side = r.loop === 2 && i >= r.tail ? 4 : 0;
          const [a, b] = [{ x: from.x + ux * R - uy * side, y: from.y + uy * R + ux * side }, { x: to.x - ux * (R + 1) - uy * side, y: to.y - uy * (R + 1) + ux * side }];
          return (
            <G key={i}>
              <Line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c.textMuted} strokeWidth={1.5} />
              <Path d={`M ${b.x} ${b.y} L ${b.x - ux * 5 - uy * 3} ${b.y - uy * 5 + ux * 3} L ${b.x - ux * 5 + uy * 3} ${b.y - uy * 5 - ux * 3} Z`} fill={c.textMuted} />
            </G>
          );
        })}
        {r.loop === 1 ? <Path d={`M ${end.x - 5} ${end.y - 9} C ${end.x - 16} ${end.y - 34}, ${end.x + 16} ${end.y - 34}, ${end.x + 5} ${end.y - 9}`} fill="none" stroke={c.textMuted} strokeWidth={1.5} /> : null}
        {r.loop === 0 ? <Path d={`M ${end.x + R} ${end.y} H ${end.x + 22} M ${end.x + 22} ${end.y - 7} V ${end.y + 7}`} stroke={c.textMuted} strokeWidth={1.5} /> : null}
        {points.map((p, i) => {
          const node = r.order[i]!;
          return (
            <G key={node}>
              <Circle cx={p.x} cy={p.y} r={R} fill={c.card} stroke={c.textMuted} strokeWidth={1} />
              {node === slow ? <Circle cx={p.x} cy={p.y} r={R} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2.5} /> : null}
              {node === fast ? <Circle cx={p.x} cy={p.y} r={R + 3} fill="none" stroke={c.warning} strokeWidth={2.5} strokeDasharray="4 3" /> : null}
              <SvgText x={p.x} y={p.y + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {node}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = FLOYD_CYCLE_EXAMPLES[0]!.fields;
const PHASE = { meet: 'Part 1: do they meet?', entrance: 'Part 2: where does the loop begin?', length: 'Part 3: how long is it?' };

export default function FloydCycleLab() {
  const { c } = useTheme();
  const [t, setT] = useState<FloydCycleFields>(START);
  const parsed = parseFloydCycle(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FloydCycleResult>(() => solveFloydCycle(parseFloydCycle(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFloydCycle(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const f = r.frames[s.index]!;
  const missed = r.input.next.map((_, i) => i).filter((i) => !r.order.includes(i));

  return (
    <Screen title="Loop in a linked list" subtitle="Two pointers, two speeds, no extra memory." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {FLOYD_CYCLE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`fcy-example-${i}`} />
              ))}
            </Row>
            <Input label="Next node of node 0, 1, 2 … (- for the end)" value={t.next} onChangeText={(x) => setT({ ...t, next: x })} autoCorrect={false} testID="fcy-next" />
            <Input label="First node" value={t.start} onChangeText={(x) => setT({ ...t, start: x })} keyboardType="number-pad" testID="fcy-start" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fcy-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fcy-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fcy-phase">
              {PHASE[f.phase]}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`List ${r.order.join(', ')}${r.loop ? `, then back to ${r.entrance}` : ', then the end'}. Slow at ${f.slow ?? 'the end'}, fast at ${f.fast ?? 'the end'}.`} style={{ alignItems: 'center' }}>
              <Picture r={r} slow={f.slow} fast={f.fast} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="slow (tortoise)" />
              <LegendItem color={c.warning} mark="◌" label="fast (hare)" />
            </Row>
            <StepControls s={s} note={f.note} />
            {missed.length ? <T variant="small" tone="muted" testID="fcy-missed">{`Not reached from node ${r.input.start}: ${missed.join(', ')}.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Why it works</T>
            <T variant="small" testID="fcy-why">
              {r.loop
                ? `After k steps fast is k nodes ahead of slow. They stand together when both are in the loop and k is a multiple of ${r.loop}. The first such k that is at least ${Math.max(1, r.tail)} is ${r.steps}. From the meeting node, ${r.tail} more ${r.tail === 1 ? 'step ends' : 'steps end'} exactly at the entrance, which is also ${r.tail} ${r.tail === 1 ? 'step' : 'steps'} from the start.`
                : `Without a loop fast only moves forward. With ${r.order.length} ${r.order.length === 1 ? 'node' : 'nodes'} it passes the end after ${r.steps} ${r.steps === 1 ? 'step' : 'steps'}, about half the length.`}
            </T>
            <T variant="small" testID="fcy-memory">{`A list of visited nodes would have to remember ${r.order.length} ${r.order.length === 1 ? 'node' : 'nodes'}. Here 2 pointers are enough for a list of any length.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'slow = slow.next\nfast = fast.next.next\nmeet: loop, fast = null: no loop'}
            </T>
            <T variant="small">{'Check fast and fast.next for null before moving, or the program crashes on a list that ends.'}</T>
            <T variant="small">{'To repair the list, stop at the last node of the loop (the one that points to the entrance) and set its next to null.'}</T>
            <T variant="caption" tone="faint">
              {'Time O(n), extra memory O(1). Each node has one next pointer: for graphs with several links from a node use depth-first search instead.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="floydcycle" />
      </Stack>
    </Screen>
  );
}
