import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { MEALYMOORE_EXAMPLES, parseMealyMoore, solveMealyMoore, type MmMachine, type MmResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/**
 * Both machines run side by side on the test string, one column per moment. Mealy outputs sit on
 * the arrows (they belong to transitions); Moore outputs sit inside the boxes (they belong to states).
 */
function Timeline({ r, upto, width }: { r: MmResult; upto: number; width: number }) {
  const { c } = useTheme();
  const cols = Math.min(r.trace.length, 8);
  const first = Math.max(0, Math.min(upto + 1 - cols, r.trace.length - cols));
  const w = Math.min(Math.max(width, 280), 600);
  const bw = 44;
  const gap = (w - 56 - bw * (cols + 1)) / Math.max(cols, 1);
  const x = (k: number) => 56 + (k - first) * (bw + gap);
  const mealyStates = [r.mealy.states[0]!, ...r.trace.map((t) => t.mealyTo)];
  const mooreStates = [r.mooreStart, ...r.trace.map((t) => t.mooreTo)];
  const mooreOuts = [r.mooreFirst, ...r.trace.map((t) => t.mooreOut)];
  const rowY = [30, 104];
  const box = (k: number, y: number, label: string, sub: string | null, key: string) => {
    const on = k === upto + 1;
    const past = k <= upto + 1;
    return (
      <G key={key}>
        <Rect x={x(k)} y={y} width={bw} height={sub ? 40 : 30} rx={6} fill={c.accent} fillOpacity={on ? 0.35 : past ? 0.14 : 0.04} stroke={on ? c.accent : c.border} strokeWidth={on ? 2 : 1} />
        <SvgText x={x(k) + bw / 2} y={y + 19} fontSize={11} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
          {label}
        </SvgText>
        {sub ? (
          <SvgText x={x(k) + bw / 2} y={y + 34} fontSize={10} textAnchor="middle" fill={c.text}>
            {`out ${sub}`}
          </SvgText>
        ) : null}
      </G>
    );
  };
  const arrow = (k: number, y: number, label: string, out: string | null, key: string) => {
    const x1 = x(k) + bw + 2;
    const x2 = x(k + 1) - 2;
    const on = k === upto;
    const col = on ? c.secondary : c.textFaint;
    return (
      <G key={key}>
        <Line x1={x1} y1={y} x2={x2 - 6} y2={y} stroke={col} strokeWidth={on ? 2.5 : 1.2} />
        <Polygon points={`${x2},${y} ${x2 - 7},${y - 4} ${x2 - 7},${y + 4}`} fill={col} />
        <SvgText x={(x1 + x2) / 2} y={y - 5} fontSize={10} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
          {out === null ? label : `${label}/${out}`}
        </SvgText>
      </G>
    );
  };
  const ks = Array.from({ length: cols + 1 }, (_, i) => first + i);
  return (
    <Svg width={w} height={160}>
      <SvgText x={0} y={rowY[0]! + 19} fontSize={11} fontWeight="bold" fill={c.text}>
        Mealy
      </SvgText>
      <SvgText x={0} y={rowY[1]! + 24} fontSize={11} fontWeight="bold" fill={c.text}>
        Moore
      </SvgText>
      {ks.map((k) => box(k, rowY[0]!, mealyStates[k]!, null, `a${k}`))}
      {ks.slice(0, -1).map((k) => arrow(k, rowY[0]! + 15, r.trace[k]!.symbol, r.trace[k]!.mealyOut, `aa${k}`))}
      {ks.map((k) => box(k, rowY[1]!, mooreStates[k]!, mooreOuts[k]!, `b${k}`))}
      {ks.slice(0, -1).map((k) => arrow(k, rowY[1]! + 20, r.trace[k]!.symbol, null, `bb${k}`))}
    </Svg>
  );
}

const mealyRows = (m: MmMachine) => m.states.map((q, i) => [q, ...m.inputs.map((_, k) => `${m.states[m.next[i]![k]!]}/${m.out[i]![k]}`)]);
const mooreRows = (m: MmMachine) => m.states.map((q, i) => [q, ...m.inputs.map((_, k) => m.states[m.next[i]![k]!]!), m.stateOut[i]!]);

type Form = { direction: string; table: string; test: string };
const fromExample = (i: number): Form => ({ direction: MEALYMOORE_EXAMPLES[i]!.direction, table: MEALYMOORE_EXAMPLES[i]!.table, test: MEALYMOORE_EXAMPLES[i]!.test });
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseMealyMoore(f.direction, f.table, f.test);
  return p.values ? { r: solveMealyMoore(p.values) } : { error: p.error };
};

