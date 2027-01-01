import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { BUDGET_ALERTS, budgetMinutes, parseBudget, solveBudget, type BudgetResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two incidents', slo: '99.9', window: '30', incidents: '3 20 100\n10 120 5' },
  { label: 'Goal missed', slo: '99.9', window: '30', incidents: '5 40 100\n12 720 1\n20 15 50' },
  { label: 'Slow leak', slo: '99.5', window: '28', incidents: '2 30240 0.6' },
  { label: 'Four nines', slo: '99.99', window: '30', incidents: '8 3 100\n17 30 2' },
];

const four = (v: number) => String(Number(v.toPrecision(4)) + 0).replace('-', '−');
const time = (min: number) => (min < 1 ? `${four(min * 60)} s` : min < 120 ? `${four(min)} min` : min < 2880 ? `${four(min / 60)} h` : `${four(min / 1440)} days`);

/** What is left of the budget, day by day; the part below 0 is shaded. */
function Left({ r, width }: { r: BudgetResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const left = 46;
  const right = 12;
  const top = 26;
  const bottom = 34;
  const days = r.input.window;
  const low = Math.min(0, r.left);
  const x = (d: number) => left + (d / days) * (width - left - right);
  const y = (v: number) => top + ((r.budget - v) / (r.budget - low)) * (h - top - bottom);
  const line: [number, number][] = [[0, r.budget]];
  for (const row of r.rows) line.push([row.incident.start, row.left + row.used], [row.incident.start + row.incident.minutes / 1440, row.left]);
  line.push([days, r.left]);
  return (
    <Svg width={width} height={h}>
      {low < 0 ? <Rect x={left} y={y(0)} width={width - left - right} height={y(low) - y(0)} fill={c.danger} fillOpacity={0.14} /> : null}
      <Line x1={left} y1={top - 6} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={y(0)} x2={width - right} y2={y(0)} stroke={c.danger} strokeWidth={2} strokeDasharray="6,4" />
      <SvgText x={4} y={14} fontSize={11} fill={c.text}>
        minutes left
      </SvgText>
      <SvgText x={left - 5} y={y(r.budget) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        {four(r.budget)}
      </SvgText>
      <SvgText x={left - 5} y={y(0) + 4} fontSize={11} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <Polyline points={line.map(([d, v]) => `${x(d)},${y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={3} strokeLinejoin="round" />
      {r.rows.map((row, i) => {
        const cx = x(row.incident.start + row.incident.minutes / 1440);
        const cy = y(row.left);
        return (
          <G key={i}>
            <Circle cx={cx} cy={cy} r={5} fill={c.warning} />
            <SvgText x={cx - left > 18 ? cx - 9 : cx + 9} y={cy + 4} fontSize={12} fontWeight="700" textAnchor={cx - left > 18 ? 'end' : 'start'} fill={c.text}>
              {String(i + 1)}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={left} y={h - 14} fontSize={11} fill={c.text}>
        day 1
      </SvgText>
      <SvgText x={width - right} y={h - 14} fontSize={11} textAnchor="end" fill={c.text}>
        {`end of day ${days}`}
      </SvgText>
    </Svg>
  );
}

export default function ErrorBudgetLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseBudget(f.slo, f.window, f.incidents);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveBudget(parseBudget(e0.slo, e0.window, e0.incidents).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBudget(parsed.values));
  const { window } = r.input;

  return (
    <Screen title="SLO and error budget" subtitle="No service works all the time. The goal says how much failure is still fine." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`eb-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Input label="Goal, SLO (%)" value={f.slo} onChangeText={(slo) => setF({ ...f, slo })} keyboardType="decimal-pad" testID="eb-slo" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Window (days)" value={f.window} onChangeText={(v) => setF({ ...f, window: v })} keyboardType="number-pad" testID="eb-window" />
              </View>
            </Row>
            <Input label="Incidents: day, minutes, failing %" value={f.incidents} onChangeText={(incidents) => setF({ ...f, incidents })} multiline autoCorrect={false} testID="eb-incidents" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="eb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="eb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Budget left after each incident: ${r.rows.map((x) => four(x.left)).join(', ')} minutes, from ${four(r.budget)}.`}
            >
              <Left r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="budget left" />
              <LegendItem color={c.warning} mark="●" label="end of an incident" />
              <LegendItem color={c.danger} mark="- -" label="nothing left" />
            </Row>
            <T variant="small" tone="muted" testID="eb-sli">
              {`Measured: ${r.sli.toFixed(4)}% of the requests succeeded. Goal: ${r.input.slo}%.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every incident</T>
            <MonoTable
              label="What every incident used"
              header={['', 'day', 'min', 'fail', 'used', 'budget', 'burn']}
              rows={r.rows.map((x, i) => [String(i + 1), four(x.incident.start + 1), four(x.incident.minutes), `${four(x.incident.percent)}%`, four(x.used), `${four(x.share * 100)}%`, four(x.burn)])}
              testID="eb-table"
            />
            {r.rows.map((x, i) => (
              <T key={i} variant="small" testID={`eb-alert-${i}`}>
                {`${i + 1}: ${
                  x.alerts.some((a) => a !== null)
                    ? BUDGET_ALERTS.flatMap((a, k) => (x.alerts[k] === null ? [] : [`${a.hours} h rule after ${time(x.alerts[k]!)}`])).join(', ')
                    : 'no alert. It uses the budget too slowly or for too short a time'
                }.`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Alert rules for this window</T>
            <MonoTable label="Alert rules and their burn rates" header={['budget used', 'within', 'burn rate', 'then']} rows={BUDGET_ALERTS.map((a, k) => [`${a.share * 100}%`, `${a.hours} h`, four(r.limits[k]!), a.action])} testID="eb-rules" />
            <T variant="small">A page wakes somebody now. A ticket can wait for the next working day.</T>
            <T variant="h3">What the nines mean</T>
            <MonoTable label="Allowed minutes of full failure for common goals" header={['goal', `in ${window} day${window === 1 ? '' : 's'}`, 'in a year']} rows={[99, 99.5, 99.9, 99.95, 99.99].map((g) => [`${g}%`, time(budgetMinutes(g, window)), time(budgetMinutes(g, 365))])} testID="eb-nines" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'budget    = (1 − SLO) × window\nused      = failing share × time\nburn rate = failing share / (1 − SLO)'}
            </T>
            <T variant="small">SLI is what you measure, SLO is your own goal, and SLA is the contract with the customer. The SLA is usually weaker than the SLO.</T>
            <T variant="small">Budget left: the team may release often and take risks. Budget gone: it stops new features and works on reliability.</T>
            <T variant="small">Burn rate 1 uses the budget exactly in one window. An alert on the burn rate is quiet for tiny faults and fast for big ones.</T>
            <T variant="caption" tone="faint">
              Traffic is taken as even, so minutes and requests are in the same proportion. Each alert looks at one incident alone; two incidents close together would add up. The rules (2%, 5%, 10%) are common starting values. Real systems often add a second, short window, so that an alert ends soon after the repair.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="errbudget" />
      </Stack>
    </Screen>
  );
}
