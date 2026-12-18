import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { fmtBarber, parseBarber, solveBarber, type BarberEvent, type BarberResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; chairs: string; customers: string }[] = [
  { label: 'Busy morning, 2 chairs', chairs: '2', customers: '0/5 1/4 2/3 3/2 6/4 20/3' },
  { label: 'Quiet day, 3 chairs', chairs: '3', customers: '0/3 5/2 9/4 15/3' },
  { label: 'Rush hour, 1 chair', chairs: '1', customers: '0/6 1/2 1/3 2/2 4/5 7/2 12/1' },
  { label: 'No waiting chairs', chairs: '0', customers: '0/4 2/1 4/1 5/3' },
  { label: 'Ends as one arrives', chairs: '1', customers: '0/3 1/3 3/2' },
];

const f = fmtBarber;

/** The shop at one moment: the barber chair and the waiting chairs. */
function Shop({ r, ev, width }: { r: BarberResult; ev: BarberEvent; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 96;
  const chairs = r.input.chairs;
  const box = Math.min(48, (w - 120) / Math.max(1, chairs) - 6);
  return (
    <Svg width={w} height={h}>
      <Rect x={10} y={22} width={78} height={52} rx={8} fill={ev.inChair ? c.accent : c.secondary} fillOpacity={0.2} stroke={ev.inChair ? c.accent : c.secondary} strokeWidth={2} />
      <SvgText x={49} y={16} fontSize={10} textAnchor="middle" fill={c.text}>
        barber chair
      </SvgText>
      <SvgText x={49} y={54} fontSize={14} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {ev.inChair ?? 'Zzz'}
      </SvgText>
      {chairs === 0 ? (
        <SvgText x={110} y={54} fontSize={10} fill={c.text}>
          no waiting chairs
        </SvgText>
      ) : (
        <G>
          <SvgText x={106} y={16} fontSize={10} fill={c.text}>
            {`waiting chairs (${ev.waiting.length} of ${chairs} taken)`}
          </SvgText>
          {Array.from({ length: chairs }, (_, i) => {
            const who = ev.waiting[i];
            const x = 106 + i * (box + 6);
            return (
              <G key={`chair-${i}`}>
                <Rect x={x} y={30} width={box} height={36} rx={6} fill={who ? c.warning : c.cardAlt} fillOpacity={who ? 0.25 : 1} stroke={who ? c.warning : c.border} strokeWidth={1.5} />
                <SvgText x={x + box / 2} y={53} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
                  {who ?? '·'}
                </SvgText>
              </G>
            );
          })}
        </G>
      )}
      <SvgText x={10} y={h - 4} fontSize={10} fill={c.text}>
        {`minute ${f(ev.time)}`}
      </SvgText>
    </Svg>
  );
}

/** A timeline: each customer's wait (thin) and haircut (thick), or a cross for those who left. */
function Timeline({ r, ev, width }: { r: BarberResult; ev: BarberEvent; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const rowH = 18;
  const left = 34;
  const right = w - 10;
  const top = 8;
  const n = r.outcomes.length;
  const h = top + n * rowH + 26;
  const t0 = r.input.customers[0]!.arrive;
  const t1 = Math.max(t0 + 1, ...r.outcomes.map((o) => o.finish ?? o.arrive));
  const X = (t: number) => left + ((t - t0) / (t1 - t0)) * (right - left);
  return (
    <Svg width={w} height={h}>
      {r.outcomes.map((o, i) => {
        const y = top + i * rowH + rowH / 2;
        return (
          <G key={o.name}>
            <SvgText x={4} y={y + 4} fontSize={10} fontWeight="bold" fill={c.text}>
              {o.name}
            </SvgText>
            {o.served ? (
              <G>
                {o.wait! > 0 ? <Line x1={X(o.arrive)} y1={y} x2={X(o.start!)} y2={y} stroke={c.warning} strokeWidth={3} /> : null}
                <Rect x={X(o.start!)} y={y - 6} width={Math.max(2, X(o.finish!) - X(o.start!))} height={12} rx={3} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
              </G>
            ) : (
              <SvgText x={X(o.arrive)} y={y + 4} fontSize={13} fontWeight="bold" textAnchor="middle" fill={c.danger}>
                ×
              </SvgText>
            )}
          </G>
        );
      })}
      <Line x1={X(ev.time)} y1={top - 4} x2={X(ev.time)} y2={top + n * rowH} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="3 3" />
      <SvgText x={left} y={h - 6} fontSize={9} fill={c.text}>
        {f(t0)}
      </SvgText>
      <SvgText x={right} y={h - 6} fontSize={9} textAnchor="end" fill={c.text}>
        {`${f(t1)} min`}
      </SvgText>
    </Svg>
  );
}

export default function BarberLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [chairs, setChairs] = useState(e0.chairs);
  const [customers, setCustomers] = useState(e0.customers);
  const [width, setWidth] = useState(320);
  const parsed = parseBarber(chairs, customers);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BarberResult>(() => solveBarber(parseBarber(e0.chairs, e0.customers).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBarber(parsed.values));
  const r = last;
  const st = useStepper(r.events.length, JSON.stringify(r.input));
  const ev = r.events[st.index]!;

  return (
    <Screen title="Sleeping barber" subtitle="A classic synchronisation problem as a timed simulation: one barber, N waiting chairs, and customers who wake the barber, wait their turn or leave." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={chairs === e.chairs && customers === e.customers}
                  onPress={() => {
                    setChairs(e.chairs);
                    setCustomers(e.customers);
                  }}
                  testID={`bb-example-${k}`}
                />
              ))}
            </Row>
            <Input label="Waiting chairs (0 to 10)" value={chairs} onChangeText={setChairs} keyboardType="number-pad" testID="bb-chairs" />
            <Input label="Customers in arrival order, arrival/haircut minutes (C1, C2…)" value={customers} onChangeText={setCustomers} autoCapitalize="none" autoCorrect={false} testID="bb-customers" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The shop</T>
            <View
              onLayout={(ev2) => setWidth(ev2.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Minute ${f(ev.time)}: ${ev.inChair ? `${ev.inChair} is in the barber chair` : 'the barber is asleep'}; waiting: ${ev.waiting.join(', ') || 'nobody'}.`}
              style={{ alignItems: 'center' }}
            >
              <Shop r={r} ev={ev} width={width} />
            </View>
            <StepControls s={st} note={`${st.index + 1}. Minute ${f(ev.time)}: ${ev.note}`} />
            <T variant="small" testID="bb-semaphores">
              {`Semaphores now: customers = ${ev.waiting.length} (people waiting), barber = ${ev.inChair ? 'busy' : 'asleep, blocked on wait(customers)'}, waiting chairs free = ${r.input.chairs - ev.waiting.length}.`}
            </T>
            <T variant="h3">Timeline</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={r.outcomes.map((o) => (o.served ? `${o.name} waits ${f(o.wait!)} and is cut from ${f(o.start!)} to ${f(o.finish!)}` : `${o.name} leaves at ${f(o.arrive)}`)).join('; ')}
              style={{ alignItems: 'center' }}
            >
              <Timeline r={r} ev={ev} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="—" label="waiting" />
              <LegendItem color={c.accent} mark="▬" label="haircut" />
              <LegendItem color={c.danger} mark="×" label="left, no chair" />
              <LegendItem color={c.secondary} mark="┆" label="this step" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every customer</T>
            <MonoTable
              label="Sleeping barber outcomes"
              header={['Who', 'Arrives', 'Cut', 'Starts', 'Ends', 'Waits']}
              rows={r.outcomes.map((o) => [o.name, f(o.arrive), f(o.cut), o.served ? f(o.start!) : 'left', o.served ? f(o.finish!) : '—', o.served ? f(o.wait!) : '—'])}
              testID="bb-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Three semaphores solve it: customers counts the people waiting (the barber sleeps on wait(customers)), barber says the barber is ready (a customer waits on it), and a mutex guards the count of free waiting chairs.'}</T>
            <T variant="small">{'A customer locks the mutex, checks for a free chair, and if there is one takes it, signals customers and unlocks; otherwise unlocks and leaves. Checking and taking a chair must be one atomic step, or two customers could grab the same chair.'}</T>
            <T variant="small">{'More waiting chairs turn fewer customers away but make them wait longer: the same trade-off as a bounded buffer or a finite queue.'}</T>
            <T variant="caption" tone="faint">{'Times are whole minutes and given in advance, so the run is deterministic. A haircut ending at the same minute as an arrival ends first, and customers arriving together enter in list order. Several barbers and priority customers are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="barber" />
      </Stack>
    </Screen>
  );
}