export default function MealyMooreLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MmResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(Math.max(1, r.trace.length), JSON.stringify(r.input));
  const t = r.trace[s.index];
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const toMoore = r.input.direction === 'toMoore';
  const note = t
    ? `Input ${s.index + 1}, ${t.symbol}: the Mealy machine goes ${t.mealyFrom} → ${t.mealyTo} and outputs ${t.mealyOut}; the Moore machine enters ${t.mooreTo}, whose output is ${t.mooreOut}.`
    : 'Type a test string to run both machines.';

  return (
    <Screen title="Mealy and Moore conversion" subtitle="Turn a Mealy machine into a Moore machine by splitting states, or a Moore machine into a Mealy machine by moving outputs onto transitions, then run both on the same input." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MEALYMOORE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`mm-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Mealy → Moore" selected={form.direction === 'toMoore'} onPress={() => setForm((f) => ({ ...f, direction: 'toMoore' }))} testID="mm-to-moore" />
              <Chip label="Moore → Mealy" selected={form.direction === 'toMealy'} onPress={() => setForm((f) => ({ ...f, direction: 'toMealy' }))} testID="mm-to-mealy" />
            </Row>
            <Input
              label={form.direction === 'toMoore' ? 'Mealy machine, one state per line: state: input>next/output … (first line starts)' : 'Moore machine, one state per line: state/output: input>next … (first line starts)'}
              value={form.table}
              onChangeText={set('table')}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              testID="mm-table"
            />
            <Input label="Test string (up to 16 inputs)" value={form.test} onChangeText={set('test')} autoCapitalize="none" autoCorrect={false} testID="mm-test" />
            {now.error ? (
              <T variant="small" tone="danger" testID="mm-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.trace.length ? (
              <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Both machines on ${r.input.test.join('')}. ${note}`}>
                <Timeline r={r} upto={s.index} width={width} />
              </View>
            ) : null}
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="→" label="input/output on a Mealy transition" />
              <LegendItem color={c.accent} mark="▭" label="Moore state with its output" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{toMoore ? 'Splitting the states' : 'Moving outputs onto transitions'}</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`mm-step-${i}`}>
                {x}
              </T>
            ))}
            <T variant="smallStrong">{toMoore ? 'Moore machine (result)' : 'Mealy machine (result)'}</T>
            {toMoore ? (
              <MonoTable label="Moore machine" header={['State', ...r.moore.inputs.map((a) => `on ${a}`), 'Output']} rows={mooreRows(r.moore)} testID="mm-result" />
            ) : (
              <MonoTable label="Mealy machine" header={['State', ...r.mealy.inputs.map((a) => `on ${a}`)]} rows={mealyRows(r.mealy)} testID="mm-result" />
            )}
            <T variant="smallStrong">{toMoore ? 'Mealy machine (given)' : 'Moore machine (given)'}</T>
            {toMoore ? (
              <MonoTable label="Given Mealy machine" header={['State', ...r.mealy.inputs.map((a) => `on ${a}`)]} rows={mealyRows(r.mealy)} testID="mm-given" />
            ) : (
              <MonoTable label="Given Moore machine" header={['State', ...r.moore.inputs.map((a) => `on ${a}`), 'Output']} rows={mooreRows(r.moore)} testID="mm-given" />
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Mealy: output λ(q, a) on each transition, n inputs give n outputs. Moore: output λ(q) on each state, n inputs give n + 1 outputs, the first from the start state.'}</T>
            <T variant="small">{'Mealy → Moore: split a state into one copy per different output entering it, so a Moore machine can need up to (states × outputs) states. Moore → Mealy: give each transition the output of the state it enters; the state count stays the same.'}</T>
            <T variant="small">{'The two machines are equivalent when their outputs agree after the Moore machine’s first output is dropped.'}</T>
            <T variant="caption" tone="faint">
              {'Up to 8 states and 3 input symbols, one-character inputs and outputs. The Moore result is not minimised, and a state with no incoming transition is given the first output symbol (some books add a new start state instead). Unreachable states are kept.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mealymoore" />
      </Stack>
    </Screen>
  );
}
