import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRelPlan, relPlanShow, solveRelPlan, type RelPlanResult, type RelPlanVerdict } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Shop app, 4 sprints', vel: '18 22 20 25 17 21', items: 'Login:5 Search:8 Cart:13 Pay:8 Orders:5 Reviews:13 Wishlist:8 Coupons:5 Chat:13 Reports:8', sprints: '4' },
  { label: 'Small team', vel: '8 10 9 7', items: '3 5 2 8 5 3 5', sprints: '3' },
  { label: 'Unsteady velocity', vel: '12 30 15 28 10', items: 'Sync:20 Offline:13 Export:8 Themes:5 Share:13 Search:8', sprints: '3' },
];

const show = relPlanShow;
const WORD: Record<RelPlanVerdict, string> = { will: 'will', might: 'might', wont: 'won’t' };

function Chart({ r, width, at }: { r: RelPlanResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 540));
  const left = 34;
  const barW = 26;
  const pw = w - left - barW - 22;
  const h = 200;
  const base = 172;
  const n = r.input.sprints;
  const xMax = Math.max(n, r.needLow);
  const yMax = Math.max(r.backlog, r.capHigh) * 1.05;
  const sx = (k: number) => left + (k / xMax) * pw;
  const sy = (v: number) => base - (v / yMax) * 158;
  const colour: Record<RelPlanVerdict, string> = { will: c.accent, might: c.secondary, wont: c.danger };
  const lines = [
    { v: r.low, col: c.danger, dash: '5,3' },
    { v: r.mean, col: c.text, dash: undefined },
    { v: r.high, col: c.accent, dash: '5,3' },
  ];
  const bx = left + pw + 14;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={left + pw} y2={base} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={base} x2={left} y2={sy(yMax)} stroke={c.textMuted} strokeWidth={1} />
        {Array.from({ length: xMax + 1 }, (_, k) => (
          <SvgText key={`x${k}`} x={sx(k)} y={base + 13} fontSize={9} textAnchor="middle" fill={c.text}>
            {String(k)}
          </SvgText>
        ))}
        <Line x1={sx(n)} y1={base} x2={sx(n)} y2={sy(yMax)} stroke={c.textFaint} strokeWidth={1.2} strokeDasharray="2,3" />
        <SvgText x={sx(n) - 3} y={sy(yMax) + 10} fontSize={9} textAnchor="end" fill={c.text}>
          release
        </SvgText>
        <Line x1={left} y1={sy(r.backlog)} x2={left + pw} y2={sy(r.backlog)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="1,3" />
        {lines.map((l) => {
          const k = Math.min(xMax, yMax / l.v);
          return <Line key={`l${l.v}-${l.col}`} x1={sx(0)} y1={sy(0)} x2={sx(k)} y2={sy(k * l.v)} stroke={l.col} strokeWidth={2} strokeDasharray={l.dash} />;
        })}
        {r.items.map((it, i) => {
          const y0 = sy(it.total - it.points);
          const y1 = sy(it.total);
          return <Rect key={`b${i}`} x={bx} y={y1} width={barW} height={Math.max(1, y0 - y1 - 1)} fill={colour[it.verdict]} fillOpacity={0.3} stroke={i === at ? c.text : colour[it.verdict]} strokeWidth={i === at ? 2 : 1} />;
        })}
        <SvgText x={left - 4} y={sy(r.backlog) + 4} fontSize={9} textAnchor="end" fill={c.text}>
          {show(r.backlog)}
        </SvgText>
        <SvgText x={left - 4} y={base + 4} fontSize={9} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <SvgText x={left + 4} y={sy(yMax) + 10} fontSize={9} fill={c.text}>
          points done
        </SvgText>
        <SvgText x={left + pw / 2} y={h - 2} fontSize={9} textAnchor="middle" fill={c.text}>
          sprint
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RelPlanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [vel, setVel] = useState(e0.vel);
  const [items, setItems] = useState(e0.items);
  const [sprints, setSprints] = useState(e0.sprints);
  const [width, setWidth] = useState(320);
  const parsed = parseRelPlan(vel, items, sprints);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RelPlanResult>(() => solveRelPlan(parseRelPlan(e0.vel, e0.items, e0.sprints).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRelPlan(parsed.values));
  const r = last;
  const s = useStepper(r.items.length, JSON.stringify(r.input));
  const item = r.items[s.index]!;

  return (
    <Screen title="Release planning: velocity forecast" subtitle="Which backlog items fit in the next release? Use the slowest and fastest past sprints, not one hopeful number." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={vel === ex.vel && items === ex.items && sprints === ex.sprints}
                  onPress={() => {
                    setVel(ex.vel);
                    setItems(ex.items);
                    setSprints(ex.sprints);
                  }}
                  testID={`rp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Velocity of each finished sprint (story points)" value={vel} onChangeText={setVel} autoCorrect={false} testID="rp-vel" />
            <Input label="Backlog in priority order (name:points or just points)" value={items} onChangeText={setItems} autoCorrect={false} autoCapitalize="none" testID="rp-items" />
            <Input label="Sprints in this release" value={sprints} onChangeText={setSprints} keyboardType="number-pad" testID="rp-sprints" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rp-caps">
              {`In ${r.input.sprints} sprints the team finishes about ${show(r.capLow)} points at worst and ${show(r.capHigh)} at best (${r.input.sprints} × ${show(r.low)} and ${r.input.sprints} × ${show(r.high)}).`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Release burn-up: points done against sprints at ${show(r.low)}, ${show(r.mean)} and ${show(r.high)} points a sprint, with the backlog of ${show(r.backlog)} points stacked on the right by item.`}
            >
              <Chart r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="- -" label="Worst three" />
              <LegendItem color={c.text} mark="—" label="Mean" />
              <LegendItem color={c.accent} mark="- -" label="Best three" />
              <LegendItem color={c.accent} mark="■" label="Will be done" />
              <LegendItem color={c.secondary} mark="■" label="Might be done" />
              <LegendItem color={c.danger} mark="■" label="Won’t fit" />
            </Row>
            <StepControls s={s} note={item.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The backlog</T>
            <MonoTable
              label="Each backlog item with its running total, group and expected sprint"
              header={['#', 'Item', 'Points', 'Total', 'Release', 'Sprint']}
              rows={r.items.map((x) => [String(x.index), x.name, show(x.points), show(x.total), WORD[x.verdict], String(x.sprint)])}
              testID="rp-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'slow = mean of the 3 slowest sprints\nfast = mean of the 3 fastest sprints\nrunning total ≤ N × slow → will\nrunning total ≤ N × fast → might\nsprints needed = ⌈backlog / velocity⌉'}
            </T>
            <T variant="small">{'A range is more honest than one date: promise the "will" items, plan for the "might" items, and tell people early about the rest. Velocity belongs to one team doing similar work; it is not a target and cannot be compared between teams. Split any item bigger than one sprint.'}</T>
            <T variant="caption" tone="faint">
              {'Velocity is assumed to stay in the range of past sprints, with no holidays, new members or scope added. The expected sprint uses the mean velocity and lets work carry over between sprints; with fewer than three past sprints the slowest and fastest single sprints are used.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="relplan" />
      </Stack>
    </Screen>
  );
}
