import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { DELAY_RULES, delayNum, parseDelay, solveDelay, type DelayResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Three features', text: 'Report 1 10\nSearch 4 3\nPayment 10 1', rule: 'typed' },
  { label: 'Same, best order', text: 'Report 1 10\nSearch 4 3\nPayment 10 1', rule: 'wsjf' },
  { label: 'App backlog', text: 'Login 8 2\nOffline 12 6\nThemes 1 1\nAlerts 6 3\nExport 5 1', rule: 'value' },
  { label: 'Small is not best', text: 'Long 9 9\nTiny 1 2\nGood 6 3', rule: 'short' },
];

/** One rectangle for each job: as wide as its finishing time and as high as its cost of delay. Its area is the money lost. */
function Areas({ r, width }: { r: DelayResult; width: number }) {
  const { c } = useTheme();
  const { rows } = r.chosen;
  const jobs = r.input.jobs;
  const end = rows.at(-1)!.end;
  const sum = jobs.reduce((a, j) => a + j.cost, 0) || 1;
  const [left, high] = [6, 190];
  // Every job gets at least 20 px, so that its name fits; the rest is shared by cost.
  const spare = high - rows.length * 20;
  const heights = rows.map((q) => 20 + (jobs[q.job]!.cost / sum) * spare);
  const sx = (t: number) => left + (t / end) * (width - 2 * left);
  return (
    <Svg width={width} height={high + 30}>
      {rows.map((q, i) => {
        const y = heights.slice(0, i).reduce((a, b) => a + b, 4);
        const h = heights[i]! - 3;
        const label = `${jobs[q.job]!.name} ${delayNum(q.lost)}`;
        const fits = sx(q.end) - left > label.length * 7.4 + 10;
        return (
          <G key={i}>
            <Rect x={left} y={y} width={Math.max(0, sx(q.start) - left)} height={h} fill={c.warning} fillOpacity={0.2} stroke={c.warning} strokeWidth={1} />
            <Rect x={sx(q.start)} y={y} width={sx(q.end) - sx(q.start)} height={h} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1.5} />
            <SvgText x={fits ? left + 6 : sx(q.end) + 5} y={y + h / 2 + 4} fontSize={12} fontWeight="700" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
      })}
      <Line x1={left} y1={high + 6} x2={width - left} y2={high + 6} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left} y={high + 22} fontSize={11} fill={c.text}>
        week 0
      </SvgText>
      <SvgText x={width - left} y={high + 22} textAnchor="end" fontSize={11} fill={c.text}>
        {`week ${delayNum(end)}`}
      </SvgText>
    </Svg>
  );
}

export default function DelayCostLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseDelay(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DelayResult>(() => solveDelay(parseDelay(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDelay(parsed.values));
  const r = last;
  const jobs = r.input.jobs;

  return (
    <Screen title="Cost of delay" subtitle="In which order should a team build things?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`dc-example-${i}`} />
              ))}
            </Row>
            <Input label="Jobs: name, cost of delay a week, weeks of work" value={f.text} onChangeText={(text) => setF({ ...f, text })} multiline autoCorrect={false} autoCapitalize="none" testID="dc-text" />
            <Row wrap gap={space.xs}>
              {DELAY_RULES.map((x) => (
                <Chip key={x.id} label={x.label} selected={f.rule === x.id} onPress={() => setF({ ...f, rule: x.id })} testID={`dc-rule-${x.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Jobs in order: ${r.chosen.rows.map((q) => `${jobs[q.job]!.name} from week ${delayNum(q.start)} to ${delayNum(q.end)}, losing ${delayNum(q.lost)}`).join('; ')}.`}
            >
              <Areas r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.warning} mark="…" label="waiting" />
              <LegendItem color={c.accent} mark="▮" label="being built" />
            </Row>
            <T variant="caption" tone="faint">
              The number is the money lost until the job is finished. Wide and high blocks cost most, so high blocks should end early.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Four ways to choose</T>
            <MonoTable label="Order and total cost of delay for each rule" testID="dc-table" header={['rule', 'total', 'order']} rows={r.plans.map((p) => [DELAY_RULES.find((x) => x.id === p.rule)!.label, delayNum(p.total), p.rows.map((q) => jobs[q.job]!.name).join(' ')])} />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="dc-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              WSJF = cost of delay ÷ weeks of work
            </T>
            <T variant="small">Do the job with the largest value first. It frees the team soon and stops a large loss.</T>
            <T variant="small">All orders take the same time in the end. What changes is how long the costly jobs have to wait.</T>
            <T variant="small">The same rule is known in scheduling as Smith’s rule: it gives the smallest weighted sum of finishing times on one machine.</T>
            <T variant="caption" tone="faint">
              One team, one job at a time, no job needs another one first, and the loss for each week stays the same. A fixed deadline, such as a festival or a new law, breaks that last point. Some agile teams guess the cost of delay in points instead of money. The result is only as good as the guesses.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="delaycost" />
      </Stack>
    </Screen>
  );
}
