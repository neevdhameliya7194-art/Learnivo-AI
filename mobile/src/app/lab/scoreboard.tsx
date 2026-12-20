import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseScoreboard, scoreboardAt, solveScoreboard, type SbResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; code: string; lat: string; units: string };
const EXAMPLES: Ex[] = [
  { label: 'Textbook (Hennessy & Patterson)', code: 'L.D F6, 34(R2)\nL.D F2, 45(R3)\nMUL.D F0, F2, F4\nSUB.D F8, F6, F2\nDIV.D F10, F0, F6\nADD.D F6, F8, F2', lat: '1 2 10 40', units: '1 1 2 1' },
  { label: 'WAW and WAR', code: 'DIV.D F0, F2, F4\nADD.D F6, F0, F8\nSUB.D F8, F10, F14\nMUL.D F6, F10, F8', lat: '1 2 10 40', units: '1 2 2 1' },
  { label: 'Loop body: loads and stores', code: 'L.D F0, 0(R1)\nMUL.D F4, F0, F2\nS.D F4, 0(R1)\nL.D F6, 8(R1)\nADD.D F8, F6, F2\nS.D F8, 8(R1)', lat: '1 2 10 40', units: '1 1 2 1' },
  { label: 'One adder only', code: 'ADD.D F2, F4, F6\nADD.D F8, F10, F12\nSUB.D F14, F16, F18\nADD.D F20, F2, F8', lat: '1 4 10 40', units: '1 1 2 1' },
];

/** One row per instruction over the cycles: waiting to read, read and execute, waiting to write, and the write. */
function Timeline({ r, at, width }: { r: SbResult; at: number; width: number }) {
  const { c } = useTheme();
  const rowH = 24;
  const top = 6;
  const left = 30;
  const right = width - 8;
  const T0 = r.total;
  const cw = (right - left) / T0;
  const X = (cycle: number) => left + (cycle - 1) * cw;
  const axisY = top + rowH * r.rows.length;
  const ticks = [1, ...Array.from({ length: Math.floor(T0 / 10) }, (_, i) => (i + 1) * 10).filter((x) => x < T0 - 3), T0];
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
            <Rect x={X(x.issue)} y={y} width={(x.read - x.issue) * cw} height={h} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={1} />
            <Rect x={X(x.read)} y={y} width={(x.complete - x.read + 1) * cw} height={h} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
            {x.write > x.complete + 1 ? <Rect x={X(x.complete + 1)} y={y} width={(x.write - x.complete - 1) * cw} height={h} fill={c.warning} fillOpacity={0.3} stroke={c.warning} strokeWidth={1} /> : null}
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

export default function ScoreboardLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [lat, setLat] = useState(e0.lat);
  const [units, setUnits] = useState(e0.units);
  const [width, setWidth] = useState(320);
  const parsed = parseScoreboard(code, lat, units);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SbResult>(() => solveScoreboard(parseScoreboard(e0.code, e0.lat, e0.units).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveScoreboard(parsed.values));
  const r = last;
  const s = useStepper(r.total, JSON.stringify(r.input));
  const cycle = s.index + 1;
  const snap = scoreboardAt(r, cycle);
  const note = `End of cycle ${cycle}: ${snap.stages.map((st, i) => `${i + 1} ${st}`).join('; ')}.`;

  return (
    <Screen
      title="Scoreboarding"
      subtitle="Dynamic scheduling as in the CDC 6600: instructions issue in order but read operands, execute and write out of order. Watch the scoreboard hold each one back for structural, RAW, WAR and WAW hazards, cycle by cycle."
      back
    >
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={code === e.code && lat === e.lat && units === e.units}
                  onPress={() => {
                    setCode(e.code);
                    setLat(e.lat);
                    setUnits(e.units);
                  }}
                  testID={`sb-example-${i}`}
                />
              ))}
            </Row>
            <Input
              label="Instructions, one per line (up to 10): L.D, S.D, ADD.D, SUB.D, MUL.D, DIV.D, or DADD, DSUB, AND, OR"
              value={code}
              onChangeText={setCode}
              multiline
              autoCapitalize="characters"
              autoCorrect={false}
              style={{ fontFamily: 'monospace', minHeight: 140 }}
              testID="sb-code"
            />
            <Input label="Execution cycles: integer, add, multiply, divide" value={lat} onChangeText={setLat} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="sb-latency" />
            <Input label="Number of units: integer, add, multiply, divide" value={units} onChangeText={setUnits} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="sb-units" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Instruction status: the cycle of each stage"
              header={['#', 'Instruction', 'Unit', 'Issue', 'Read', 'Done', 'Write']}
              rows={r.rows.map((x, i) => [String(i + 1), r.input.instrs[i]!.text, x.unit, String(x.issue), String(x.read), String(x.complete), String(x.write)])}
              testID="sb-status"
            />
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sb-line">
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
              accessibilityLabel={`Timeline of ${r.rows.length} instructions over ${r.total} cycles. ${r.rows.map((x, i) => `${i + 1}: issue ${x.issue}, read ${x.read}, done ${x.complete}, write ${x.write}`).join('; ')}. Cycle ${cycle} is marked.`}
            >
              <Timeline r={r} at={cycle} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▭" label="Issued, waiting for operands" />
              <LegendItem color={c.accent} mark="▭" label="Read operands and execute" />
              <LegendItem color={c.warning} mark="▭" label="Done, waiting to write (WAR)" />
              <LegendItem color={c.text} mark="▮" label="Write result" />
              <LegendItem color={c.danger} mark="▯" label="Current cycle" />
            </Row>
            <StepControls s={s} note={note} />
            <T variant="smallStrong">Functional unit status at the end of cycle {cycle}</T>
            <MonoTable
              label={`Functional unit status at the end of cycle ${cycle}`}
              header={['Unit', 'Busy', 'Op', 'Fi', 'Fj', 'Fk', 'Qj', 'Qk', 'Rj', 'Rk']}
              rows={snap.units.map((u) => [u.name, u.busy ? 'Yes' : 'No', u.op || '—', u.fi || '—', u.fj || '—', u.fk || '—', u.qj || '—', u.qk || '—', u.rj || '—', u.rk || '—'])}
              testID="sb-units-table"
            />
            <T variant="small" testID="sb-regs">
              {snap.regs.length ? `Register result status: ${snap.regs.map((x) => `${x.reg} ← ${x.unit}`).join(', ')}.` : 'Register result status: no register is waiting for a result.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Issue (in order): wait for a free unit of the right kind (structural) and for no active instruction with the same destination (WAW). Read operands: wait until every source has been written (RAW). Execute: the unit’s latency. Write result: wait until every earlier instruction that still has to read the destination has read it (WAR).'}</T>
            <T variant="small">{'Fi is the destination, Fj and Fk the sources, Qj and Qk the units that will produce them, and Rj and Rk say a source is ready but not yet read. Unlike Tomasulo’s algorithm there is no renaming, so WAR and WAW hazards cost real stall cycles.'}</T>
            <T variant="caption" tone="faint">
              {'This follows the Hennessy & Patterson conventions: a value written in cycle w is read from cycle w + 1, a unit is free the cycle after it writes, there is no limit on result buses, and branches are not modelled. A store finishes in its write-result step. Other books count the stages slightly differently.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="scoreboard" />
      </Stack>
    </Screen>
  );
}
