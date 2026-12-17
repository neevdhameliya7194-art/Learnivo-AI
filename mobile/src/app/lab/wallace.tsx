import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseWallace, solveWallace, type WallaceResult, type WallaceRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '13 × 11 (4-bit)', bits: '4', a: '13', b: '11' },
  { label: '181 × 107 (8-bit)', bits: '8', a: '181', b: '107' },
  { label: '27 × 22 (6-bit)', bits: '6', a: '27', b: '22' },
  { label: '255 × 255', bits: '8', a: '255', b: '255' },
];

const START = EXAMPLES[0]!;
const keyOf = (v: { bits: number; a: number; b: number }) => `${v.bits}|${v.a}|${v.b}`;

/** The rows after one stage as a dot diagram: one column per bit position, bit 0 on the right. */
function DotDiagram({ r, rows, width }: { r: WallaceResult; rows: WallaceRow[]; width: number }) {
  const { c } = useTheme();
  const cols = 2 * r.input.bits;
  const cell = Math.max(16, Math.min(30, (width - 8) / cols));
  const rowH = Math.max(20, cell);
  const W = Math.max(width, cell * cols + 8);
  const H = rowH * rows.length + 30;
  const cx = (col: number) => W - 4 - cell * (col + 0.5);
  const tone = (k: WallaceRow['kind']) => (k === 'sum' ? c.secondary : k === 'carry' ? c.warning : c.accent);
  return (
    <Svg width={W} height={H}>
      {Array.from({ length: cols }, (_, col) => (
        <SvgText key={`h${col}`} x={cx(col)} y={11} fontSize={9} textAnchor="middle" fill={c.text}>
          {String(col)}
        </SvgText>
      ))}
      {rows.map((row, i) => {
        const y = 24 + i * rowH + rowH / 2;
        const items = [];
        for (let col = row.lo; col <= row.hi; col++) {
          const one = (row.value >> col) & 1;
          items.push(
            <G key={col}>
              <Circle cx={cx(col)} cy={y} r={Math.min(cell, rowH) / 2 - 2} fill={tone(row.kind)} fillOpacity={one ? 0.45 : 0.08} stroke={tone(row.kind)} strokeWidth={1.2} strokeDasharray={row.kind === 'pass' ? '3 2' : undefined} />
              <SvgText x={cx(col)} y={y + 3.5} fontSize={10} textAnchor="middle" fill={c.text}>
                {String(one)}
              </SvgText>
            </G>,
          );
        }
        return <G key={i}>{items}</G>;
      })}
      <Line x1={4} y1={H - 4} x2={W - 4} y2={H - 4} stroke={c.text} strokeWidth={0.5} />
    </Svg>
  );
}

function ProductRow({ r, width }: { r: WallaceResult; width: number }) {
  const { c } = useTheme();
  const cols = 2 * r.input.bits;
  const cell = Math.max(16, Math.min(30, (width - 8) / cols));
  const W = Math.max(width, cell * cols + 8);
  const cx = (col: number) => W - 4 - cell * (col + 0.5);
  return (
    <Svg width={W} height={cell + 6}>
      {Array.from({ length: cols }, (_, col) => {
        const one = (r.product >> col) & 1;
        return (
          <G key={col}>
            <Circle cx={cx(col)} cy={cell / 2 + 3} r={cell / 2 - 2} fill={c.danger} fillOpacity={one ? 0.4 : 0.08} stroke={c.danger} strokeWidth={1.2} />
            <SvgText x={cx(col)} y={cell / 2 + 6.5} fontSize={10} textAnchor="middle" fill={c.text}>
              {String(one)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function WallaceLab() {
  const { c } = useTheme();
  const [bits, setBits] = useState(START.bits);
  const [a, setA] = useState(START.a);
  const [b, setB] = useState(START.b);
  const [width, setWidth] = useState(320);
  const parsed = parseWallace(bits, a, b);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WallaceResult>(() => solveWallace(parseWallace(START.bits, START.a, START.b).values!));
  if (parsed.values && keyOf(parsed.values) !== keyOf(last.input)) setLast(solveWallace(parsed.values));
  const r = last;
  const steps = r.stages.length + 1;
  const s = useStepper(steps, keyOf(r.input));
  const final = s.index === steps - 1;
  const stage = r.stages[Math.min(s.index, r.stages.length - 1)]!;
  const note = final ? `Final adder: ${r.lines[2]!.replace('Final carry-propagate adder: ', '')} One ${2 * r.input.bits}-bit carry-propagate adder adds the last two rows.` : stage.note;

  return (
    <Screen title="Wallace tree multiplier" subtitle="Partial products reduced three rows to two by carry-save adders, stage by stage, then one fast adder: why the tree beats an array." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bits === e.bits && a === e.a && b === e.b}
                  onPress={() => {
                    setBits(e.bits);
                    setA(e.a);
                    setB(e.b);
                  }}
                  testID={`wt-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="Width n (bits)" value={bits} onChangeText={setBits} keyboardType="number-pad" testID="wt-bits" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="A (or 0b…)" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="wt-a" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="B (or 0b…)" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="wt-b" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="wt-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{final ? 'The final adder' : s.index === 0 ? 'Partial products' : `After stage ${s.index}`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Dot diagram with one column per bit position, bit 0 on the right. ${stage.rows.length} rows${final ? `, and below them the product ${r.product}` : ''}.`}
            >
              <DotDiagram r={r} rows={stage.rows} width={width} />
              {final ? <ProductRow r={r} width={width} /> : null}
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Partial product" />
              <LegendItem color={c.secondary} mark="●" label="Sum row" />
              <LegendItem color={c.warning} mark="●" label="Carry row (one column left)" />
              <LegendItem color={c.accent} mark="◌" label="Passed down" />
              {final ? <LegendItem color={c.danger} mark="●" label="Product" /> : null}
            </Row>
            <StepControls s={s} note={note} />
            <Stack gap={space.xs} testID="wt-rows">
              {stage.rows.map((row, i) => (
                <T key={i} variant="caption" tone="faint">
                  {row.label}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A full adder is a 3:2 counter: three bits of one column in, a sum bit in that column and a carry bit one column left out, so three rows become two with no carry rippling sideways. Every stage works on all columns at once.'}</T>
            <T variant="small">{'k stages reduce at most 2, 3, 4, 6, 9, 13, 19, 28, 42, 63 rows to two, so the tree depth grows like log₁.₅ n, against n − 2 levels for a carry-save array. Only the last two rows need a carry-propagate adder.'}</T>
            <T variant="caption" tone="faint">
              {'Unsigned numbers of 3 to 8 bits. Rows are grouped in threes from the top (the classic Wallace scheme); adders are counted per column covered by two or three rows of a group. Dadda trees use fewer adders by reducing only as far as each stage needs; that variant is not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="wallace" />
      </Stack>
    </Screen>
  );
}
