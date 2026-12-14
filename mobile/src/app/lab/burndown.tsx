import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseBurndown, showBurndown, solveBurndown, type BurndownResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  points: string;
  days: string;
  remaining: string;
}

const EXAMPLES: Example[] = [
  { label: 'Ahead of plan', points: '40', days: '10', remaining: '36 31 27 22' },
  { label: 'Scope added', points: '30', days: '6', remaining: '28 29 25' },
  { label: 'Slow start, strong finish', points: '50', days: '10', remaining: '50 48 46 40 31 24 15 8 2 0' },
  { label: 'Not finished', points: '20', days: '4', remaining: '15 11 8 3' },
];

/** Ideal line, actual work left and the projection at the average rate. */
function Chart({ r, width }: { r: BurndownResult; width: number }) {
  const { c } = useTheme();
  const { points, days } = r.input;
  const w = Math.max(260, Math.min(width, 520));
  const h = 190;
  const L = 36;
  const R = 12;
  const top = 12;
  const bottom = 30;
  const yMax = Math.max(points, ...r.rows.map((x) => x.remaining)) * 1.05;
  const xMax = Math.max(days, Math.min(r.finishDay ?? days, days * 1.5));
  const X = (d: number) => L + (d / xMax) * (w - L - R);
  const Y = (v: number) => top + (1 - v / yMax) * (h - top - bottom);
  const last = r.rows[r.rows.length - 1]!;
  const actual = [`${X(0)},${Y(points)}`, ...r.rows.map((x) => `${X(x.day)},${Y(x.remaining)}`)].join(' ');
  const projEnd = r.finishDay !== null && last.remaining > 0 ? Math.min(r.finishDay, xMax) : null;
  const projY = projEnd !== null && r.finishDay !== null ? last.remaining - r.rate * (projEnd - last.day) : 0;
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={L} y1={top} x2={L} y2={Y(0)} stroke={c.text} strokeWidth={1} />
        <Line x1={L} y1={Y(0)} x2={w - R} y2={Y(0)} stroke={c.text} strokeWidth={1} />
        <Line x1={X(days)} y1={top} x2={X(days)} y2={Y(0)} stroke={c.border} strokeWidth={1} strokeDasharray="3 4" />
        <Line x1={X(0)} y1={Y(points)} x2={X(days)} y2={Y(0)} stroke={c.secondary} strokeWidth={2} strokeDasharray="6 5" />
        {projEnd !== null ? <Line x1={X(last.day)} y1={Y(last.remaining)} x2={X(projEnd)} y2={Y(Math.max(0, projY))} stroke={c.warning} strokeWidth={2} strokeDasharray="2 4" /> : null}
        <Polyline points={actual} fill="none" stroke={c.accent} strokeWidth={3} />
        {r.rows.map((x) => (
          <Circle key={x.day} cx={X(x.day)} cy={Y(x.remaining)} r={4} fill={r.rises.includes(x.day) ? c.danger : c.accent} />
        ))}
        <SvgText x={L - 4} y={Y(points) + 4} fontSize={11} fill={c.text} textAnchor="end">
          {showBurndown(points)}
        </SvgText>
        <SvgText x={L - 4} y={Y(0) + 4} fontSize={11} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={X(days)} y={Y(0) + 16} fontSize={11} fill={c.text} textAnchor="middle">
          {`day ${days}`}
        </SvgText>
        <SvgText x={X(0)} y={Y(0) + 16} fontSize={11} fill={c.text} textAnchor="middle">
          0
        </SvgText>
      </G>
    </Svg>
  );
}

export default function BurndownLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [points, setPoints] = useState(e0.points);
  const [days, setDays] = useState(e0.days);
  const [remaining, setRemaining] = useState(e0.remaining);
  const [width, setWidth] = useState(320);
  const parsed = parseBurndown(points, days, remaining);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BurndownResult>(() => solveBurndown(parseBurndown(e0.points, e0.days, e0.remaining).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBurndown(parsed.values));
  const r = last;

  return (
    <Screen title="Sprint burndown" subtitle="Story points left each day against the ideal line: ahead or behind, the burn rate, the projected finishing day and the pace needed." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && days === e.days && remaining === e.remaining}
                  onPress={() => {
                    setPoints(e.points);
                    setDays(e.days);
                    setRemaining(e.remaining);
                  }}
                  testID={`bd-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Story points committed" value={points} onChangeText={setPoints} keyboardType="numbers-and-punctuation" testID="bd-points" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Days in the sprint" value={days} onChangeText={setDays} keyboardType="number-pad" testID="bd-days" />
              </View>
            </Row>
            <Input label="Points left at the end of each day so far" value={remaining} onChangeText={setRemaining} keyboardType="numbers-and-punctuation" autoCorrect={false} testID="bd-left" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bd-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Burndown chart</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Ideal line from ${showBurndown(r.input.points)} points to 0 on day ${r.input.days}; work left each day: ${r.rows.map((x) => showBurndown(x.remaining)).join(', ')}.`}
            >
              <Chart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="╍" label="Ideal" />
              <LegendItem color={c.accent} mark="━" label="Work left" />
              <LegendItem color={c.warning} mark="┅" label="At the average rate" />
              {r.rises.length ? <LegendItem color={c.danger} mark="●" label="Work went up" /> : null}
            </Row>
            <MonoTable
              label="Each day"
              header={['Day', 'Ideal', 'Left', 'Burned', 'Ahead']}
              rows={r.rows.map((x) => [String(x.day), showBurndown(x.ideal), showBurndown(x.remaining), showBurndown(x.burned), showBurndown(x.diff)])}
              testID="bd-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The ideal line falls evenly from the committed points to zero on the last day. Above it the team is behind; below it, ahead.'}</T>
            <T variant="small">{'Average burn rate = points done ÷ days passed. At that rate the sprint ends on day (days passed + points left ÷ rate). Needed rate = points left ÷ days left.'}</T>
            <T variant="small">{'A rise in the line means work was added or re-estimated; a long flat stretch often means tasks are too big or blocked.'}</T>
            <T variant="caption" tone="faint">
              {'A straight-line projection from the average so far; real teams rarely burn evenly, and story points measure relative size, not hours. Velocity across sprints and burn-up charts are not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="burndown" />
      </Stack>
    </Screen>
  );
}
