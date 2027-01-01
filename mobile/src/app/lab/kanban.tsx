import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { fmtKanban, parseKanban, solveKanban, type KanbanResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Steady board', started: '4 6 8 10 12 14', finished: '0 2 4 6 8 10' },
  { label: 'Growing backlog', started: '0 3 6 9 12 15', finished: '0 1 2 3 4 5' },
  { label: 'Two-week sprint', started: '3 5 6 8 9 11 12 14 15 16 16', finished: '0 1 2 4 5 7 8 10 12 14 16' },
  { label: 'Draining WIP', started: '10 10 11 11 12 12', finished: '2 4 6 8 10 12' },
  { label: 'Nothing finished', started: '1 2 3', finished: '0 0 0' },
];

const f = fmtKanban;

/** The cumulative flow diagram: started and finished lines, the WIP band between, and the chosen day. */
function Chart({ r, day, width }: { r: KanbanResult; day: number; width: number }) {
  const { c } = useTheme();
  const { started: A, finished: D } = r.input;
  const w = Math.min(Math.max(width, 260), 560);
  const h = 230;
  const L = 34;
  const B = 26;
  const top = 12;
  const top2 = Math.max(1, A.at(-1)!);
  const X = (d: number) => L + (d / r.days) * (w - L - 10);
  const Y = (v: number) => h - B - (v / top2) * (h - B - top);
  const pts = (xs: number[]) => xs.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
  const band = `M ${A.map((v, i) => `${X(i)} ${Y(v)}`).join(' L ')} L ${D.map((v, i) => `${X(i)} ${Y(v)}`).reverse().join(' L ')} Z`;
  const done = `M ${X(0)} ${Y(0)} L ${D.map((v, i) => `${X(i)} ${Y(v)}`).join(' L ')} L ${X(r.days)} ${Y(0)} Z`;
  const ticks = Array.from(new Set([0, Math.round(top2 / 2), top2]));
  const fresh = r.items.find((x) => x.end === day && !x.early);
  return (
    <Svg width={w} height={h}>
      <Path d={done} fill={c.secondary} fillOpacity={0.14} />
      <Path d={band} fill={c.accent} fillOpacity={0.2} />
      <Line x1={L} y1={Y(0)} x2={w - 8} y2={Y(0)} stroke={c.border} />
      <Line x1={L} y1={top} x2={L} y2={Y(0)} stroke={c.border} />
      {ticks.map((t) => (
        <SvgText key={`t-${t}`} x={L - 5} y={Y(t) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
      {A.map((_, i) => (r.days <= 15 || i % 2 === 0 ? (
        <SvgText key={`d-${i}`} x={X(i)} y={h - 10} fontSize={10} textAnchor="middle" fill={c.text}>
          {String(i)}
        </SvgText>
      ) : null))}
      <Polyline points={pts(A)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Polyline points={pts(D)} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 3" />
      <G>
        <Line x1={X(day)} y1={Y(A[day]!)} x2={X(day)} y2={Y(D[day]!)} stroke={c.warning} strokeWidth={4} />
        <SvgText x={X(day) + (day > r.days / 2 ? -6 : 6)} y={(Y(A[day]!) + Y(D[day]!)) / 2 + 4} fontSize={11} fontWeight="bold" textAnchor={day > r.days / 2 ? 'end' : 'start'} fill={c.text}>
          {`WIP ${r.wip[day]}`}
        </SvgText>
      </G>
      {fresh ? (
        <G>
          <Line x1={X(fresh.start)} y1={Y(fresh.item - 0.5)} x2={X(fresh.end)} y2={Y(fresh.item - 0.5)} stroke={c.danger} strokeWidth={2} />
          <SvgText x={(X(fresh.start) + X(fresh.end)) / 2} y={Y(fresh.item - 0.5) - 5} fontSize={10} textAnchor="middle" fill={c.text}>
            {`item ${fresh.item}: ${fresh.lead} d`}
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
}

export default function KanbanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [started, setStarted] = useState(e0.started);
  const [finished, setFinished] = useState(e0.finished);
  const [width, setWidth] = useState(320);
  const parsed = parseKanban(started, finished);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<KanbanResult>(() => solveKanban(parseKanban(e0.started, e0.finished).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveKanban(parsed.values));
  const r = last;
  const st = useStepper(r.days + 1, JSON.stringify(r.input));
  const day = st.index;
  const ending = r.items.filter((x) => x.end === day);
  const note = `Day ${day}: ${r.input.started[day]} started, ${r.input.finished[day]} finished, WIP ${r.wip[day]}.${ending.length ? ` Finished today: item${ending.length === 1 ? '' : 's'} ${ending.map((x) => `${x.item} (${x.early ? `at least ${x.lead}` : x.lead} d)`).join(', ')}.` : ''}`;

  return (
    <Screen title="Cumulative flow and Little’s law" subtitle="Running totals of work started and finished on a Kanban board: the band between them is work in progress, and Little’s law turns it into a lead time." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={started === x.started && finished === x.finished}
                  onPress={() => {
                    setStarted(x.started);
                    setFinished(x.finished);
                  }}
                  testID={`kb-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Items started so far, at the end of day 0, 1, 2…" value={started} onChangeText={setStarted} keyboardType="numbers-and-punctuation" testID="kb-started" />
            <Input label="Items finished so far, same days" value={finished} onChangeText={setFinished} keyboardType="numbers-and-punctuation" testID="kb-finished" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="kb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="kb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l, i) => (
              <T key={l} variant="small" testID={`kb-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cumulative flow diagram</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Started rises from ${r.input.started[0]} to ${r.input.started.at(-1)} and finished from ${r.input.finished[0]} to ${r.input.finished.at(-1)} over ${r.days} days. Day ${day}: WIP ${r.wip[day]}.`} style={{ alignItems: 'center' }}>
              <Chart r={r} day={day} width={width} />
            </View>
            <StepControls s={st} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="started (arrivals)" />
              <LegendItem color={c.secondary} mark="- -" label="finished (departures)" />
              <LegendItem color={c.warning} mark="|" label="WIP on the chosen day" />
              <LegendItem color={c.danger} mark="↔" label="lead time of an item finishing that day" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Day by day and item by item</T>
            <MonoTable label="Running totals and WIP" header={['Day', 'Started', 'Finished', 'WIP']} rows={r.input.started.map((a, i) => [String(i), String(a), String(r.input.finished[i]), String(r.wip[i])])} testID="kb-days" />
            {r.items.length ? (
              <MonoTable label="Items finished in the period, first in first out" header={['Item', 'Start', 'End', 'Lead (d)']} rows={r.items.map((x) => [String(x.item), x.early ? '≤ 0' : String(x.start), String(x.end), x.early ? `≥ ${x.lead}` : String(x.lead)])} testID="kb-items" />
            ) : null}
            <T variant="small" testID="kb-peak">
              {`Highest WIP: ${r.maxWip} on day ${r.maxWipDay}. Arrivals ${f(r.arrivalRate)} a day against ${f(r.throughput)} finished a day.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'L = λ × W   (average WIP = throughput × lead time)'}
            </T>
            <T variant="small">{'On a cumulative flow diagram the vertical gap between the lines is WIP and the horizontal gap is the lead time. A widening band means work is started faster than it is finished.'}</T>
            <T variant="small">{'To cut lead time without working faster, cut WIP: set WIP limits and finish work before starting more.'}</T>
            <T variant="caption" tone="faint">
              {'Little’s law holds for long-run averages of a stable system; over a short window with work already in progress it is an estimate, which is why the lead time read off the chart can differ. Daily snapshots round each lead time to whole days, and first in, first out is assumed.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kanban" />
      </Stack>
    </Screen>
  );
}
