import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseHazards, solveHazards, type HazResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; code: string; forwarding: boolean }[] = [
  { label: 'Load then use', code: 'LW R1, 0(R2)\nADD R3, R1, R4\nSUB R5, R3, R6\nSW R5, 4(R2)', forwarding: true },
  { label: 'Same code, no forwarding', code: 'LW R1, 0(R2)\nADD R3, R1, R4\nSUB R5, R3, R6\nSW R5, 4(R2)', forwarding: false },
  { label: 'A gap of one', code: 'ADD R1, R2, R3\nSUB R4, R5, R6\nAND R7, R1, R8\nOR R9, R7, R1', forwarding: false },
  { label: 'Load then store', code: 'LW R1, 0(R2)\nSW R1, 4(R2)\nADDI R2, R2, 8', forwarding: true },
];

const CELL = 34;
const ROW = 30;
const LABEL = 24;

/** One row per instruction, one column per clock cycle; forwarding paths as arrows. */
function PipelineGrid({ r, cycle }: { r: HazResult; cycle: number }) {
  const { c } = useTheme();
  const rows = r.run.rows;
  const w = LABEL + r.run.cycles * CELL + 8;
  const top = 20;
  const h = top + rows.length * ROW + 6;
  const X = (t: number) => LABEL + (t - 1) * CELL;
  const Y = (i: number) => top + i * ROW;
  const arrows = rows.flatMap((row, i) =>
    row.deps
      .filter((d) => d.via !== 'register file')
      .map((d) => {
        const p = rows[d.from]!;
        const fromT = d.via.startsWith('EX/MEM') ? p.at[2] : p.at[3];
        const toT = d.via.endsWith('MEM') ? row.at[3] : row.at[2];
        return { key: `${i}-${d.reg}-${d.via}`, x1: X(fromT) + CELL / 2, y1: Y(d.from) + ROW - 4, x2: X(toT) + CELL / 2, y2: Y(i) + 3 };
      }),
  );
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={X(cycle)} y={0} width={CELL} height={h} fill={c.secondary} fillOpacity={0.15} />
        {Array.from({ length: r.run.cycles }, (_, k) => (
          <SvgText key={k} x={X(k + 1) + CELL / 2} y={13} fontSize={10} fill={c.text} textAnchor="middle" fontWeight={k + 1 === cycle ? 'bold' : 'normal'}>
            {String(k + 1)}
          </SvgText>
        ))}
        {rows.map((row, i) => (
          <G key={i}>
            <SvgText x={4} y={Y(i) + ROW / 2 + 4} fontSize={11} fill={c.text} fontWeight="bold">
              {String(i + 1)}
            </SvgText>
            {row.cells.map((cell, k) =>
              cell ? (
                <G key={k}>
                  <Rect x={X(k + 1) + 1} y={Y(i) + 3} width={CELL - 2} height={ROW - 6} rx={4} fill={cell === 'st' ? c.warning : c.accent} fillOpacity={cell === 'st' ? 0.28 : 0.22} stroke={cell === 'st' ? c.warning : c.accent} strokeWidth={1} />
                  <SvgText x={X(k + 1) + CELL / 2} y={Y(i) + ROW / 2 + 4} fontSize={10} fill={c.text} textAnchor="middle" fontWeight="bold">
                    {cell === 'MEM' ? 'M' : cell}
                  </SvgText>
                </G>
              ) : null,
            )}
          </G>
        ))}
        {arrows.map((a) => (
          <G key={a.key}>
            <Line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2 - 4} stroke={c.secondary} strokeWidth={2} />
            <Polygon points={`${a.x2},${a.y2} ${a.x2 - 4},${a.y2 - 7} ${a.x2 + 4},${a.y2 - 7}`} fill={c.secondary} />
          </G>
        ))}
      </G>
    </Svg>
  );
}

export default function HazardsLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [code, setCode] = useState(e0.code);
  const [forwarding, setForwarding] = useState(e0.forwarding);
  const parsed = parseHazards(code, forwarding);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HazResult>(() => solveHazards(parseHazards(e0.code, e0.forwarding).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHazards(parsed.values));
  const r = last;
  const s = useStepper(r.notes.length, JSON.stringify(r.input));

  return (
    <Screen title="Pipeline hazards and forwarding" subtitle="Data hazards in the five-stage pipeline: where instructions stall, which forwarding path supplies each value, and how many cycles the code takes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={code === e.code && forwarding === e.forwarding}
                  onPress={() => {
                    setCode(e.code);
                    setForwarding(e.forwarding);
                  }}
                  testID={`hz-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Instructions, one per line (ADD, SUB, AND, OR, XOR, SLT, ADDI, SUBI, ANDI, ORI, LW, SW, NOP)" value={code} onChangeText={setCode} multiline autoCapitalize="characters" autoCorrect={false} testID="hz-code" />
            <Row wrap gap={space.xs}>
              <Chip label="With forwarding" selected={forwarding} onPress={() => setForwarding(true)} testID="hz-forward-on" />
              <Chip label="Without forwarding" selected={!forwarding} onPress={() => setForwarding(false)} testID="hz-forward-off" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hz-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Pipeline diagram</T>
            <ScrollView horizontal tabIndex={0} accessibilityLabel={`Pipeline diagram, ${r.run.cycles} cycles. Scroll sideways if it is wider than the screen.`}>
              <View accessible accessibilityRole="image" accessibilityLabel={r.run.rows.map((x, i) => `Instruction ${i + 1}, ${x.text}: EX in cycle ${x.at[2]}, ${x.stalls} stalls.`).join(' ')}>
                <PipelineGrid r={r} cycle={s.index + 1} />
              </View>
            </ScrollView>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="EX" label="Stage in that cycle (M = MEM)" />
              <LegendItem color={c.warning} mark="st" label="Stall: held in IF or ID" />
              <LegendItem color={c.secondary} mark="→" label="Forwarding path" />
            </Row>
            <StepControls s={s} note={r.notes[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where each value comes from</T>
            <MonoTable
              label="Each instruction, its stalls and the source of every operand"
              header={['#', 'Instruction', 'EX', 'Stalls', 'Values']}
              rows={r.run.rows.map((x, i) => [String(i + 1), x.text, String(x.at[2]), String(x.stalls), x.deps.map((d) => `R${d.reg} from ${d.from + 1}: ${d.via}`).join('; ') || '—'])}
              testID="hz-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A read after write (RAW) hazard: an instruction needs a register that an earlier one has not written back yet. Total cycles = instructions + 4 + stalls.'}</T>
            <T variant="small">{'Without forwarding, a value can be read in the producer’s WB cycle at the earliest (written in the first half, read in the second), so the next instruction waits 2 cycles and the one after waits 1.'}</T>
            <T variant="small">{'With forwarding, an ALU result goes straight from EX/MEM into the next EX, so it never stalls. A load’s value exists only after MEM, so a load followed at once by a use still stalls 1 cycle (the load-use hazard). Reordering independent code into that slot removes it.'}</T>
            <T variant="caption" tone="faint">
              {'Single issue, in order, separate instruction and data memories (no structural hazards), R0 always 0. Branches and control hazards, multi-cycle units and write-after-read or write-after-write hazards (which cannot happen in this in-order pipeline) are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hazards" />
      </Stack>
    </Screen>
  );
}
