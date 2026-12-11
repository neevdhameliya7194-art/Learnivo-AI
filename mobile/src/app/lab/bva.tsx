import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { BVA_MODES, parseBva, showBva, solveBva, type BvaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Age and marks', text: 'age 18 60; marks 0 100', mode: 'normal' },
  { label: 'One input, robust', text: 'age 18 60', mode: 'robust' },
  { label: 'Worst case', text: 'x 1 10; y 1 10', mode: 'worst' },
];

/** Shown so the test values near each edge do not crowd together (not to scale). */
const SLOT = [0, 0.13, 0.26, 0.5, 0.74, 0.87, 1];

function slotOf(r: BvaResult, k: number, x: number): number {
  const v = r.input.vars[k]!;
  const order = [v.lo - 1, v.lo, v.lo + 1, r.points[k]!.nominal, v.hi - 1, v.hi, v.hi + 1];
  return SLOT[order.indexOf(x)] ?? 0.5;
}

/** The test points: a number line for one input, the first two inputs as a plane otherwise. */
function Diagram({ r, width }: { r: BvaResult; width: number }) {
  const { c } = useTheme();
  const vars = r.input.vars;
  const left = 46;
  const right = width - 16;
  const X = (f: number) => left + f * (right - left);
  if (vars.length === 1) {
    const h = 90;
    const y = 44;
    return (
      <Svg width={width} height={h}>
        <Line x1={left - 20} y1={y} x2={right + 6} y2={y} stroke={c.textFaint} strokeWidth={1.5} />
        <Rect x={X(SLOT[1]!)} y={y - 10} width={X(SLOT[5]!) - X(SLOT[1]!)} height={20} fill={c.accent} fillOpacity={0.14} stroke={c.accent} strokeWidth={1} />
        {r.cases.map((cs, i) => {
          const px = X(slotOf(r, 0, cs.values[0]!));
          return (
            <G key={i}>
              <Circle cx={px} cy={y} r={6} fill={cs.valid ? c.accent : c.danger} />
              <SvgText x={px} y={y + 28} fontSize={11} textAnchor="middle" fill={c.text}>
                {showBva(cs.values[0]!)}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={left - 20} y={y - 18} fontSize={11} fontWeight="700" fill={c.text}>
          {vars[0]!.name}
        </SvgText>
      </Svg>
    );
  }
  const h = 230;
  const top = 14;
  const bottom = h - 40;
  const Y = (f: number) => bottom - f * (bottom - top);
  const seen = new Map<string, { a: number; b: number; valid: boolean }>();
  for (const cs of r.cases) {
    const key = `${cs.values[0]},${cs.values[1]}`;
    const prev = seen.get(key);
    // With a third input, a pair is shown as invalid only if every case on it is invalid.
    seen.set(key, { a: cs.values[0]!, b: cs.values[1]!, valid: (prev?.valid ?? false) || cs.valid });
  }
  const ticks = (k: number) => [...new Set(r.cases.map((cs) => cs.values[k]!))];
  return (
    <Svg width={width} height={h}>
      <Rect x={X(SLOT[1]!)} y={Y(SLOT[5]!)} width={X(SLOT[5]!) - X(SLOT[1]!)} height={Y(SLOT[1]!) - Y(SLOT[5]!)} fill={c.accent} fillOpacity={0.14} stroke={c.accent} strokeWidth={1} />
      <Line x1={left - 4} y1={bottom + 6} x2={right + 6} y2={bottom + 6} stroke={c.textFaint} strokeWidth={1} />
      <Line x1={left - 6} y1={top - 6} x2={left - 6} y2={bottom + 8} stroke={c.textFaint} strokeWidth={1} />
      {ticks(0).map((x) => (
        <SvgText key={`a${x}`} x={X(slotOf(r, 0, x))} y={bottom + 20} fontSize={10} textAnchor="middle" fill={c.text}>
          {showBva(x)}
        </SvgText>
      ))}
      {ticks(1).map((y) => (
        <SvgText key={`b${y}`} x={left - 10} y={Y(slotOf(r, 1, y)) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {showBva(y)}
        </SvgText>
      ))}
      {[...seen.values()].map((p) => (
        <Circle key={`${p.a},${p.b}`} cx={X(slotOf(r, 0, p.a))} cy={Y(slotOf(r, 1, p.b))} r={5} fill={p.valid ? c.accent : c.danger} />
      ))}
      <SvgText x={(left + right) / 2} y={h - 4} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        {vars[0]!.name}
      </SvgText>
      <SvgText x={4} y={top} fontSize={11} fontWeight="700" fill={c.text}>
        {vars[1]!.name}
      </SvgText>
    </Svg>
  );
}

const SHOW = 30;

export default function BvaLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [mode, setMode] = useState(EXAMPLES[0]!.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseBva(text, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BvaResult>(() => solveBva(parseBva(EXAMPLES[0]!.text, EXAMPLES[0]!.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBva(parsed.values));
  const r = last;
  const names = r.input.vars.map((v) => v.name);

  return (
    <Screen title="Boundary value analysis" subtitle="Black-box test cases at the edges of each input's valid range, with equivalence classes, in normal, robust and worst-case forms." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && mode === e.mode}
                  onPress={() => {
                    setText(e.text);
                    setMode(e.mode);
                  }}
                  testID={`bv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Inputs: a name, then the lowest and highest valid value; separate inputs with ;" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="bv-vars" />
            <Row wrap gap={space.xs}>
              {BVA_MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`bv-mode-${m.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="bv-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the tests sit</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.count} test points${names.length > 2 ? `, shown for ${names[0]} and ${names[1]} only` : ''}: ${r.count - r.invalidCount} inside the valid range and ${r.invalidCount} outside it.`}
            >
              <Diagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Valid test" />
              <LegendItem color={c.danger} mark="●" label="Invalid test" />
              <LegendItem color={c.accent} mark="▭" label="Valid range" />
            </Row>
            <T variant="caption" tone="faint">
              {`Spacing is not to scale, so the values next to each edge can be told apart.${names.length > 2 ? ` Only ${names[0]} and ${names[1]} are drawn.` : ''}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The test cases</T>
            <MonoTable
              label="Every test case"
              header={['#', ...names, 'Valid', 'Case']}
              rows={r.cases.slice(0, SHOW).map((cs, i) => [String(i + 1), ...cs.values.map(showBva), cs.valid ? 'yes' : 'no', cs.label])}
              testID="bv-cases"
            />
            {r.count > SHOW ? (
              <T variant="small" tone="muted" testID="bv-more">
                {`The first ${SHOW} of ${r.count} are shown.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Equivalence classes</T>
            <MonoTable
              label="Equivalence classes of each input"
              header={['Class', 'Valid', 'Example']}
              rows={r.classes.flatMap((cl) => cl.parts.map((p) => [p.text, p.valid ? 'yes' : 'no', showBva(p.example)]))}
              testID="bv-classes"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Errors cluster at the edges of ranges (< written for ≤, off-by-one loops), so test min, min+1, a nominal value, max−1 and max.'}</T>
            <T variant="small">{'Normal: 4n + 1 cases. Robust adds min−1 and max+1: 6n + 1. Worst case drops the single-fault assumption and tries every combination: 5^n, or 7^n when robust.'}</T>
            <T variant="small">{'Equivalence partitioning picks one value per class; boundary value analysis then tests the edges between classes.'}</T>
            <T variant="caption" tone="faint">
              {'Whole-number inputs that are independent of each other, 1 to 3 of them, each with one valid range. Dates, strings and inputs that depend on each other need extra cases.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bva" />
      </Stack>
    </Screen>
  );
}
