import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseTomasulo, solveTomasulo, tomasuloAt, type TomasuloResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook example', code: 'L.D F6, 34(R2)\nL.D F2, 45(R3)\nMUL.D F0, F2, F4\nSUB.D F8, F6, F2\nDIV.D F10, F0, F6\nADD.D F6, F8, F2', lat: '2 2 10 40', stations: '3 3 2' },
  { label: 'WAW and WAR vanish', code: 'DIV.D F0, F2, F4\nADD.D F6, F0, F8\nSUB.D F8, F10, F14\nMUL.D F6, F10, F8', lat: '2 2 10 40', stations: '3 3 2' },
  { label: 'Loop unrolled by hardware', code: 'L.D F0, 0(R1)\nMUL.D F4, F0, F2\nS.D F4, 0(R1)\nL.D F0, 8(R1)\nMUL.D F4, F0, F2\nS.D F4, 8(R1)', lat: '2 2 4 12', stations: '3 3 2' },
  { label: 'Few stations, busy bus', code: 'MUL.D F0, F2, F4\nADD.D F6, F8, F10\nADD.D F12, F0, F6\nADD.D F14, F12, F6', lat: '2 3 4 12', stations: '2 1 2' },
];

/** One row per instruction over the cycles: waiting in its station, executing, waiting for the bus, and the write. */
function Timeline({ r, at, width }: { r: TomasuloResult; at: number; width: number }) {
  const { c } = useTheme();
  const rowH = 24;
  const top = 6;
  const left = 30;
  const right = width - 8;
  const cw = (right - left) / r.total;
  const X = (cycle: number) => left + (cycle - 1) * cw;
  const axisY = top + rowH * r.rows.length;
  const every = r.total > 60 ? 20 : r.total > 20 ? 10 : 5;
  const ticks = [1, ...Array.from({ length: Math.floor(r.total / every) }, (_, i) => (i + 1) * every).filter((x) => x < r.total - every * 0.3), r.total];
  return (
    <Svg width={width} height={axisY + 30}>
      {r.rows.map((x, i) => {
        const y = top + rowH * i + 4;
        const h = rowH - 8;
        return (
          <G key={i}>
            <SvgText x={left - 8} y={y + h / 2 + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
              {String(i + 1)}
            </SvgText>
            <Rect x={X(x.issue)} y={y} width={(x.start - x.issue) * cw} height={h} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1} />
            <Rect x={X(x.start)} y={y} width={(x.done - x.start + 1) * cw} height={h} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
            {x.write > x.done + 1 ? <Rect x={X(x.done + 1)} y={y} width={(x.write - x.done - 1) * cw} height={h} fill={c.warning} fillOpacity={0.3} stroke={c.warning} strokeWidth={1} /> : null}
            <Rect x={X(x.write)} y={y} width={Math.max(cw, 3)} height={h} fill={c.text} />
          </G>
        );
      })}
      <Line x1={left} y1={axisY} x2={right} y2={axisY} stroke={c.text} strokeWidth={1} />
      {ticks.map((t) => (
        <SvgText key={t} x={X(t) + cw / 2} y={axisY + 13} fontSize={10} textAnchor="middle" fill={c.text}>
          {String(t)}
        </SvgText>
      ))}
      <SvgText x={(left + right) / 2} y={axisY + 26} fontSize={10} textAnchor="middle" fill={c.text}>
        clock cycle
      </SvgText>
      <Rect x={X(at)} y={top - 4} width={Math.max(cw, 2)} height={axisY - top + 4} fill="none" stroke={c.danger} strokeWidth={2} />
    </Svg>
  );
}

