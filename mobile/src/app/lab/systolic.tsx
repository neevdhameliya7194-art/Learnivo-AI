import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSystolic, solveSystolic, type SystolicResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '2 × 2', a: '1 2\n3 4', b: '5 6\n7 8' },
  { label: '3 × 3', a: '1 2 3\n4 5 6\n7 8 9', b: '1 0 2\n0 1 1\n2 1 0' },
  { label: 'Wide times tall', a: '2 −1 3\n0 4 1', b: '1 2\n3 0\n−2 5' },
  { label: 'One cell', a: '1 2 3 4', b: '4\n3\n2\n1' },
];

const show = (n: number) => String(n).replace('-', '−');

/** What enters next: the numbers for the coming beats, a dot for a beat of waiting. */
function queue(list: number[], delay: number, beat: number): string[] {
  const out: string[] = [];
  for (let t = beat - delay; t < list.length && out.length < 3; t++) out.push(t < 0 ? '·' : show(list[t]!));
  return out;
}

/** The grid of cells: a comes in from the left, b from the top, and the sum stays. */
function Grid({ r, beat, width }: { r: SystolicResult; beat: number; width: number }) {
  const { c } = useTheme();
  const { a, b } = r.input;
  const [left, top] = [72, 62];
  const size = Math.min(76, (width - left - 4) / r.cols);
  const gap = 12;
  const box = size - gap;
  const frame = r.frames[beat]!;
  return (
    <Svg width={width} height={top + r.rows * size + 4}>
      {frame.cells.map((row, i) =>
        row.map((cell, j) => {
          const [x, y] = [left + j * size, top + i * size];
          const active = cell.a !== null && cell.b !== null;
          const full = cell.done === r.inner;
          const colour = active ? c.accent : full ? c.success : c.border;
          return (
            <G key={`${i}-${j}`}>
              {j + 1 < r.cols ? <Line x1={x + box} y1={y + box / 2} x2={x + size} y2={y + box / 2} stroke={c.textMuted} strokeWidth={2} /> : null}
              {i + 1 < r.rows ? <Line x1={x + box / 2} y1={y + box} x2={x + box / 2} y2={y + size} stroke={c.textMuted} strokeWidth={2} /> : null}
              <Rect x={x} y={y} width={box} height={box} rx={8} fill={active ? c.accent : c.cardAlt} fillOpacity={active ? 0.18 : 1} stroke={colour} strokeWidth={active || full ? 2.5 : 1.5} />
              <SvgText x={x + box / 2} y={y + 17} fontSize={11} textAnchor="middle" fill={c.text}>
                {active ? `${show(cell.a!)} × ${show(cell.b!)}` : full ? 'done' : 'waits'}
              </SvgText>
              <SvgText x={x + box / 2} y={y + box - 12} fontSize={16} fontWeight="700" textAnchor="middle" fill={c.text}>
                {show(cell.sum)}
              </SvgText>
            </G>
          );
        }),
      )}
      {a.map((row, i) => (
        <SvgText key={`a${i}`} x={left - 8} y={top + i * size + box / 2 + 4} fontSize={13} textAnchor="end" fill={c.text}>
          {queue(row, i, beat).reverse().join('  ')}
        </SvgText>
      ))}
      {b[0]!.map((_, j) =>
        queue(b.map((row) => row[j]!), j, beat).map((t, k) => (
          <SvgText key={`b${j}-${k}`} x={left + j * size + box / 2} y={top - 8 - k * 17} fontSize={13} textAnchor="middle" fill={c.text}>
            {t}
          </SvgText>
        )),
      )}
      <SvgText x={left - 14} y={top - 26} fontSize={13} fontWeight="700" textAnchor="end" fill={c.text}>
        A → B ↓
      </SvgText>
    </Svg>
  );
}

export default function SystolicLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[1]!;
  const [f, setF] = useState({ a: e0.a, b: e0.b });
  const [width, setWidth] = useState(320);
  const parsed = parseSystolic(f.a, f.b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SystolicResult>(() => solveSystolic(parseSystolic(e0.a, e0.b).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSystolic(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const frame = r.frames[s.index]!;

  return (
    <Screen title="Systolic array" subtitle="A grid of small cells multiplies two matrices while the numbers march through it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={x.a === f.a && x.b === f.b} onPress={() => setF(x)} testID={`sy-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Input label="Matrix A" value={f.a} onChangeText={(a) => setF({ ...f, a })} multiline autoCorrect={false} testID="sy-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Matrix B" value={f.b} onChangeText={(b) => setF({ ...f, b })} multiline autoCorrect={false} testID="sy-b" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              One row on each line, up to 4 × 4. A needs as many columns as B has rows.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sy-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sy-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Array of ${r.rows} by ${r.cols} cells after beat ${s.index}. Sums: ${frame.cells.map((row) => row.map((x) => show(x.sum)).join(', ')).join('; ')}. ${frame.busy} cells are busy.`}
            >
              <Grid r={r} beat={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="×" label="multiplies and adds in this beat" />
              <LegendItem color={c.success} mark="✓" label="sum complete" />
              <LegendItem color={c.textMuted} mark="·" label="a beat of waiting" />
            </Row>
            <StepControls s={s} note={frame.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sy-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'beats = rows + columns + inner − 2\nn × n matrices: 3n − 2 beats, n² cells'}
            </T>
            <T variant="small">The delays make sure that the right pair meets: entry k of row i of A and entry k of column j of B reach cell i,j in the same beat.</T>
            <T variant="small">Cells talk only to their neighbours, so the wires stay short and each number is fetched from memory once. The cells near the corners idle at the start and the end; a long inner dimension, or one product after another, keeps them busier.</T>
            <T variant="caption" tone="faint">
              This is the output-stationary design: the sums stay and the numbers move. Google’s first TPU kept the weights still instead and moved the sums. Reading the finished sums out of the array takes more beats, which are not counted here.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="systolic" />
      </Stack>
    </Screen>
  );
}
