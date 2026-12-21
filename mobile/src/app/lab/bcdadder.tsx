import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { bcdNibble, parseBcdAdder, solveBcdAdder, type BcdAdderResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '478 + 356', a: '478', b: '356', cin: '0' },
  { label: '8 + 9', a: '8', b: '9', cin: '0' },
  { label: '999 + 1', a: '999', b: '1', cin: '0' },
  { label: 'No corrections', a: '2041', b: '3532', cin: '1' },
];

const COL = 100;

/** One adder slice per digit, units on the right, carries running right to left; the current stage is outlined. */
function Slices({ r, current }: { r: BcdAdderResult; current: number }) {
  const { c } = useTheme();
  const n = r.stages.length;
  const W = n * COL + 70;
  const H = 262;
  const colX = (place: number) => 40 + (n - 1 - place) * COL;
  const lastCarry = r.stages[n - 1]!.cout;
  return (
    <Svg width={W} height={H}>
      {r.stages.map((st) => {
        const x = colX(st.place);
        const on = st.place === current;
        const cx = x + COL / 2 - 6;
        const box = (y: number, h: number, label: string, tone: string, strong: boolean) => (
          <G>
            <Rect x={x} y={y} width={COL - 12} height={h} rx={6} fill={tone} fillOpacity={strong ? 0.22 : 0.06} stroke={tone} strokeWidth={1.2} />
            <SvgText x={cx} y={y + h / 2 + 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {label}
            </SvgText>
          </G>
        );
        return (
          <G key={st.place}>
            {on ? <Rect x={x - 5} y={4} width={COL - 2} height={H - 8} rx={8} fill="none" stroke={c.accent} strokeWidth={2} /> : null}
            <SvgText x={cx} y={20} fontSize={10} textAnchor="middle" fill={c.textMuted}>
              {['units', 'tens', 'hundreds', 'thousands', '10⁴', '10⁵'][st.place]}
            </SvgText>
            <SvgText x={cx} y={38} fontSize={11} textAnchor="middle" fill={c.text}>
              {`A ${bcdNibble(st.a)}`}
            </SvgText>
            <SvgText x={cx} y={54} fontSize={11} textAnchor="middle" fill={c.text}>
              {`B ${bcdNibble(st.b)}`}
            </SvgText>
            {box(64, 34, `K Z = ${st.k} ${st.z.join('')}`, c.secondary, true)}
            {box(110, 30, `C = ${st.correct}`, st.correct ? c.warning : c.border, st.correct === 1)}
            {box(152, 30, st.correct ? '+ 0110' : '+ 0000', st.correct ? c.warning : c.border, st.correct === 1)}
            {box(196, 34, `${bcdNibble(st.digit)} = ${st.digit}`, c.accent, true)}
            {/* carry out to the next stage on the left */}
            <Line x1={x} y1={125} x2={x - 6} y2={125} stroke={st.cout ? c.warning : c.textMuted} strokeWidth={st.cout ? 2 : 1} />
            <Line x1={x - 6} y1={125} x2={x - 6} y2={81} stroke={st.cout ? c.warning : c.textMuted} strokeWidth={st.cout ? 2 : 1} />
            <Line x1={x - 6} y1={81} x2={x - 10} y2={81} stroke={st.cout ? c.warning : c.textMuted} strokeWidth={st.cout ? 2 : 1} />
            <Polygon points={`${x - 16},${81} ${x - 10},${77} ${x - 10},${85}`} fill={st.cout ? c.warning : c.textMuted} />
            <SvgText x={x - 9} y={142} fontSize={10} fontWeight="700" fill={c.text}>
              {String(st.cout)}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={colX(0) + COL - 8} y={82} fontSize={10} fill={c.textMuted}>
        {`cin ${r.input.carryIn}`}
      </SvgText>
      <SvgText x={colX(n - 1) - 34} y={222} fontSize={11} fontWeight="700" fill={c.text}>
        {lastCarry ? '1' : ''}
      </SvgText>
      <SvgText x={4} y={250} fontSize={11} fontWeight="700" fill={c.text}>
        {`Sum ${r.sum}`}
      </SvgText>
    </Svg>
  );
}

export default function BcdAdderLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [b, setB] = useState(EXAMPLES[0]!.b);
  const [cin, setCin] = useState(EXAMPLES[0]!.cin);
  const parsed = parseBcdAdder(a, b, cin);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BcdAdderResult>(() => solveBcdAdder(parseBcdAdder(EXAMPLES[0]!.a, EXAMPLES[0]!.b, EXAMPLES[0]!.cin).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBcdAdder(parsed.values));
  const r = last;
  const s = useStepper(r.stages.length, JSON.stringify(r.input));
  const st = r.stages[s.index]!;

  return (
    <Screen title="Decimal (BCD) adder" subtitle="Add decimal numbers digit by digit with 4-bit binary adders, and see when and why 0110 is added to correct a stage." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && cin === e.cin}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setCin(e.cin);
                  }}
                  testID={`ba-example-${i}`}
                />
              ))}
            </Row>
            <Input label="A (decimal, up to 6 digits)" value={a} onChangeText={setA} keyboardType="number-pad" testID="ba-a" />
            <Input label="B (decimal, up to 6 digits)" value={b} onChangeText={setB} keyboardType="number-pad" testID="ba-b" />
            <Input label="Carry into the units stage (0 or 1)" value={cin} onChangeText={setCin} keyboardType="number-pad" testID="ba-cin" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ba-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ba-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <ScrollView horizontal focusable>
              <View accessible accessibilityRole="image" accessibilityLabel={`BCD adder with ${r.stages.length} digit stages. ${r.stages.map((x) => x.note).join(' ')}`}>
                <Slices r={r} current={st.place} />
              </View>
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="Σ" label="4-bit binary sum K Z8 Z4 Z2 Z1" />
              <LegendItem color={c.warning} mark="+6" label="Correction and decimal carry" />
              <LegendItem color={c.accent} mark="d" label="Output digit" />
            </Row>
            <StepControls s={s} note={st.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every stage</T>
            <MonoTable
              label="Each digit stage"
              header={['Stage', 'A', 'B', 'Cin', 'K Z', 'C', 'Out', 'Cout']}
              rows={r.stages.map((x) => [String(x.place), bcdNibble(x.a), bcdNibble(x.b), String(x.cin), `${x.k} ${x.z.join('')}`, String(x.correct), bcdNibble(x.digit), String(x.cout)])}
              testID="ba-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'C = K + Z8·Z4 + Z8·Z2'}
            </T>
            <T variant="small">{'A 4-bit adder counts to 15, but a decimal digit stops at 9. When the stage sum is 10 to 19, adding 6 skips the six unused codes 1010–1111, leaves the right digit in the low four bits, and the decimal carry C goes to the next stage.'}</T>
            <T variant="small">{'Each stage needs a second 4-bit adder for the +0110 (or +0000) and the gates for C; the carries ripple from units to the highest digit.'}</T>
            <T variant="caption" tone="faint">
              {'Inputs here are always valid BCD digits, so codes 1010–1111 never arrive. Subtraction with nine’s or ten’s complement, and excess-3 adders, are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bcdadder" />
      </Stack>
    </Screen>
  );
}
