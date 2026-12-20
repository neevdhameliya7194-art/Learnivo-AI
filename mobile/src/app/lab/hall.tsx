import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { HALL_EXAMPLES, parseHall, showHallSet, solveHall, type HallResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Left vertices on the left, right vertices on the right: edges thin, matched edges thick, this step's augmenting path dashed. */
function Graph({ r, index, width }: { r: HallResult; index: number; width: number }) {
  const { c } = useTheme();
  const { left, right, adj } = r.input;
  const w = Math.min(Math.max(width, 260), 420);
  const gap = 44;
  const top = 40;
  const rows = Math.max(left.length, right.length);
  const h = top + gap * (rows - 1) + 26;
  const xl = 44;
  const xr = w - 44;
  const step = r.steps[index]!;
  const yL = (i: number) => top + gap * i + ((rows - left.length) * gap) / 2;
  const yR = (i: number) => top + gap * i + ((rows - right.length) * gap) / 2;
  const at = (name: string) => (left.includes(name) ? { x: xl, y: yL(left.indexOf(name)) } : { x: xr, y: yR(right.indexOf(name)) });
  const path = step.path;
  const witness = new Set(r.witness?.set ?? []);
  const last = index === r.steps.length - 1;
  return (
    <Svg width={w} height={h}>
      <SvgText x={xl} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Left
      </SvgText>
      <SvgText x={xr} y={12} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        Right
      </SvgText>
      {left.flatMap((u) =>
        adj[u]!.map((v) => {
          const matched = step.matching[u] === v;
          return <Line key={`${u}-${v}`} x1={xl + 16} y1={at(u).y} x2={xr - 16} y2={at(v).y} stroke={matched ? c.accent : c.border} strokeWidth={matched ? 3.5 : 1.2} />;
        }),
      )}
      {path.slice(1).map((v, i) => {
        const a = at(path[i]!);
        const b = at(v);
        return <Line key={`p${i}`} x1={a.x === xl ? a.x + 16 : a.x - 16} y1={a.y} x2={b.x === xl ? b.x + 16 : b.x - 16} y2={b.y} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />;
      })}
      {left.map((u, i) => {
        const now = u === step.vertex;
        const bad = last && witness.has(u);
        return (
          <G key={u}>
            <Circle cx={xl} cy={yL(i)} r={16} fill={bad ? c.danger : c.accent} fillOpacity={now ? 0.35 : 0.12} stroke={bad ? c.danger : now ? c.accent : c.border} strokeWidth={now || bad ? 2 : 1} />
            <SvgText x={xl} y={yL(i) + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {u}
            </SvgText>
          </G>
        );
      })}
      {right.map((v, i) => (
        <G key={v}>
          <Circle cx={xr} cy={yR(i)} r={16} fill={c.secondary} fillOpacity={Object.values(step.matching).includes(v) ? 0.3 : 0.1} stroke={c.border} strokeWidth={1} />
          <SvgText x={xr} y={yR(i) + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {v}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

const solve = (text: string) => {
  const p = parseHall(text);
  return p.values ? { r: solveHall(p.values) } : { error: p.error };
};

export default function HallLab() {
  const { c } = useTheme();
  const [text, setText] = useState<string>(HALL_EXAMPLES[0].text);
  const [width, setWidth] = useState(320);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HallResult>(() => solve(HALL_EXAMPLES[0].text).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const pairs = Object.entries(step.matching)
    .map(([u, v]) => `${u} with ${v}`)
    .join(', ');

  return (
    <Screen title="Bipartite matching and Hall's theorem" subtitle="Grow a maximum matching by augmenting paths, then test Hall's marriage condition: every set of k left vertices needs at least k neighbours." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {HALL_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`hl-example-${i}`} />
              ))}
            </Row>
            <Input label="One left vertex per line: name: its neighbours" value={text} onChangeText={setText} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 110, fontFamily: 'monospace' }} testID="hl-graph" />
            {now.error ? (
              <T variant="small" tone="danger" testID="hl-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Up to 7 vertices on each side. Think of jobs and the workers able to do them, or students and the projects they would accept.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hl-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Vertex by vertex</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`After trying ${step.vertex}: ${pairs || 'nothing matched'}.`}>
              <Graph r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="matched edge" />
              <LegendItem color={c.warning} mark="┅" label="augmenting path" />
              <LegendItem color={c.border} mark="─" label="other edge" />
              {r.witness ? <LegendItem color={c.danger} mark="●" label="Hall fails (last step)" /> : null}
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{"Hall's condition, set by set"}</T>
            <T variant="small">For each size k, the set of k left vertices with the fewest neighbours. Hall needs |N(S)| ≥ |S| for every one.</T>
            <MonoTable label="Hall's condition" header={['k', 'Set S', 'N(S)', '|N(S)| ≥ k']} rows={r.rows.map((x) => [String(x.k), showHallSet(x.set), showHallSet(x.neighbours), x.ok ? 'yes' : 'NO'])} testID="hl-table" />
            <T variant="small" testID="hl-cover">
              {`Minimum vertex cover (König): ${showHallSet(r.cover)}, ${r.cover.length} vertices, the same as the ${r.size} matched edges.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{"Hall's theorem: every left vertex can be matched exactly when every set S of left vertices has at least |S| neighbours."}</T>
            <T variant="small">{'An augmenting path starts at an unmatched left vertex, alternates unmatched and matched edges, and ends at a free right vertex. Flipping it adds one edge; a matching is maximum when no augmenting path exists (Berge).'}</T>
            <T variant="small">{'The largest matching has |L| − d edges, where d is the largest shortfall |S| − |N(S)|. König: in a bipartite graph the smallest vertex cover has as many vertices as the largest matching has edges.'}</T>
            <T variant="caption" tone="faint">
              {'Every subset is checked directly, which is fine for 7 vertices but grows as 2ⁿ. Large graphs use Hopcroft–Karp or max flow instead, and weighted matching uses the Hungarian method.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hall" />
      </Stack>
    </Screen>
  );
}