export default function TomasuloLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [lat, setLat] = useState(e0.lat);
  const [stations, setStations] = useState(e0.stations);
  const [width, setWidth] = useState(320);
  const parsed = parseTomasulo(code, lat, stations);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TomasuloResult>(() => solveTomasulo(parseTomasulo(e0.code, e0.lat, e0.stations).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTomasulo(parsed.values));
  const r = last;
  const s = useStepper(r.total, JSON.stringify(r.input));
  const cycle = s.index + 1;
  const snap = tomasuloAt(r, cycle);
  const note = `End of cycle ${cycle}: ${snap.stages.map((st, i) => `${i + 1} ${st}`).join('; ')}.`;

  return (
    <Screen title="Tomasulo’s algorithm" subtitle="Reservation stations, register renaming and a common data bus, cycle by cycle." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={code === e.code && lat === e.lat && stations === e.stations}
                  onPress={() => {
                    setCode(e.code);
                    setLat(e.lat);
                    setStations(e.stations);
                  }}
                  testID={`tom-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Instructions, one per line (up to 10): L.D, S.D, ADD.D, SUB.D, MUL.D, DIV.D"
              value={code}
              onChangeText={setCode}
              multiline
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 140 }}
              testID="tom-code"
            />
            <Input label="Execution cycles: load/store, add, multiply, divide" value={lat} onChangeText={setLat} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="tom-latency" />
            <Input label="Stations: load/store, add, multiply/divide" value={stations} onChangeText={setStations} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="tom-stations" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tom-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tom-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Instruction status: the cycle of each stage"
              header={['#', 'Instruction', 'Issue', 'Done', 'Write', 'Station']}
              rows={r.rows.map((x, i) => [String(i + 1), r.input.instrs[i]!.text, String(x.issue), String(x.done), String(x.write), x.station])}
              testID="tom-status"
            />
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="tom-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Cycle by cycle</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline of ${r.rows.length} instructions over ${r.total} cycles. ${r.rows.map((x, i) => `${i + 1}: issue ${x.issue}, execute ${x.start} to ${x.done}, write ${x.write}`).join('; ')}. Cycle ${cycle} is marked.`}
            >
              <Timeline r={r} at={cycle} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Waiting in its station" />
              <LegendItem color={c.accent} mark="▭" label="Executing" />
              <LegendItem color={c.warning} mark="▭" label="Done, waiting for the bus" />
              <LegendItem color={c.text} mark="▮" label="Write result" />
              <LegendItem color={c.danger} mark="▯" label="Current cycle" />
            </Row>
            <StepControls s={s} note={note} />
            <T variant="smallStrong">Reservation stations at the end of cycle {cycle}</T>
            <MonoTable
              label={`Reservation stations at the end of cycle ${cycle}`}
              header={['Name', 'Busy', 'Op', 'Vj', 'Vk', 'Qj', 'Qk', 'Address']}
              rows={snap.stations.map((u) => [u.name, u.busy ? 'Yes' : 'No', u.op || '—', u.vj || '—', u.vk || '—', u.qj || '—', u.qk || '—', u.address || '—'])}
              testID="tom-stations-table"
            />
            <T variant="small" testID="tom-regs">
              {snap.regs.length ? `Register status: ${snap.regs.map((x) => `${x.reg} ← ${x.station}`).join(', ')}.` : 'Register status: no register is waiting for a result.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Issue copies each ready operand into the station (Vj, Vk) and names the producing station for the others (Qj, Qk). From then on the instruction no longer looks at the registers, so later writes to them cannot hurt it: WAR and WAW are gone. Only true (RAW) dependences still wait.'}</T>
            <T variant="small">{'A result is broadcast once on the common data bus, and every station waiting for that name takes it at the same time.'}</T>
            <T variant="caption" tone="faint">
              {'Conventions here: one issue and one bus result a cycle, execution starts the cycle after the last operand arrives, a station is free the cycle after its write, and every station can execute without waiting for a shared unit. Stores do not use the bus. Only loads and stores with the same written address wait for each other. Branches, speculation and a reorder buffer are not modelled, and other books may count slightly differently.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tomasulo" />
      </Stack>
    </Screen>
  );
}
